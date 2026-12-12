/**
 * Helpers for the mode checks in this folder (parity.ts, strategies.ts).
 * Dev only: nothing in the app imports this folder.
 */
import { DEFAULT_START_HP, type Gamemode, type RoomSettings } from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../../types'

/** A seeded PRNG (mulberry32), so a failing run can be replayed by seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function seat(username: string, extra: Partial<PlayerState> = {}): PlayerState {
  return {
    socketId: `sock-${username}`,
    username,
    userId: undefined,
    displayName: username,
    avatarUrl: null,
    frameEffect: null,
    title: null,
    pinEffect: null,
    ready: true,
    score: 0,
    hp: DEFAULT_START_HP,
    eliminated: false,
    eliminatedAtRound: null,
    seatToken: `token-${username}`,
    disconnectedAt: null,
    ...extra,
  }
}

export function settingsFor(gamemode: Gamemode, extra: Partial<RoomSettings> = {}): RoomSettings {
  return {
    gamemode,
    restriction: 'none',
    maxPlayers: 8,
    rounds: 5,
    timePerRound: 60,
    modifiers: [],
    guessStress: false,
    guessStressPercent: 25,
    startHp: DEFAULT_START_HP,
    ...extra,
  }
}

export function room(settings: RoomSettings, seats: PlayerState[], panoramas = 10): RoomData {
  return {
    code: 'TEST01',
    hostSocketId: seats[0]?.socketId ?? '',
    kind: 'custom',
    isPrivate: false,
    mutedUsernames: new Set(),
    players: new Map(seats.map((p) => [p.socketId, p])),
    status: 'playing',
    currentRound: 0,
    panoramaIds: Array.from({ length: panoramas }, (_, i) => i + 1),
    settings,
    settingsVersion: 0,
    modeState: {},
  }
}

/** Start a match the way startRound does: fresh seats, then the mode's beginMatch. */
export function resetForMatch(r: RoomData): void {
  for (const p of r.players.values()) {
    p.score = 0
    p.hp = r.settings.startHp
    p.eliminated = false
    p.eliminatedAtRound = null
    p.guess = undefined
  }
  r.modeState = {}
}

/** A deep copy of a room's seats and settings, so two engines can play the same match. */
export function cloneRoom(r: RoomData): RoomData {
  const players = new Map<string, PlayerState>()
  for (const [id, p] of r.players) players.set(id, { ...p, guess: p.guess ? { ...p.guess } : undefined })
  return { ...r, players, settings: { ...r.settings, modifiers: [...r.settings.modifiers] }, panoramaIds: [...r.panoramaIds], modeState: {} }
}

let failures = 0
export function check(cond: unknown, label: string): void {
  if (!cond) {
    failures++
    console.error(`  FAIL ${label}`)
  }
}
export function eq<T>(actual: T, expected: T, label: string): void {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) {
    failures++
    console.error(`  FAIL ${label}\n    expected ${e}\n    actual   ${a}`)
  }
}
export function failureCount(): number {
  return failures
}
