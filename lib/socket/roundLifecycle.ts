import { buildingOf } from '@/lib/constants'
import { mappedFloors } from '@/lib/mapCoverage'
import { prisma } from '@/lib/prisma'
import { computeBotGuess, botThinkDelay, pickTaunt, tauntBucketForScore } from '@/lib/bots/botGuess'
import { ROUND_GAP_MS, FINISH_GAP_MS } from '@/lib/versusTypes'
import { panoramaImageUrl } from '@/lib/panoramaToken'
import { mintVersusPreload, versusPreloadKey } from '@/lib/versusPreload'
import { io } from './io'
import {
  rooms,
  roomIsAbandoned,
  destroyRoom,
  MAX_ROUNDS,
  serverState,
  DRAINING_MESSAGE,
  connectedHumanCount,
} from './roomState'
import { pickRandomPanoramaIds, loadRoundPanorama, type RoundPanorama } from './panoramaPool'
import { isValidCoord } from './sanitize'
import { getRoomState, roundCap } from './roomView'
import { finishGame } from './matchFinish'
import { getMode } from './modes'
import { parseValidFloors } from '@/lib/validFloors'
import { scoreRoundCore } from './modes/engine'
import {
  announceRoundPowerUps,
  awardPowerUps,
  beginRoundPowerUps,
  canStillGuess,
  emitPowerUpStates,
  latestExtendedDeadline,
  markPowerUpUse,
  refreshPowerUpPrefs,
  resetPowerUpsForMatch,
  shiftExtendedDeadlines,
} from './powerUps'
import type { RoomData, PlayerState } from './types'

/**
 * How long a round start waits when every human in the room is mid-reconnect.
 * Their seats are held (playerCleanup.ts), so instead of playing a round to an
 * empty room the start is retried until someone is back or the grace ends.
 */
const START_RETRY_MS = 2000

// ── Round Management ───────────────────────────────────────────────────────────

/**
 * Record one player's guess and advance the round if that was the last one.
 *
 * Extracted from the `submit_guess` handler because it was previously trapped
 * in a closure over `socket.id`: anything without a socket — a player whose
 * seat is being resolved after a drop, and later a bot — had no way to guess.
 * Validation, the early-resolve trigger and the Guess Stress timer squeeze all
 * live here so there is exactly one code path into a round result.
 */
export async function applyGuess(
  room: RoomData,
  code: string,
  player: PlayerState,
  guessedX: unknown,
  guessedY: unknown,
  guessedFloor: unknown,
  guessedBuilding: unknown,
): Promise<boolean> {
  if (room.status !== 'playing') return false
  if (player.guess || player.eliminated) return false
  // Past this seat's deadline: the room's, or its own with +15 s. Only
  // reachable while a +15 s seat holds the round open past the room's clock.
  if (!canStillGuess(room, player)) return false

  if (!isValidCoord(guessedX) || !isValidCoord(guessedY)) return false
  if (
    typeof guessedFloor !== 'number' ||
    !Number.isInteger(guessedFloor) ||
    guessedFloor < 1 ||
    guessedFloor > 5
  ) return false

  player.guess = { x: guessedX, y: guessedY, floor: guessedFloor, building: buildingOf(guessedBuilding), submittedAt: Date.now() }

  // A seat inside its reconnect grace still owes a guess, so it must not hold
  // the round open: it simply times out with everyone else. With every human
  // mid-reconnect (a bot guessing into an empty room) the timer decides.
  const now = Date.now()
  const activePlayers = Array.from(room.players.values()).filter(
    (p) => !p.eliminated && p.disconnectedAt === null,
  )
  // Who the round still waits for. Before the room's clock runs out that is
  // everyone without a guess; after it, only a +15 s seat inside its own time.
  const pending = activePlayers.filter((p) => !p.guess && canStillGuess(room, p, now))
  if (pending.length === 0 && connectedHumanCount(room) > 0) {
    clearTimeout(room.guessTimeout)
    await resolveRound(room, code)
  } else if (room.settings.guessStress && room.roundEndsAt && now < room.roundEndsAt) {
    const remaining = room.roundEndsAt - now
    const reduced = Math.max(1000, remaining * (1 - room.settings.guessStressPercent / 100))
    clearTimeout(room.guessTimeout)
    const newEndsAt = now + reduced
    room.roundEndsAt = newEndsAt
    room.guessTimeout = setTimeout(() => { roundClockExpired(room, code) }, reduced)
    io!.to(code).emit('round_timer_updated', { endsAt: newEndsAt, serverNow: Date.now() })
    // A +15 s seat keeps its 15 s on top of the squeezed clock.
    shiftExtendedDeadlines(room, newEndsAt)
  }
  // The others see who has put a pin down. A guess that closed the round needs no word: its results are out already.
  if (room.status === 'playing') io?.to(code).emit('room_updated', getRoomState(room))
  return true
}

/**
 * The room's round clock ran out. A seat on +15 s that is still inside its
 * own time holds the round open until it guesses or its time is up (the
 * others can no longer guess, see canStillGuess); otherwise the round
 * resolves now, as it always did.
 */
export function roundClockExpired(room: RoomData, code: string): void {
  room.guessTimeout = undefined
  if (room.status === 'playing') {
    const next = latestExtendedDeadline(room)
    if (next !== null) {
      room.guessTimeout = setTimeout(() => { roundClockExpired(room, code) }, Math.max(0, next - Date.now()) + 1)
      return
    }
  }
  void resolveRound(room, code)
}

export async function startRound(room: RoomData, code: string) {
  // Bail out if the room is gone or everyone has left for good. This is what
  // stops the resolveRound -> startRound timer chain from looping on a dead room.
  if (!rooms.has(code) || roomIsAbandoned(room)) { destroyRoom(code); return }
  if (room.status === 'playing') return

  const isFirstRound = room.currentRound === 0

  // A deploy is draining the process: a running match may finish, a new one
  // may not start, it would only be cut off.
  if (isFirstRound && serverState.draining) {
    room.players.forEach((p) => { if (!p.bot) p.ready = false })
    io?.to(code).emit('error', DRAINING_MESSAGE)
    io?.to(code).emit('room_updated', getRoomState(room))
    return
  }

  const mode = getMode(room.settings.gamemode)
  const active = Array.from(room.players.values()).filter((p) => !p.eliminated)
  // Between rounds a leaver can end the match: the last seat standing, or
  // (`class_teams`) the last class at the table.
  if (!isFirstRound && (active.length <= 1 || mode.isGameOver(room, room.currentRound))) {
    void finishGame(room, code)
    return
  }
  // The mode's own start rule (two classes, two people against Węglarz, at
  // most two in a duel) is checked again here: the lobby countdown was armed
  // before the last change that could have broken it.
  const blocker = isFirstRound ? mode.startBlocker(room) : null
  if (isFirstRound && (room.players.size < 2 || blocker)) {
    room.players.forEach((p) => { if (!p.bot) p.ready = false })
    if (blocker) io?.to(code).emit('error', blocker)
    io?.to(code).emit('room_updated', getRoomState(room))
    return
  }

  // Everyone human is inside their reconnect grace: hold the round until
  // someone is back rather than playing it to an empty room.
  if (connectedHumanCount(room) === 0) {
    if (room.resolveTimer) clearTimeout(room.resolveTimer)
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; void startRound(room, code) }, START_RETRY_MS)
    return
  }

  // Safety ceiling so a runaway elimination game can't loop forever.
  if (room.currentRound >= MAX_ROUNDS) { void finishGame(room, code); return }

  if (isFirstRound) {
    // A preload left over from an earlier match in this room is not ours.
    room.nextPreload = undefined
    // Nor is the last match's podium: sync_state stops replaying it.
    room.lastFinished = undefined
    // A new match: every seat starts from the room's HP and nobody is out.
    room.players.forEach((p) => {
      p.score = 0
      p.hp = room.settings.startHp
      p.eliminated = false
      p.eliminatedAtRound = null
    })
    room.modeState = {}
    mode.beginMatch(room)
    // Power-ups are earned in the match and gone at its end.
    resetPowerUpsForMatch(room)
  }

  room.currentRound++
  room.status = 'playing'
  room.lastResults = undefined
  prisma.room.update({ where: { code }, data: { status: 'playing' } }).catch(() => {})

  room.players.forEach((p) => { p.guess = undefined })

  // An elimination game that runs past its first batch tops up one at a time,
  // never repeating a panorama this match has already shown.
  if (room.currentRound > room.panoramaIds.length && mode.rules.roundsAreCap) {
    try {
      const extra = await pickRandomPanoramaIds(1, room.panoramaIds)
      if (extra.length > 0) room.panoramaIds.push(extra[0])
    } catch { /* handled below as a missing panorama */ }
  }

  // The room may have been torn down, or resolved, during that await.
  if (rooms.get(code) !== room || room.status !== 'playing') return

  const panoramaId = room.panoramaIds[room.currentRound - 1]
  const sharedYaw = Math.random() * Math.PI * 2
  const [panorama] = await Promise.all([
    panoramaId !== undefined ? loadRoundPanorama(panoramaId).catch(() => null) : null,
    // Each person's own power-up switch, read again per match (never throws).
    isFirstRound ? refreshPowerUpPrefs(room) : undefined,
  ])
  if (rooms.get(code) !== room || room.status !== 'playing') return
  if (!panorama) {
    io!.to(code).emit('error', 'Nie można załadować panoramy, przerywam grę')
    room.status = 'lobby'
    room.currentRound = 0
    room.currentPanoramaId = undefined
    room.roundInfo = undefined
    room.players.forEach((p) => { if (!p.bot) p.ready = false })
    io!.to(code).emit('room_updated', getRoomState(room))
    return
  }

  room.currentPanoramaId = panorama.id
  const imageUrl = panoramaImageUrl(panorama.id)
  room.roundInfo = { imageUrl, initialYaw: sharedYaw }

  if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
  // Last round's +15 s, hint and clear view are spent.
  beginRoundPowerUps(room)
  // The server's clock for this round: `blitz` scores speed from here.
  room.roundStartedAt = Date.now()
  if (room.settings.timePerRound > 0) {
    const timeoutMs = room.settings.timePerRound * 1000
    room.roundEndsAt = Date.now() + timeoutMs
    room.guessTimeout = setTimeout(() => { roundClockExpired(room, code) }, timeoutMs)
  } else {
    room.roundEndsAt = undefined
  }

  // The clock is running from here, so the sealed preload's key may go out
  // with the round (lib/versusPreload.ts). Only for the panorama it sealed.
  const preload = room.nextPreload
  room.nextPreload = undefined
  const preloadKey = preload && preload.round === room.currentRound && preload.panoramaId === panorama.id
    ? versusPreloadKey(preload.nonce).toString('base64url')
    : undefined

  io!.to(code).emit('game_started', {
    panorama: { imageUrl },
    roundNumber: room.currentRound,
    totalRounds: roundCap(room),
    gamemode: room.settings.gamemode,
    restriction: room.settings.restriction,
    timePerRound: room.settings.timePerRound,
    modifiers: room.settings.modifiers,
    roundEndsAt: room.roundEndsAt ?? 0,
    initialYaw: sharedYaw,
    gapMs: ROUND_GAP_MS,
    preloadKey,
    serverNow: Date.now(),
  })
  if (isFirstRound) io!.to(code).emit('room_updated', getRoomState(room))
  // Each person's own tray for this round (lib/socket/powerUps.ts).
  emitPowerUpStates(room)

  // A bot in the room now takes its turn on a timer.
  scheduleBotGuess(room, code, panorama)
  if (room.currentRound === 1) emitBotTaunt(room, code, 'intro')
}

/**
 * Arm the bot's guess for the round that has just started.
 *
 * It goes through `applyGuess` like everything else, which is the whole reason
 * that function was lifted out of the `submit_guess` closure: validation, the
 * early-resolve trigger and the Guess Stress squeeze all live there, so there
 * is exactly one path into a round result and a bot cannot take a different one.
 *
 * The delay exists so a match does not feel scripted — a bot that answers in
 * 30 ms reads as a rigged demo rather than an opponent.
 */
function scheduleBotGuess(
  room: RoomData,
  code: string,
  panorama: RoundPanorama,
): void {
  // A rated bot match, or the co-op Węglarz: both seed from a matchRef and
  // keep their pending timer on the same kind of holder.
  const match = room.botMatch ?? room.coopBot
  if (!match) return

  const seat = Array.from(room.players.values()).find((p) => p.bot && !p.eliminated)
  if (!seat?.bot) return

  const round = room.currentRound
  if (match.guessTimer) clearTimeout(match.guessTimer)

  match.guessTimer = setTimeout(() => {
    match.guessTimer = undefined

    // The room may have been torn down, or moved on, while the timer was pending.
    const live = rooms.get(code)
    if (!live || live.currentRound !== round || live.status !== 'playing') return

    // JSON-as-TEXT column; a malformed value just means "only the true floor".
    const validFloors = parseValidFloors(panorama.validFloors)

    const guess = computeBotGuess({
      bot: seat.bot!,
      matchRef: match.matchRef,
      roundNumber: round,
      correctX: panorama.x,
      correctY: panorama.y,
      correctFloor: panorama.floor,
      floors: mappedFloors(panorama.building),
      validFloors,
      tighterGuess: live.settings.modifiers.includes('tighter_guess'),
    })

    void applyGuess(live, code, seat, guess.x, guess.y, guess.floor, panorama.building)
  }, botThinkDelay(seat.bot, match.matchRef, round))
}

/** Say something in character, if this room has a bot in it (bot match or co-op). */
function emitBotTaunt(
  room: RoomData,
  code: string,
  bucket: 'intro' | 'roundGood' | 'roundBad' | 'win' | 'loss',
  salt = 0,
): void {
  const match = room.botMatch ?? room.coopBot
  if (!match) return
  const bot = Array.from(room.players.values()).find((p) => p.bot)?.bot
  if (!bot) return
  const text = pickTaunt(bot.taunts[bucket], match.matchRef, room.currentRound, salt)
  if (!text) return
  io?.to(code).emit('bot_taunt', { botKey: bot.key, text, round: room.currentRound })
}

export async function resolveRound(room: RoomData, code: string) {
  // Tear down instead of resolving if the room is gone or everyone left.
  if (!rooms.has(code) || roomIsAbandoned(room)) { destroyRoom(code); return }
  // Guard: prevent double-resolution from concurrent timer + all-guessed paths
  if (room.status !== 'playing') return
  room.status = 'results'
  if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }

  const panoramaId = room.currentPanoramaId ?? room.panoramaIds[room.currentRound - 1]
  const panorama = panoramaId !== undefined
    ? await loadRoundPanorama(panoramaId).catch(() => null)
    : null
  if (rooms.get(code) !== room) return
  if (!panorama) {
    // Don't leave the room frozen in 'results' with no timer armed: that would
    // strand it in the rooms map forever. Reset to lobby so it can recover (and
    // become eligible for the janitor sweep once empty).
    if (room.resolveTimer) { clearTimeout(room.resolveTimer); room.resolveTimer = undefined }
    room.status = 'lobby'
    room.currentRound = 0
    room.currentPanoramaId = undefined
    room.roundInfo = undefined
    room.players.forEach((p) => { if (!p.bot) p.ready = false })
    io!.to(code).emit('error', 'Nie można załadować panoramy, przerywam grę')
    io!.to(code).emit('room_updated', getRoomState(room))
    return
  }

  const round = room.currentRound

  // Scoring, HP, eliminations and team totals are the mode's (lib/socket/modes):
  // the same engine the parity check and the strategy tests drive.
  const { results, info, gameOver, eliminated, shielded } = scoreRoundCore(
    room,
    round,
    panorama,
    parseValidFloors(panorama.validFloors),
  )
  // Power-ups: the "użył power-upa" marker on the rows (never which one),
  // then what this round earned.
  markPowerUpUse(room, round, results)
  const grants = awardPowerUps(room, results, gameOver)
  for (const player of eliminated) io!.to(code).emit('player_eliminated', player.username)

  const nextInMs = gameOver ? FINISH_GAP_MS : ROUND_GAP_MS
  const panoramaPoint = { building: panorama.building, floor: panorama.floor, x: panorama.x, y: panorama.y }
  const hpInfo = info.hpThreshold

  // The next round's panorama is already picked (unless an elimination game
  // has run past its batch, which tops up at round start), so the clients can
  // download it, sealed, while they read these results. The key follows with
  // `game_started`. The first client to ask also makes the ?w= copy its
  // screen needs, so a phone no longer waits for that resize at round start.
  const nextPanoramaId = gameOver ? undefined : room.panoramaIds[round]
  room.nextPreload = undefined
  let preload: { ticket: string; round: number } | undefined
  if (nextPanoramaId !== undefined) {
    const minted = mintVersusPreload(nextPanoramaId, round + 1)
    room.nextPreload = { panoramaId: minted.panoramaId, round: minted.round, nonce: minted.nonce }
    preload = { ticket: minted.ticket, round: minted.round }
  }

  room.lastResults = {
    roundNumber: round,
    results,
    panorama: panoramaPoint,
    nextInMs,
    nextAt: Date.now() + nextInMs,
    final: gameOver,
    hpThreshold: hpInfo,
    mode: info,
    preload,
  }

  io!.to(code).emit('round_results', {
    results,
    panorama: panoramaPoint,
    nextInMs,
    final: gameOver,
    hpThreshold: hpInfo,
    mode: info,
    preload,
  })
  room.status = 'results'
  // To the owners only: grants, shield blocks, the new tray.
  announceRoundPowerUps(room, round, grants, shielded)

  // React to how the bot's own round went.
  if (room.botMatch || room.coopBot) {
    const botSeat = Array.from(room.players.values()).find((p) => p.bot)
    const botResult = results.find((r) => r.username === botSeat?.username)
    if (botResult) emitBotTaunt(room, code, tauntBucketForScore(botResult.score), 1)
  }

  if (room.resolveTimer) clearTimeout(room.resolveTimer)
  if (gameOver) {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; void finishGame(room, code) }, FINISH_GAP_MS)
  } else {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; void startRound(room, code) }, ROUND_GAP_MS)
  }
}
