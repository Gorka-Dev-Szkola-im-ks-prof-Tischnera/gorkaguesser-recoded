import { prisma } from '@/lib/prisma'
import { calculateRoundScore } from '@/lib/scoreUtils'
import { getBot } from '@/lib/bots/roster'
import { computeBotGuess, botThinkDelay, pickTaunt, tauntBucketForScore } from '@/lib/bots/botGuess'
import type { PlayerRoundResult } from '@/lib/versusTypes'
import { ROUND_GAP_MS, FINISH_GAP_MS } from '@/lib/versusTypes'
import { panoramaImageUrl } from '@/lib/panoramaToken'
import { io } from './io'
import { rooms, roomIsAbandoned, destroyRoom, MAX_ROUNDS } from './roomState'
import { pickRandomPanoramaIds } from './panoramaPool'
import { isValidCoord } from './sanitize'
import { getRoomState } from './roomView'
import { finishGame } from './matchFinish'
import type { RoomData, PlayerState } from './types'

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
): Promise<boolean> {
  if (room.status !== 'playing') return false
  if (player.guess || player.eliminated) return false

  if (!isValidCoord(guessedX) || !isValidCoord(guessedY)) return false
  if (
    typeof guessedFloor !== 'number' ||
    !Number.isInteger(guessedFloor) ||
    guessedFloor < 1 ||
    guessedFloor > 5
  ) return false

  player.guess = { x: guessedX, y: guessedY, floor: guessedFloor, submittedAt: Date.now() }

  // A seat inside its reconnect grace still owes a guess, so it must not hold
  // the round open — it simply times out with everyone else.
  const activePlayers = Array.from(room.players.values()).filter(
    (p) => !p.eliminated && p.disconnectedAt === null,
  )
  if (activePlayers.every((p) => p.guess)) {
    clearTimeout(room.guessTimeout)
    await resolveRound(room, code)
  } else if (room.settings.guessStress && room.roundEndsAt) {
    const remaining = room.roundEndsAt - Date.now()
    const reduced = Math.max(1000, remaining * (1 - room.settings.guessStressPercent / 100))
    clearTimeout(room.guessTimeout)
    const newEndsAt = Date.now() + reduced
    room.roundEndsAt = newEndsAt
    room.guessTimeout = setTimeout(() => resolveRound(room, code), reduced)
    io!.to(code).emit('round_timer_updated', { endsAt: newEndsAt })
  }
  return true
}

export async function startRound(room: RoomData, code: string) {
  // Bail out if the room is gone or everyone has disconnected — this is what
  // stops the resolveRound→startRound timer chain from looping on a dead room.
  if (!rooms.has(code) || roomIsAbandoned(room)) { destroyRoom(code); return }
  // Safety ceiling so a runaway elimination game can't loop forever.
  if (room.currentRound >= MAX_ROUNDS) { finishGame(room, code); return }

  room.currentRound++
  room.status = 'playing'
  prisma.room.update({ where: { code }, data: { status: 'playing' } }).catch(() => {})

  room.players.forEach((p) => { p.guess = undefined })

  const isEliminationMode = room.settings.gamemode === 'health_loss' || room.settings.gamemode === 'best_score'

  // For elimination modes that ran out of pre-selected panoramas, pick a new random one
  if (room.currentRound > room.panoramaIds.length && isEliminationMode) {
    const extra = await pickRandomPanoramaIds(1)
    if (extra.length > 0) room.panoramaIds.push(extra[0])
  }

  const panoramaId = room.panoramaIds[room.currentRound - 1]
  const sharedYaw = Math.random() * Math.PI * 2
  const panorama = await prisma.panorama.findUnique({ where: { id: panoramaId } })
  if (!panorama) {
    io!.to(code).emit('error', 'Nie można załadować panoramy — przerywam rundę')
    room.status = 'lobby'
    return
  }

  if (room.settings.timePerRound > 0) {
    const timeoutMs = room.settings.timePerRound * 1000
    room.roundEndsAt = Date.now() + timeoutMs
    room.guessTimeout = setTimeout(() => resolveRound(room, code), timeoutMs)
  } else {
    room.roundEndsAt = undefined
  }

  io!.to(code).emit('game_started', {
    panorama: { imageUrl: panoramaImageUrl(panorama.id) },
    roundNumber: room.currentRound,
    totalRounds: isEliminationMode ? 0 : room.panoramaIds.length,
    gamemode: room.settings.gamemode,
    restriction: room.settings.restriction,
    timePerRound: room.settings.timePerRound,
    modifiers: room.settings.modifiers,
    roundEndsAt: room.roundEndsAt ?? 0,
    initialYaw: sharedYaw,
  })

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
  panorama: { x: number; y: number; floor: number; validFloors: string },
): void {
  const match = room.botMatch
  if (!match) return

  const seat = Array.from(room.players.values()).find((p) => p.bot)
  if (!seat?.bot) return

  const round = room.currentRound
  if (match.guessTimer) clearTimeout(match.guessTimer)

  match.guessTimer = setTimeout(() => {
    match.guessTimer = undefined

    // The room may have been torn down, or moved on, while the timer was pending.
    const live = rooms.get(code)
    if (!live || live.currentRound !== round || live.status !== 'playing') return

    let validFloors: number[] = []
    try {
      const parsed: unknown = JSON.parse(panorama.validFloors || '[]')
      if (Array.isArray(parsed)) validFloors = parsed.filter((f): f is number => typeof f === 'number')
    } catch {
      /* JSON-as-TEXT column; a malformed value just means "only the true floor" */
    }

    const guess = computeBotGuess({
      bot: seat.bot!,
      matchRef: match.matchRef,
      roundNumber: round,
      correctX: panorama.x,
      correctY: panorama.y,
      correctFloor: panorama.floor,
      validFloors,
      tighterGuess: live.settings.modifiers.includes('tighter_guess'),
    })

    void applyGuess(live, code, seat, guess.x, guess.y, guess.floor)
  }, botThinkDelay(seat.bot, match.matchRef, round))
}

/** Say something in character, if this room has a bot in it. */
function emitBotTaunt(
  room: RoomData,
  code: string,
  bucket: 'intro' | 'roundGood' | 'roundBad' | 'win' | 'loss',
  salt = 0,
): void {
  const match = room.botMatch
  if (!match) return
  const bot = getBot(match.botKey)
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

  const panorama = await prisma.panorama.findUnique({ where: { id: room.panoramaIds[room.currentRound - 1] } })
  if (!panorama) {
    // Don't leave the room frozen in 'results' with no timer armed — that would
    // strand it in the rooms map forever. Reset to lobby so it can recover (and
    // become eligible for the janitor sweep once empty).
    if (room.resolveTimer) { clearTimeout(room.resolveTimer); room.resolveTimer = undefined }
    room.status = 'lobby'
    room.currentRound = 0
    io!.to(code).emit('error', 'Nie można załadować panoramy — przerywam rundę')
    io!.to(code).emit('room_updated', getRoomState(room))
    return
  }

  const results: PlayerRoundResult[] = []
  const activePlayers = Array.from(room.players.values()).filter((p) => !p.eliminated)

  // HP loss: threshold = 500 * 1.1^(round-1)
  const hpThreshold = Math.round(500 * Math.pow(1.1, room.currentRound - 1))

  const roundScores = new Map<string, number>()

  activePlayers.forEach((player) => {
    let score = 0
    let distance: number | null = null
    let wrongFloor = false

    if (player.guess) {
      const panoValidFloors: number[] = (() => {
        try { return JSON.parse((panorama as typeof panorama & { validFloors?: string }).validFloors ?? '[]') } catch { return [] }
      })()
      const result = calculateRoundScore(
        player.guess.floor, player.guess.x, player.guess.y,
        panorama.floor, panorama.x, panorama.y,
        panoValidFloors.length > 0 ? panoValidFloors : undefined,
      )
      score = result.score
      distance = result.distance === Infinity ? null : Math.round(result.distance)
      wrongFloor = result.wrongFloor
    }

    player.score += score
    roundScores.set(player.username, score)

    // HP loss mode
    if (room.settings.gamemode === 'health_loss' && score < hpThreshold) {
      player.hp = Math.max(0, player.hp - (hpThreshold - score))
      if (player.hp <= 0) {
        player.eliminated = true
        io!.to(code).emit('player_eliminated', player.username)
      }
    }

    results.push({
      username: player.username,
      displayName: player.displayName,
      avatarUrl: player.avatarUrl,
      frameEffect: player.frameEffect,
      title: player.title,
      pinEffect: player.pinEffect,
      score, distance, wrongFloor,
      totalScore: player.score, hp: player.hp, eliminated: player.eliminated,
      guessX: player.guess?.x, guessY: player.guess?.y, guessFloor: player.guess?.floor,
    })
  })

  // Best score: eliminate lowest scorer (keeping at least 1 alive)
  if (room.settings.gamemode === 'best_score' && activePlayers.length > 1) {
    const minScore = Math.min(...Array.from(roundScores.values()))
    const losers = activePlayers.filter((p) => (roundScores.get(p.username) ?? 0) === minScore)
    // Only eliminate if it won't kill everyone
    if (losers.length < activePlayers.length) {
      losers.forEach((p) => {
        p.eliminated = true
        io!.to(code).emit('player_eliminated', p.username)
        const r = results.find((r) => r.username === p.username)
        if (r) r.eliminated = true
      })
    }
  }

  // Include already-eliminated players in results list
  room.players.forEach((player) => {
    if (player.eliminated && !results.find((r) => r.username === player.username)) {
      results.push({ username: player.username, displayName: player.displayName, avatarUrl: player.avatarUrl, frameEffect: player.frameEffect, title: player.title, score: 0, distance: null, wrongFloor: false, totalScore: player.score, hp: 0, eliminated: true })
    }
  })

  io!.to(code).emit('round_results', {
    results,
    panorama: { floor: panorama.floor, x: panorama.x, y: panorama.y },
  })
  room.status = 'results'

  // React to how the bot's own round went.
  if (room.botMatch) {
    const botSeat = Array.from(room.players.values()).find((p) => p.bot)
    const botResult = results.find((r) => r.username === botSeat?.username)
    if (botResult) emitBotTaunt(room, code, tauntBucketForScore(botResult.score), 1)
  }

  const stillActive = Array.from(room.players.values()).filter((p) => !p.eliminated)
  const isEliminationMode = room.settings.gamemode === 'health_loss' || room.settings.gamemode === 'best_score'
  const gameOver = stillActive.length <= 1 || (!isEliminationMode && room.currentRound >= room.panoramaIds.length)

  if (gameOver) {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; finishGame(room, code) }, FINISH_GAP_MS)
  } else {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; startRound(room, code) }, ROUND_GAP_MS)
  }
}
