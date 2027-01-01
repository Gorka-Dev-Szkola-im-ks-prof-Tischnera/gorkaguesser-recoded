import { prisma } from '@/lib/prisma'
import { MAP_SIZE_PX, type Building } from '@/lib/constants'
import {
  EXTRA_TIME_MS,
  POWER_UP_MAX_HELD,
  isPowerUpKey,
  type PlayerRoundResult,
  type PowerUpGrantReason,
  type PowerUpHint,
  type PowerUpKey,
  type PowerUpSelfState,
  type PowerUpUseResult,
} from '@/lib/versusTypes'
import {
  COMEBACK_ROUNDS,
  GREAT_ROUND_SCORE,
  NARROW_MAX_OFFSET,
  NARROW_RADIUS_PX,
  POWER_UP_REFUSALS,
  STREAK_ROUNDS,
  STREAK_SCORE,
  allowedPowerUps,
} from '@/lib/versusPowerUps'
import { io } from './io'
import { rooms } from './roomState'
import { loadRoundPanorama } from './panoramaPool'
import { compareStanding } from './modes/shared'
import type { PlayerState, PowerUpSeat, RoomData } from './types'

/**
 * Versus power-ups, the server side. What they are, where they are allowed
 * and how they are earned is data in lib/versusPowerUps.ts; this file keeps
 * the per-seat state (PlayerState.powerUps, PlayerState.deadlineAt), checks
 * every use and sends each seat its own view.
 *
 * Secrecy: held power-ups, hints and the armed shield go to the owner's
 * socket only (`io.to(socketId)`). The room learns that somebody used a
 * power-up this round and nothing else: no key, no hint. getRoomState strips
 * every field this file writes.
 *
 * Every function here is synchronous up to its first await and takes what it
 * needs before it, so two `powerup:use` in flight on one seat cannot both
 * spend the same slot (the second sees `usedRound` already set).
 */

const MAP_MAX = MAP_SIZE_PX

function blankSeat(): PowerUpSeat {
  return {
    held: [],
    usedRound: null,
    usedKey: null,
    extraMs: 0,
    shieldArmed: false,
    hint: null,
    clearViewRound: null,
    streak: 0,
    comeback: 0,
  }
}

/** This seat's power-up state, made on first touch. */
export function powerUpSeat(p: PlayerState): PowerUpSeat {
  if (!p.powerUps) p.powerUps = blankSeat()
  return p.powerUps
}

/** Why this seat has no power-ups, or null when it has them. */
function offReason(room: RoomData, p: PlayerState): PowerUpSelfState['off'] {
  if (!room.settings.powerUps || room.kind === 'bot' || p.bot) return 'room'
  if (p.powerUpsEnabled === false) return 'opted_out'
  return null
}

/** Does this seat earn and use power-ups in this room? */
export function seatPowerUpsActive(room: RoomData, p: PlayerState): boolean {
  return offReason(room, p) === null
}

/** A new match: everyone starts empty. Called by startRound at round one. */
export function resetPowerUpsForMatch(room: RoomData): void {
  for (const p of room.players.values()) {
    p.powerUps = blankSeat()
    p.deadlineAt = null
  }
}

/**
 * Re-read every person's own switch (User.powerUpsEnabled) at match start,
 * in one query, so a change made in Ustawienia lands with the next match.
 * Never throws: on a database error the seats keep what they had.
 */
export async function refreshPowerUpPrefs(room: RoomData): Promise<void> {
  if (!room.settings.powerUps) return
  const seats = Array.from(room.players.values()).filter((p) => !p.bot && p.userId !== undefined)
  if (seats.length === 0) return
  try {
    const rows = await prisma.user.findMany({
      where: { id: { in: seats.map((p) => p.userId!) } },
      select: { id: true, powerUpsEnabled: true },
    })
    const byId = new Map(rows.map((r) => [r.id, r.powerUpsEnabled]))
    for (const p of seats) {
      const enabled = byId.get(p.userId!)
      if (enabled !== undefined) p.powerUpsEnabled = enabled
    }
  } catch (e) {
    console.error('[powerUps] could not read powerUpsEnabled', e)
  }
}

/** A new round: last round's extension, hint and clear view are spent. */
export function beginRoundPowerUps(room: RoomData): void {
  for (const p of room.players.values()) {
    p.deadlineAt = null
    if (p.powerUps) {
      p.powerUps.extraMs = 0
      p.powerUps.hint = null
    }
  }
}

/** What one seat's own socket is told. Never broadcast. */
export function selfState(room: RoomData, p: PlayerState): PowerUpSelfState {
  const off = offReason(room, p)
  const seat = p.powerUps
  const round = room.status === 'lobby' ? 0 : room.currentRound
  const live = off === null && seat !== undefined
  return {
    roomCode: room.code,
    round,
    enabled: off === null,
    off,
    held: live ? [...seat.held] : [],
    allowed: off === null ? allowedPowerUps(room.settings) : [],
    usedThisRound: live && seat.usedRound === round && round > 0 ? seat.usedKey : null,
    deadlineAt: live && p.deadlineAt ? p.deadlineAt : null,
    shieldArmed: live ? seat.shieldArmed : false,
    hint: live && seat.hint && seat.hint.round === round ? seat.hint.hint : null,
    clearView: live && seat.clearViewRound === round && round > 0,
    streak: live ? seat.streak : 0,
    comeback: live ? seat.comeback : 0,
  }
}

export function emitSelfState(room: RoomData, p: PlayerState): void {
  if (p.bot) return
  io?.to(p.socketId).emit('powerup:state', selfState(room, p))
}

/** Every person in the room gets their own state (round start, match start). */
export function emitPowerUpStates(room: RoomData): void {
  for (const p of room.players.values()) emitSelfState(room, p)
}

/* ── The round clock with +15 s ────────────────────────────────────────── */

/**
 * May this seat still guess at `now`? Its own deadline when +15 s is on,
 * else the room's. A room with no time limit always says yes.
 */
export function canStillGuess(room: RoomData, p: PlayerState, now = Date.now()): boolean {
  const deadline = p.deadlineAt ?? room.roundEndsAt
  if (deadline === undefined || deadline === null) return true
  return now <= deadline
}

/**
 * The latest +15 s deadline still worth waiting for: a connected seat that
 * is in, has not guessed and whose own deadline is after `now`. Null when
 * there is none, so the round resolves.
 */
export function latestExtendedDeadline(room: RoomData, now = Date.now()): number | null {
  let latest: number | null = null
  for (const p of room.players.values()) {
    if (p.eliminated || p.guess || p.disconnectedAt !== null || !p.deadlineAt) continue
    if (p.deadlineAt > now && (latest === null || p.deadlineAt > latest)) latest = p.deadlineAt
  }
  return latest
}

/**
 * Guess Stress moved the room's clock: every +15 s seat keeps its 15 s on
 * top of the new end, and is told so.
 */
export function shiftExtendedDeadlines(room: RoomData, newEndsAt: number): void {
  for (const p of room.players.values()) {
    if (!p.deadlineAt || !p.powerUps?.extraMs) continue
    p.deadlineAt = newEndsAt + p.powerUps.extraMs
    emitSelfState(room, p)
  }
}

/* ── Using one ─────────────────────────────────────────────────────────── */

/** A point inside the plan, so a clamped circle still contains the answer. */
function clampToPlan(v: number): number {
  return Math.min(MAP_MAX, Math.max(0, v))
}

/**
 * Zawężenie: a circle of NARROW_RADIUS_PX that contains the answer, its
 * centre moved a random distance (uniform over a disc of NARROW_MAX_OFFSET
 * of the radius) so the answer is not simply the middle.
 */
export function narrowCircle(answer: { building: Building; x: number; y: number }, rand: () => number = Math.random): PowerUpHint {
  const r = NARROW_RADIUS_PX
  const angle = rand() * Math.PI * 2
  const dist = Math.sqrt(rand()) * NARROW_MAX_OFFSET * r
  // Clamping moves the centre towards the plan, where the answer is, so it
  // never pushes the answer out of the circle.
  const x = Math.round(clampToPlan(answer.x + Math.cos(angle) * dist))
  const y = Math.round(clampToPlan(answer.y + Math.sin(angle) * dist))
  return { kind: 'circle', building: answer.building, x, y, r }
}

/**
 * Spend a held power-up. Every check is the server's: the client's tray is a
 * picture of `selfState`, nothing more.
 */
export async function spendPowerUp(room: RoomData, code: string, p: PlayerState, rawKey: unknown): Promise<PowerUpUseResult> {
  const refuse = (error: string): PowerUpUseResult => ({ ok: false, error, state: selfState(room, p) })
  const off = offReason(room, p)
  if (off === 'room') return refuse(POWER_UP_REFUSALS.off)
  if (off === 'opted_out') return refuse(POWER_UP_REFUSALS.optedOut)
  if (!isPowerUpKey(rawKey)) return refuse(POWER_UP_REFUSALS.notHeld)
  const key: PowerUpKey = rawKey
  if (room.status !== 'playing') return refuse(POWER_UP_REFUSALS.notPlaying)
  if (p.eliminated) return refuse(POWER_UP_REFUSALS.eliminated)
  const seat = powerUpSeat(p)
  const slot = seat.held.indexOf(key)
  if (slot < 0) return refuse(POWER_UP_REFUSALS.notHeld)
  if (!allowedPowerUps(room.settings).includes(key)) return refuse(POWER_UP_REFUSALS.notAllowed)
  const round = room.currentRound
  if (seat.usedRound === round) return refuse(POWER_UP_REFUSALS.usedThisRound)
  const now = Date.now()
  if (key === 'shield') {
    // Tarcza waits for the next hit, so it may go up after the guess.
    if (seat.shieldArmed) return refuse(POWER_UP_REFUSALS.shieldArmed)
  } else {
    if (p.guess) return refuse(POWER_UP_REFUSALS.guessed)
    if (!canStillGuess(room, p, now)) return refuse(POWER_UP_REFUSALS.timeUp)
    if (key === 'extra_time' && (!room.roundEndsAt || now >= room.roundEndsAt)) {
      return refuse(POWER_UP_REFUSALS.timeUp)
    }
  }

  // Taken now, before any await: a second use in flight sees the round spent.
  seat.usedRound = round
  seat.usedKey = key
  seat.held.splice(slot, 1)
  const giveBack = (): PowerUpUseResult => {
    if (seat.usedRound === round && seat.usedKey === key) {
      seat.usedRound = null
      seat.usedKey = null
    }
    if (seat.held.length < POWER_UP_MAX_HELD) seat.held.splice(Math.min(slot, seat.held.length), 0, key)
    emitSelfState(room, p)
    return refuse(POWER_UP_REFUSALS.failed)
  }

  switch (key) {
    case 'extra_time': {
      seat.extraMs = EXTRA_TIME_MS
      p.deadlineAt = room.roundEndsAt! + EXTRA_TIME_MS
      break
    }
    case 'shield': {
      seat.shieldArmed = true
      break
    }
    case 'clear_view': {
      seat.clearViewRound = round
      break
    }
    case 'floor_hint':
    case 'narrow': {
      const panoramaId = room.currentPanoramaId
      const panorama = panoramaId !== undefined ? await loadRoundPanorama(panoramaId).catch(() => null) : null
      // The round may have ended, or the room gone, during that read.
      if (rooms.get(code) !== room || room.status !== 'playing' || room.currentRound !== round) {
        const result = giveBack()
        return room.status === 'playing' ? result : refuse(POWER_UP_REFUSALS.notPlaying)
      }
      if (!panorama) return giveBack()
      const hint: PowerUpHint = key === 'floor_hint'
        ? { kind: 'floor', building: panorama.building, floor: panorama.floor }
        : narrowCircle(panorama)
      seat.hint = { round, hint }
      io?.to(p.socketId).emit('powerup:hint', { round, hint })
      break
    }
  }

  // The owner hears which one; everyone else only that someone used one.
  io?.to(p.socketId).emit('powerup:applied', { username: p.username, round, phase: 'used', key })
  io?.to(code).except(p.socketId).emit('powerup:applied', { username: p.username, round, phase: 'used' })
  const state = selfState(room, p)
  io?.to(p.socketId).emit('powerup:state', state)
  return { ok: true, state }
}

/* ── After the round ───────────────────────────────────────────────────── */

/** Put the "użył power-upa" marker on this round's rows. No key, ever. */
export function markPowerUpUse(room: RoomData, round: number, results: PlayerRoundResult[]): void {
  if (!room.settings.powerUps) return
  const used = new Set(
    Array.from(room.players.values())
      .filter((p) => p.powerUps?.usedRound === round)
      .map((p) => p.username),
  )
  if (used.size === 0) return
  for (const row of results) if (used.has(row.username)) row.usedPowerUp = true
}

export interface PowerUpGrant {
  player: PlayerState
  key: PowerUpKey
  reason: PowerUpGrantReason
}

/**
 * Hand out what this round earned (rules in lib/versusPowerUps.ts). At most
 * one per seat per round, only to people still in, never off the last round.
 * A seat with both slots full earns nothing; the counter that would have paid
 * is reset all the same, so a full tray is a reason to spend, not to bank.
 *
 * `rand` is injectable for the tests.
 */
export function awardPowerUps(
  room: RoomData,
  results: PlayerRoundResult[],
  gameOver: boolean,
  rand: () => number = Math.random,
): PowerUpGrant[] {
  if (gameOver || !room.settings.powerUps || room.kind === 'bot') return []
  const allowed = allowedPowerUps(room.settings)
  if (allowed.length === 0) return []

  const scores = new Map(results.map((r) => [r.username, r.score]))
  const people = Array.from(room.players.values()).filter((p) => !p.bot && !p.eliminated)

  // The comeback charge: strictly last among the people still in.
  let last: PlayerState | null = null
  if (people.length >= 2) {
    const sorted = [...people].sort(compareStanding)
    const tail = sorted[sorted.length - 1]
    if (compareStanding(sorted[sorted.length - 2], tail) < 0) last = tail
  }

  const grants: PowerUpGrant[] = []
  for (const p of people) {
    if (!seatPowerUpsActive(room, p)) continue
    const seat = powerUpSeat(p)
    const score = scores.get(p.username) ?? 0
    seat.streak = score >= STREAK_SCORE ? seat.streak + 1 : 0
    if (p === last) seat.comeback += 1

    let reason: PowerUpGrantReason | null = null
    if (score >= GREAT_ROUND_SCORE) reason = 'great_round'
    else if (seat.streak >= STREAK_ROUNDS) reason = 'streak'
    else if (seat.comeback >= COMEBACK_ROUNDS) reason = 'comeback'
    if (!reason) continue

    if (reason === 'comeback') seat.comeback = 0
    else seat.streak = 0
    if (seat.held.length >= POWER_UP_MAX_HELD) continue

    // Something not already in the tray when there is a choice.
    const fresh = allowed.filter((k) => !seat.held.includes(k))
    const pool = fresh.length > 0 ? fresh : allowed
    const key = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]
    seat.held.push(key)
    grants.push({ player: p, key, reason })
  }
  return grants
}

/**
 * Tell the owners what the round did: grants, shield blocks, and the new
 * state. Sent after `round_results`, so the stamp lands on the results.
 */
export function announceRoundPowerUps(
  room: RoomData,
  round: number,
  grants: PowerUpGrant[],
  shielded: { player: PlayerState; blocked: number }[],
): void {
  if (!room.settings.powerUps) return
  for (const g of grants) {
    io?.to(g.player.socketId).emit('powerup:granted', { key: g.key, reason: g.reason, round })
  }
  for (const s of shielded) {
    io?.to(s.player.socketId).emit('powerup:applied', {
      username: s.player.username, round, phase: 'blocked', key: 'shield', blocked: s.blocked,
    })
  }
  emitPowerUpStates(room)
}
