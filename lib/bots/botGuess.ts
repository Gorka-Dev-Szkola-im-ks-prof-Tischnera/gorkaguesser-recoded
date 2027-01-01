/**
 * How a bot decides where to click.
 *
 * The honest way to make a bot of a given strength is to *invert the scoring
 * curve*: pick the score it should get this round, then work out where a pin
 * would have to land to earn exactly that. Anything else — jittering the true
 * coordinates by a fudge factor, say — produces a bot whose difficulty drifts
 * with the map and cannot be reasoned about.
 *
 * Which score it picks is a weighted coin flip. With probability
 * `bot.closeChance` the round is a *close* one and the score is drawn from
 * `bot.closeScore`; otherwise it is a *far* one drawn from `bot.farScore`. A
 * strong bot flips close nearly every time, a weak one almost never — there is
 * no "average" guess, which is what makes a match against a weak bot feel like
 * a weak opponent rather than a consistently mediocre one.
 *
 * From `calculateRoundScore` (lib/scoreUtils.ts):
 *
 *   distance = max(0, raw - perfectRadius)
 *   accuracy = max(0, 1 - distance / MAX_SCORE_DISTANCE_PX)
 *   score    = round(accuracy * MAX_ROUND_SCORE)
 *
 * With MAX_SCORE_DISTANCE_PX === MAX_ROUND_SCORE === 500 those collapse to
 * `score = 500 - distance`, so for a target score `s`:
 *
 *   raw = (MAX_ROUND_SCORE - s) + perfectRadius        // 530 - s by default
 *
 * `PERFECT_RADIUS_PX` is imported rather than written as `30`. If a copy of it
 * here ever drifted from the scorer's, every bot would silently mis-score and
 * the whole ladder would mean nothing — which is exactly the failure mode the
 * constant was exported to prevent.
 *
 * Randomness is seeded (`mulberry32`) rather than `Math.random()`, so a guess is
 * reproducible from `(matchRef, round)` and a disputed result can be recomputed.
 */

import { mulberry32 } from '@/lib/rng'
import { MAP_SIZE_PX, MAX_ROUND_SCORE, MAX_SCORE_DISTANCE_PX, FLOORS } from '@/lib/constants'
import { PERFECT_RADIUS_PX, PERFECT_RADIUS_TIGHT_PX } from '@/lib/scoreUtils'
import type { BotDefinition } from './roster'

export interface BotGuess {
  x: number
  y: number
  floor: number
  /** The score this guess is aiming for, before the scorer rounds it. */
  targetScore: number
  /** True when the round's close-chance roll succeeded. */
  close: boolean
  /** True when the bot deliberately picked the wrong floor. */
  deliberateMiss: boolean
}

/** One integer drawn uniformly from an inclusive [min, max] band. */
function uniformInt(rnd: () => number, band: [number, number]): number {
  const lo = Math.min(band[0], band[1])
  const hi = Math.max(band[0], band[1])
  return lo + Math.floor(rnd() * (hi - lo + 1))
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value))
}

/**
 * A stable seed for one bot guess. Same match and round in, same guess out —
 * on this server, on a restart, and on a later recomputation.
 */
export function botGuessSeed(matchRef: string, roundNumber: number): number {
  let h = 2166136261 >>> 0
  const key = `${matchRef}:${roundNumber}`
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

export interface BotGuessInput {
  bot: BotDefinition
  matchRef: string
  roundNumber: number
  correctX: number
  correctY: number
  correctFloor: number
  /** Floors of the building the photo is from: a bot misses by a floor, never by a building. Every floor when left out. */
  floors?: readonly number[]
  /** Floors the round will accept; empty means only `correctFloor`. */
  validFloors?: number[]
  /** Whether this round uses the tighter perfect radius. */
  tighterGuess?: boolean
}

/**
 * Where this bot clicks for this round.
 *
 * The pin is placed on a circle of radius `raw` around the true point. A bearing
 * that would fall off the map is rejected and re-drawn a few times before
 * falling back to a clamp, because clamping changes the distance and therefore
 * the score — rare, but it would quietly make bots stronger near the edges.
 */
export function computeBotGuess(input: BotGuessInput): BotGuess {
  const { bot, matchRef, roundNumber, correctX, correctY, correctFloor } = input
  const rnd = mulberry32(botGuessSeed(matchRef, roundNumber))

  // 1. Does it fumble the floor entirely? A wrong floor scores 0 whatever the
  //    distance, so this is drawn first and short-circuits the rest.
  const deliberateMiss = rnd() < bot.wrongFloorChance
  const accepted = input.validFloors?.length ? input.validFloors : [correctFloor]

  let floor = correctFloor
  if (deliberateMiss) {
    const wrong = (input.floors ?? FLOORS).filter((f) => !accepted.includes(f))
    // If every floor is accepted there is no wrong answer to give, so the miss
    // silently becomes a normal guess rather than a free perfect score.
    if (wrong.length > 0) floor = wrong[Math.floor(rnd() * wrong.length) % wrong.length]
  } else {
    floor = accepted[Math.floor(rnd() * accepted.length) % accepted.length]
  }

  // 2. Close or far? One weighted roll decides which band this round's score
  //    comes from; the band then decides how close the pin actually lands.
  const close = rnd() < bot.closeChance
  const targetScore = clamp(
    uniformInt(rnd, close ? bot.closeScore : bot.farScore),
    0,
    MAX_ROUND_SCORE,
  )

  // 3. Invert the curve to the pixel distance that yields it.
  const perfectRadius = input.tighterGuess ? PERFECT_RADIUS_TIGHT_PX : PERFECT_RADIUS_PX
  const distance = ((MAX_ROUND_SCORE - targetScore) / MAX_ROUND_SCORE) * MAX_SCORE_DISTANCE_PX
  const raw = distance + perfectRadius

  // 4. Somewhere on that circle, preferring a bearing that stays on the map.
  let x = correctX
  let y = correctY
  for (let attempt = 0; attempt < 8; attempt++) {
    const bearing = rnd() * Math.PI * 2
    const cx = correctX + Math.cos(bearing) * raw
    const cy = correctY + Math.sin(bearing) * raw
    if (cx >= 0 && cx <= MAP_SIZE_PX && cy >= 0 && cy <= MAP_SIZE_PX) {
      return { x: Math.round(cx), y: Math.round(cy), floor, targetScore, close, deliberateMiss }
    }
    x = cx
    y = cy
  }

  return {
    x: Math.round(clamp(x, 0, MAP_SIZE_PX)),
    y: Math.round(clamp(y, 0, MAP_SIZE_PX)),
    floor,
    targetScore,
    close,
    deliberateMiss,
  }
}

/** How long the bot "thinks" before submitting, so a match does not feel scripted. */
export function botThinkDelay(bot: BotDefinition, matchRef: string, roundNumber: number): number {
  const rnd = mulberry32(botGuessSeed(matchRef, roundNumber) ^ 0x9e3779b9)
  const [lo, hi] = bot.thinkMs
  return Math.round(lo + rnd() * (hi - lo))
}

/** Which taunt bucket fits a round the bot scored `score` in. */
export function tauntBucketForScore(score: number): 'roundGood' | 'roundBad' {
  return score >= MAX_ROUND_SCORE * 0.6 ? 'roundGood' : 'roundBad'
}

/** Pick a line, seeded so the same round always produces the same taunt. */
export function pickTaunt(lines: string[], matchRef: string, roundNumber: number, salt = 0): string {
  if (lines.length === 0) return ''
  const rnd = mulberry32(botGuessSeed(matchRef, roundNumber) ^ (0x85ebca6b + salt))
  return lines[Math.floor(rnd() * lines.length) % lines.length]
}
