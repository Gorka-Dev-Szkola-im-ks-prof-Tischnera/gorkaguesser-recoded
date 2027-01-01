/**
 * Parity check: the three modes that existed before the strategies
 * (standard, health_loss, best_score) must score, hurt, eliminate, end and
 * rank exactly as the inline code in roundLifecycle.ts / matchFinish.ts did.
 *
 * `old*` below is that code, copied from the commit before the move with
 * only the socket emits taken out. Thousands of seeded random matches are
 * played through both, comparing every round's rows and the final order,
 * winner, gems and bot-match result.
 *
 *   npx tsx lib/socket/modes/dev/parity.ts [matches=3000] [seed=1]
 */
import type { PlanSpot } from '@/lib/constants'
import { calculateRoundScore } from '@/lib/scoreUtils'
import { calcGemsBoostFromRestriction, calcGemsBoostFromTime } from '@/lib/gameSettings'
import { gemsFromScore } from '@/lib/gems'
import { hpThreshold, type Gamemode, type PlayerRoundResult, type RoomSettings } from '@/lib/versusTypes'
import { sanitizeMaxPlayers, sanitizeRounds } from '../../sanitize'
import type { PlayerState, RoomData } from '../../types'
import { getMode, normalizeSettings } from '../index'
import { scoreRoundCore } from '../engine'
import { MAX_ROUNDS } from '../shared'
import { check, cloneRoom, eq, failureCount, resetForMatch, rng, room, seat, settingsFor } from './fixtures'

/* ── The old code ─────────────────────────────────────────────────────── */

function oldIsEliminationMode(g: Gamemode): boolean {
  return g === 'health_loss' || g === 'best_score'
}

function oldRoundCap(r: RoomData): number | null {
  if (oldIsEliminationMode(r.settings.gamemode)) return r.settings.rounds > 0 ? r.settings.rounds : null
  return Math.max(1, Math.min(r.settings.rounds, r.panoramaIds.length || r.settings.rounds))
}

function oldResolve(
  r: RoomData,
  round: number,
  panorama: PlanSpot,
  panoValidFloors: number[],
): { results: PlayerRoundResult[]; gameOver: boolean; hpThreshold?: number } {
  const results: PlayerRoundResult[] = []
  const activePlayers = Array.from(r.players.values()).filter((p) => !p.eliminated)
  const threshold = hpThreshold(round)
  const tighterGuess = r.settings.modifiers.includes('tighter_guess')
  const roundScores = new Map<string, number>()
  const eliminate = (player: PlayerState) => {
    if (player.eliminated) return
    player.eliminated = true
    player.eliminatedAtRound = round
  }
  activePlayers.forEach((player) => {
    let score = 0
    let distance: number | null = null
    let wrongFloor = false
    if (player.guess) {
      const result = calculateRoundScore(
        player.guess,
        panorama,
        panoValidFloors.length > 0 ? panoValidFloors : undefined,
        tighterGuess,
      )
      score = result.score
      distance = result.distance === Infinity ? null : Math.round(result.distance)
      wrongFloor = result.wrongFloor
    }
    player.score += score
    roundScores.set(player.username, score)
    if (r.settings.gamemode === 'health_loss' && score < threshold) {
      player.hp = Math.max(0, player.hp - (threshold - score))
      if (player.hp <= 0) eliminate(player)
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
      eliminatedAtRound: player.eliminatedAtRound ?? null,
      guessX: player.guess?.x, guessY: player.guess?.y, guessFloor: player.guess?.floor,
    })
  })
  if (r.settings.gamemode === 'best_score' && activePlayers.length > 1) {
    const minScore = Math.min(...Array.from(roundScores.values()))
    const losers = activePlayers.filter((p) => (roundScores.get(p.username) ?? 0) === minScore)
    if (losers.length < activePlayers.length) {
      losers.forEach((p) => {
        eliminate(p)
        const row = results.find((x) => x.username === p.username)
        if (row) { row.eliminated = true; row.eliminatedAtRound = round }
      })
    }
  }
  r.players.forEach((player) => {
    if (player.eliminated && !results.find((x) => x.username === player.username)) {
      results.push({
        username: player.username, displayName: player.displayName, avatarUrl: player.avatarUrl,
        frameEffect: player.frameEffect, title: player.title,
        score: 0, distance: null, wrongFloor: false, totalScore: player.score, hp: 0, eliminated: true,
        eliminatedAtRound: player.eliminatedAtRound ?? null,
      })
    }
  })
  const stillActive = Array.from(r.players.values()).filter((p) => !p.eliminated)
  const cap = oldRoundCap(r)
  const gameOver = stillActive.length <= 1 || (cap !== null && round >= cap) || round >= MAX_ROUNDS
  return { results, gameOver, hpThreshold: r.settings.gamemode === 'health_loss' ? threshold : undefined }
}

function oldCompareStanding(a: PlayerState, b: PlayerState): number {
  if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1
  const ar = a.eliminatedAtRound ?? 0
  const br = b.eliminatedAtRound ?? 0
  if (ar !== br) return br - ar
  if (a.hp !== b.hp) return b.hp - a.hp
  return b.score - a.score
}

function oldGems(totalScore: number, settings: RoomSettings): number {
  const base = Math.floor(totalScore / 500)
  const restrictionBoost = calcGemsBoostFromRestriction(settings.restriction)
  const timeBoost = calcGemsBoostFromTime(settings.timePerRound)
  const gamemodeBoost = settings.gamemode === 'health_loss' ? 0.25 : settings.gamemode === 'best_score' ? 0.20 : 0
  return Math.max(0, Math.ceil(base * (1 + restrictionBoost + timeBoost + gamemodeBoost)))
}

/* ── The rows the old code sent, field by field ───────────────────────── */

const OLD_FIELDS = [
  'username', 'score', 'distance', 'wrongFloor', 'totalScore', 'hp', 'eliminated',
  'eliminatedAtRound', 'guessX', 'guessY', 'guessFloor',
] as const

function core(rows: PlayerRoundResult[]) {
  return rows.map((row) => Object.fromEntries(OLD_FIELDS.map((k) => [k, row[k]])))
}

/* ── Random matches ───────────────────────────────────────────────────── */

const RESTRICTIONS: RoomSettings['restriction'][] = ['none', 'no_zoom', 'no_move', 'no_move_no_zoom']
const MODES: Gamemode[] = ['standard', 'health_loss', 'best_score']

function randomSettings(rnd: () => number): RoomSettings {
  const gamemode = MODES[Math.floor(rnd() * MODES.length)]
  return settingsFor(gamemode, {
    restriction: RESTRICTIONS[Math.floor(rnd() * RESTRICTIONS.length)],
    maxPlayers: sanitizeMaxPlayers(2 + Math.floor(rnd() * 15)),
    rounds: sanitizeRounds(Math.floor(rnd() * 21), gamemode),
    timePerRound: [0, 10, 20, 30, 45, 60, 90, 120, 300][Math.floor(rnd() * 9)],
    modifiers: rnd() < 0.3 ? ['tighter_guess'] : [],
    guessStress: rnd() < 0.3,
    startHp: 250 + 50 * Math.floor(rnd() * 20),
  })
}

function randomGuesses(r: RoomData, rnd: () => number, pano: PlanSpot): void {
  // A shared guess some rounds, so ties (and best_score's all-tied rule) happen.
  const shared = rnd() < 0.15 ? { x: Math.round(pano.x + (rnd() - 0.5) * 400), y: Math.round(pano.y + (rnd() - 0.5) * 400), floor: pano.floor, building: pano.building } : null
  for (const p of r.players.values()) {
    if (p.eliminated) continue
    if (rnd() < 0.08) { p.guess = undefined; continue }
    if (shared) { p.guess = { ...shared, submittedAt: 0 }; continue }
    const floor = rnd() < 0.8 ? pano.floor : 1 + Math.floor(rnd() * 5)
    const spread = [10, 60, 200, 600, 2000][Math.floor(rnd() * 5)]
    p.guess = {
      x: Math.max(0, Math.min(5000, Math.round(pano.x + (rnd() - 0.5) * spread))),
      y: Math.max(0, Math.min(5000, Math.round(pano.y + (rnd() - 0.5) * spread))),
      floor,
      building: pano.building,
      submittedAt: 0,
    }
  }
}

function copyGuesses(from: RoomData, to: RoomData): void {
  for (const [id, p] of from.players) {
    const q = to.players.get(id)!
    q.guess = p.guess ? { ...p.guess } : undefined
  }
}

function playMatch(seed: number): { mode: Gamemode; rounds: number } {
  const rnd = rng(seed)
  const settings = randomSettings(rnd)
  const n = 2 + Math.floor(rnd() * 5)
  const seats = Array.from({ length: n }, (_, i) => seat(`p${i}`))
  const panoramaCount = settings.gamemode === 'standard' ? Math.max(1, Math.min(settings.rounds, 1 + Math.floor(rnd() * 20))) : 10
  const oldRoom = room(settings, seats, panoramaCount)
  resetForMatch(oldRoom)
  const newRoom = cloneRoom(oldRoom)
  resetForMatch(newRoom)
  getMode(newRoom.settings.gamemode).beginMatch(newRoom)

  // Settings parity: the mode's normalize leaves valid old-mode settings alone.
  eq(normalizeSettings(settings), settings, `seed ${seed}: normalize changed ${settings.gamemode} settings`)

  let round = 0
  for (;;) {
    round++
    const pano: PlanSpot = { building: 'WF-1', floor: 1 + Math.floor(rnd() * 5), x: Math.round(rnd() * 4000), y: Math.round(rnd() * 4000) }
    const validFloors = rnd() < 0.2 ? [pano.floor, 1 + Math.floor(rnd() * 5)] : []
    randomGuesses(oldRoom, rnd, pano)
    copyGuesses(oldRoom, newRoom)

    // A seat leaves now and then, as cleanupPlayer would.
    if (rnd() < 0.03 && oldRoom.players.size > 1) {
      const id = Array.from(oldRoom.players.keys())[Math.floor(rnd() * oldRoom.players.size)]
      oldRoom.players.delete(id)
      newRoom.players.delete(id)
    }

    const a = oldResolve(oldRoom, round, pano, validFloors)
    const b = scoreRoundCore(newRoom, round, pano, validFloors)
    eq(core(b.results), core(a.results), `seed ${seed} ${settings.gamemode} round ${round}: rows`)
    eq(b.gameOver, a.gameOver, `seed ${seed} ${settings.gamemode} round ${round}: gameOver`)
    eq(b.info.hpThreshold, a.hpThreshold, `seed ${seed} round ${round}: hpThreshold`)
    for (const p of oldRoom.players.values()) p.guess = undefined
    for (const p of newRoom.players.values()) p.guess = undefined
    if (a.gameOver || b.gameOver) break
  }

  // Final order, winner, gems.
  const mode = getMode(newRoom.settings.gamemode)
  const oldSorted = Array.from(oldRoom.players.values()).sort(oldCompareStanding)
  const newSorted = Array.from(newRoom.players.values()).filter((p) => mode.inFinalResults(p)).sort((x, y) => mode.rank(x, y, newRoom))
  eq(newSorted.map((p) => p.username), oldSorted.map((p) => p.username), `seed ${seed}: final order`)
  const outcome = mode.finalOutcome(newRoom, newSorted)
  eq(Array.from(outcome.winners, (p) => p.username), oldSorted.slice(0, 1).map((p) => p.username), `seed ${seed}: winner`)
  eq(Array.from(outcome.ladderWinners, (p) => p.username), oldSorted.slice(0, 1).map((p) => p.username), `seed ${seed}: ladder winner`)
  for (const p of newSorted) {
    const old = oldRoom.players.get(p.socketId)!
    eq(gemsFromScore(p.score, newRoom.settings, outcome.winners.has(p)), oldGems(old.score, oldRoom.settings), `seed ${seed}: gems for ${p.username}`)
  }

  // Bot-match result (settleBotMatch): the old score comparison against the mode's rank.
  if (newSorted.length >= 2 && settings.gamemode === 'standard') {
    const [h, bot] = [newSorted[newSorted.length - 1], newSorted[0]]
    const oldResult = h.score > bot.score ? 'win' : h.score < bot.score ? 'loss' : 'draw'
    const order = mode.rank(h, bot, newRoom)
    const newResult = order < 0 ? 'win' : order > 0 ? 'loss' : 'draw'
    eq(newResult, oldResult, `seed ${seed}: bot-match result`)
  }
  return { mode: settings.gamemode, rounds: round }
}

const matches = Number(process.argv[2] ?? 3000)
const seed0 = Number(process.argv[3] ?? 1)
const tally: Record<string, { matches: number; rounds: number }> = {}
for (let i = 0; i < matches; i++) {
  const { mode, rounds } = playMatch(seed0 + i)
  tally[mode] = tally[mode] ?? { matches: 0, rounds: 0 }
  tally[mode].matches++
  tally[mode].rounds += rounds
}
check(Object.keys(tally).length === 3, 'every old mode was played')
for (const [mode, t] of Object.entries(tally)) console.log(`  ${mode.padEnd(12)} ${t.matches} matches, ${t.rounds} rounds`)
if (failureCount() > 0) {
  console.error(`parity: ${failureCount()} mismatches`)
  process.exit(1)
}
console.log(`parity: OK, ${matches} matches, old and new paths identical`)
