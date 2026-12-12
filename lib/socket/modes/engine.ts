import { calculateRoundScore } from '@/lib/scoreUtils'
import type { PlayerRoundResult, RoundModeInfo } from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../types'
import { getMode } from './index'
import type { ScoredSeat } from './types'

export interface RoundOutcome {
  /** One row per seat, in seat order, then the seats that were out before this round. */
  results: PlayerRoundResult[]
  info: RoundModeInfo
  gameOver: boolean
  /** Seats knocked out this round, in the order it happened. */
  eliminated: PlayerState[]
  /** Hits an armed Tarcza took this round, and how much HP each would have cost. */
  shielded: { player: PlayerState; blocked: number }[]
}

/** Parse Panorama.validFloors (JSON as TEXT). Malformed means "only the true floor". */
export function parseValidFloors(raw: string | null | undefined): number[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]')
    if (Array.isArray(parsed)) return parsed.filter((f): f is number => typeof f === 'number')
  } catch { /* fall through */ }
  return []
}

/**
 * Score one round and apply it to the room's seats: totals, HP, who is out,
 * team and co-op totals. No socket.io and no database, so the parity check
 * and the strategy tests run it on scripted rounds exactly as the server does.
 *
 * Every seat still in is scored with `calculateRoundScore` (the base), the
 * mode turns the base into the round's points (`scoreRound`, e.g. blitz's
 * speed factor), the points go on the seat's total, and then the mode
 * applies the round (`applyRoundOutcome`).
 */
export function scoreRoundCore(
  room: RoomData,
  round: number,
  panorama: { floor: number; x: number; y: number },
  validFloors: number[],
): RoundOutcome {
  const mode = getMode(room.settings.gamemode)
  const active = Array.from(room.players.values()).filter((p) => !p.eliminated)
  const tighterGuess = room.settings.modifiers.includes('tighter_guess')

  const scored = new Map<string, ScoredSeat>()
  for (const player of active) {
    let base = 0
    let distance: number | null = null
    let wrongFloor = false
    if (player.guess) {
      const result = calculateRoundScore(
        player.guess.floor, player.guess.x, player.guess.y,
        panorama.floor, panorama.x, panorama.y,
        validFloors.length > 0 ? validFloors : undefined,
        // 'Precyzja' shrinks the perfect radius for people and bots alike.
        tighterGuess,
      )
      base = result.score
      distance = result.distance === Infinity ? null : Math.round(result.distance)
      wrongFloor = result.wrongFloor
    }
    const { score, timeFactor } = player.guess ? mode.scoreRound(base, player, room) : { score: 0, timeFactor: undefined }
    player.score += score
    scored.set(player.username, { player, base, score, distance, wrongFloor, guessed: Boolean(player.guess), timeFactor })
  }

  const eliminated: PlayerState[] = []
  const shielded: RoundOutcome['shielded'] = []
  const notes = new Map<string, Partial<PlayerRoundResult>>()
  const info = mode.applyRoundOutcome({
    room,
    round,
    active,
    scored,
    eliminate: (p) => {
      if (p.eliminated) return
      p.eliminated = true
      p.eliminatedAtRound = round
      eliminated.push(p)
    },
    damage: (p, amount) => {
      if (amount <= 0) return 0
      // Tarcza (lib/socket/powerUps.ts): one hit, whole, then it is spent.
      if (p.powerUps?.shieldArmed) {
        p.powerUps.shieldArmed = false
        shielded.push({ player: p, blocked: Math.min(amount, p.hp) })
        return 0
      }
      const before = p.hp
      p.hp = Math.max(0, p.hp - amount)
      return before - p.hp
    },
    note: (p, extra) => notes.set(p.username, { ...notes.get(p.username), ...extra }),
  })

  const results: PlayerRoundResult[] = active.map((player) => {
    const s = scored.get(player.username)!
    return {
      username: player.username,
      displayName: player.displayName,
      avatarUrl: player.avatarUrl,
      frameEffect: player.frameEffect,
      title: player.title,
      pinEffect: player.pinEffect,
      titleIcon: player.titleIcon ?? null,
      titleEffect: player.titleEffect ?? null,
      nameEffect: player.nameEffect ?? null,
      fontName: player.fontName ?? null,
      score: s.score,
      distance: s.distance,
      wrongFloor: s.wrongFloor,
      totalScore: player.score,
      hp: player.hp,
      eliminated: player.eliminated,
      eliminatedAtRound: player.eliminatedAtRound ?? null,
      guessX: player.guess?.x,
      guessY: player.guess?.y,
      guessFloor: player.guess?.floor,
      ...(eliminated.includes(player) ? { eliminatedNow: true } : {}),
      ...(s.timeFactor !== undefined ? { baseScore: s.base, timeFactor: s.timeFactor } : {}),
      ...(player.bot ? { isBot: true } : {}),
      ...notes.get(player.username),
    }
  })

  // Seats that were out before this round still get a row, so the table
  // shows the whole room.
  for (const player of room.players.values()) {
    if (player.eliminated && !scored.has(player.username)) {
      results.push({
        username: player.username, displayName: player.displayName, avatarUrl: player.avatarUrl,
        frameEffect: player.frameEffect, title: player.title,
        titleIcon: player.titleIcon ?? null, titleEffect: player.titleEffect ?? null,
        nameEffect: player.nameEffect ?? null, fontName: player.fontName ?? null,
        score: 0, distance: null, wrongFloor: false, totalScore: player.score, hp: 0, eliminated: true,
        eliminatedAtRound: player.eliminatedAtRound ?? null,
        ...(player.bot ? { isBot: true } : {}),
      })
    }
  }

  return { results, info, gameOver: mode.isGameOver(room, round), eliminated, shielded }
}
