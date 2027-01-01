/**
 * Scripted rounds for every mode strategy: fixed guesses in, the expected
 * scores, HP, eliminations, team totals and winners out. No server, no
 * database. The socket-level run of the same modes is headless.ts.
 *
 *   npx tsx lib/socket/modes/dev/strategies.ts
 */
import type { PlanSpot } from '@/lib/constants'
import { calculateRoundScore } from '@/lib/scoreUtils'
import { calcGemsBoostFromTime } from '@/lib/gameSettings'
import { gemsFromScore, modeGemBoost } from '@/lib/gems'
import { MODE_RULES, blitzFactor, duelMultiplier, normalizeTeam, seatLimit } from '@/lib/versusModes'
import { GAMEMODES, type Gamemode } from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../../types'
import { MODES, getMode, normalizeSettings } from '../index'
import { scoreRoundCore, type RoundOutcome } from '../engine'
import { syncCoopSeat } from '../coop'
import { check, eq, failureCount, resetForMatch, room, seat, settingsFor } from './fixtures'

const PANO: PlanSpot = { building: 'WF-1', floor: 2, x: 1000, y: 1000 }

/** A guess `dx` px east of the spot on `floor` (2 is right), sent `at` ms into the round. */
function guess(p: PlayerState, dx: number | null, floor = 2, at = 0): void {
  p.guess = dx === null ? undefined : { ...PANO, x: PANO.x + dx, floor, submittedAt: at }
}
function pts(dx: number): number {
  return calculateRoundScore({ ...PANO, x: PANO.x + dx }, PANO).score
}

function begin(r: RoomData): void {
  resetForMatch(r)
  getMode(r.settings.gamemode).beginMatch(r)
}

function play(r: RoomData, round: number, guesses: Record<string, [number | null, number?, number?]>): RoundOutcome {
  for (const p of r.players.values()) {
    const g = guesses[p.username]
    if (g) guess(p, g[0], g[1] ?? 2, g[2] ?? 0)
    else p.guess = undefined
  }
  const out = scoreRoundCore(r, round, PANO, [])
  for (const p of r.players.values()) p.guess = undefined
  return out
}

function finish(r: RoomData) {
  const mode = getMode(r.settings.gamemode)
  const sorted = Array.from(r.players.values()).filter((p) => mode.inFinalResults(p)).sort((a, b) => mode.rank(a, b, r))
  return { sorted: sorted.map((p) => p.username), outcome: mode.finalOutcome(r, sorted), seats: sorted }
}

function row(out: RoundOutcome, username: string) {
  const found = out.results.find((x) => x.username === username)
  if (!found) throw new Error(`no row for ${username}`)
  return found
}

function section(name: string, fn: () => void): void {
  const before = failureCount()
  fn()
  console.log(`  ${failureCount() === before ? 'ok  ' : 'FAIL'} ${name}`)
}

/* ── Registry ─────────────────────────────────────────────────────────── */

section('registry: every mode has a strategy and rules', () => {
  for (const g of GAMEMODES) {
    eq(MODES[g].key, g, `MODES.${g}.key`)
    eq(MODES[g].rules.key, g, `MODE_RULES.${g}.key`)
  }
  eq(getMode('nonsense').key, 'standard', 'unknown mode plays as Klasyk')
  eq(GAMEMODES.filter((g) => MODE_RULES[g].quickMatch), ['standard', 'blitz'], 'quick match modes')
  eq(GAMEMODES.filter((g) => MODE_RULES[g].botMatch), ['standard', 'duel'], 'bot match modes')
})

/* ── Two buildings on one set of pixels ───────────────────────────────── */

section('the other building is a wrong floor, however close the pin', () => {
  const gym: PlanSpot = { building: 'WF-2', floor: 2, x: 1000, y: 1000 }
  const school: PlanSpot = { ...gym, building: 'WF-1' }
  eq(calculateRoundScore(gym, gym).score, 500, 'the gym, on the spot')
  eq(calculateRoundScore(school, gym), { score: 0, distance: Infinity, wrongFloor: true }, 'the same pixels in the school')
  eq(calculateRoundScore(school, gym, [1, 2]).score, 0, 'the floors a photo also counts on are floors of its own building')
  const r = room(normalizeSettings(settingsFor('standard')), [seat('a'), seat('b')])
  begin(r)
  const [a, b] = r.players.values()
  a.guess = { ...gym, submittedAt: 0 }
  b.guess = { ...school, submittedAt: 0 }
  const rows = scoreRoundCore(r, 1, gym, []).results
  eq(rows.map((x) => [x.score, x.wrongFloor, x.guessBuilding]), [[500, false, 'WF-2'], [0, true, 'WF-1']], 'a match round')
})

/* ── Pojedynek ────────────────────────────────────────────────────────── */

section('duel: multiplier table', () => {
  eq([1, 2, 3, 4, 5, 6, 7, 8, 9].map(duelMultiplier), [1, 1, 1, 1.5, 1.5, 2, 2, 2.5, 2.5], 'duelMultiplier 1..9')
})

section('duel: settings are two seats, rounds a cap', () => {
  const s = normalizeSettings(settingsFor('duel', { maxPlayers: 8, rounds: 0 }))
  eq([s.maxPlayers, s.rounds], [2, 0], 'maxPlayers 2, uncapped allowed')
  const r = room(s, [seat('a'), seat('b'), seat('c')])
  eq(getMode('duel').startBlocker(r), 'Pojedynek jest dla dwóch graczy.', 'third seat blocks the start')
})

section('duel: the weaker side loses the difference times the multiplier', () => {
  const r = room(normalizeSettings(settingsFor('duel', { rounds: 0 })), [seat('a'), seat('b')])
  begin(r)
  const b1 = pts(300)
  let out = play(r, 1, { a: [0], b: [300] })
  eq(row(out, 'b').hpLost, 500 - b1, 'round 1: b loses the difference')
  eq(row(out, 'b').hp, 1000 - (500 - b1), 'round 1: b HP')
  eq(row(out, 'a').hp, 1000, 'round 1: a untouched')
  eq(out.info.duel, { multiplier: 1, damage: 500 - b1, diff: 500 - b1, loser: 'b' }, 'round 1 info')
  out = play(r, 2, { a: [0], b: [0] })
  eq(out.info.duel?.loser, null, 'round 2: a tie costs nobody')
  play(r, 3, { a: [0], b: [0] })
  out = play(r, 4, { a: [0], b: [300] })
  eq(out.info.duel?.damage, Math.round((500 - b1) * 1.5), 'round 4: ×1.5')
  check(!out.gameOver, 'not over while both have HP')
  // Keep hitting until b is out.
  let round = 5
  while (!out.gameOver && round < 30) out = play(r, round++, { a: [0], b: [null] })
  const b = r.players.get('sock-b')!
  check(b.eliminated && b.hp === 0, 'b is out at 0 HP')
  check(out.gameOver, 'the duel ends when one side is out')
  check(out.eliminated.some((p) => p.username === 'b') && row(out, 'b').eliminatedNow === true, 'eliminatedNow on the row')
  const f = finish(r)
  eq(f.sorted, ['a', 'b'], 'a ranks first')
  eq(Array.from(f.outcome.winners, (p) => p.username), ['a'], 'a wins')
})

section('duel: at the cap more HP wins, even on fewer points', () => {
  const r = room(normalizeSettings(settingsFor('duel', { rounds: 4 })), [seat('a'), seat('b')])
  begin(r)
  // A guess dx px off scores 530 - dx (30 px perfect radius, 500 px range).
  eq([pts(330), pts(280)], [200, 250], 'score curve as the test assumes')
  play(r, 1, { a: [330], b: [0] }) // ×1: a loses 300
  play(r, 2, { a: [0], b: [0] })
  play(r, 3, { a: [0], b: [0] })
  const r4 = play(r, 4, { a: [0], b: [280] }) // ×1.5: b loses 375
  check(r4.gameOver, 'cap reached')
  const a = r.players.get('sock-a')!
  const b = r.players.get('sock-b')!
  eq([a.hp, b.hp], [700, 625], 'HP after four rounds')
  eq([a.score, b.score], [1700, 1750], 'b has more points')
  const f = finish(r)
  eq(f.sorted, ['a', 'b'], 'more HP ranks first')
  // The bot-match result is the sign of rank(human, bot).
  const order = getMode('duel').rank(a, b, r)
  eq(order < 0 ? 'win' : order > 0 ? 'loss' : 'draw', 'win', 'bot-match result follows HP, not points')
})

/* ── Blitz ────────────────────────────────────────────────────────────── */

section('blitz: fixed 20 s clock, no squeeze', () => {
  const s = normalizeSettings(settingsFor('blitz', { timePerRound: 90, guessStress: true }))
  eq([s.timePerRound, s.guessStress], [20, false], '20 s, guess stress off')
  eq([blitzFactor(20000, 20000), blitzFactor(10000, 20000), blitzFactor(0, 20000), blitzFactor(-5000, 20000)], [1, 0.75, 0.5, 0.5], 'factor table')
})

section('blitz: score times the speed factor, measured on the server clock', () => {
  const r = room(normalizeSettings(settingsFor('blitz')), [seat('fast'), seat('mid'), seat('late')])
  begin(r)
  r.roundStartedAt = 1_000_000
  const at = (ms: number) => 1_000_000 + ms
  const out = play(r, 1, { fast: [0, 2, at(0)], mid: [0, 2, at(10_000)], late: [0, 2, at(19_999)] })
  eq(row(out, 'fast').score, 500, 'instant: full 500')
  eq(row(out, 'mid').score, 375, 'half time: ×0.75')
  eq(row(out, 'mid').baseScore, 500, 'baseScore kept')
  eq(row(out, 'mid').timeFactor, 0.75, 'timeFactor sent')
  check((row(out, 'late').score ?? 0) >= 250 && row(out, 'late').score <= 251, 'buzzer: about ×0.5')
  eq(out.info.blitz, { roundSeconds: 20 }, 'info carries the round length')
})

/* ── Klasa na klasę ───────────────────────────────────────────────────── */

section('class_teams: class labels', () => {
  eq([normalizeTeam('2b'), normalizeTeam(' 1 tl '), normalizeTeam('4-D'), normalizeTeam('abc'), normalizeTeam('2B!'), normalizeTeam('1234567'), normalizeTeam(7)],
    ['2B', '1TL', '4D', null, null, null, null], 'normalizeTeam')
})

section('class_teams: start rules', () => {
  const r = room(normalizeSettings(settingsFor('class_teams')), [seat('a', { team: '2B' }), seat('b')])
  eq(getMode('class_teams').startBlocker(r), 'Każdy musi wybrać klasę.', 'a seat without a class blocks')
  r.players.get('sock-b')!.team = '2B'
  eq(getMode('class_teams').startBlocker(r), 'Potrzeba co najmniej dwóch klas.', 'one class blocks')
  r.players.get('sock-b')!.team = '3A'
  eq(getMode('class_teams').startBlocker(r), null, 'two classes start')
})

section('class_teams: the class average decides, the whole class wins', () => {
  const r = room(normalizeSettings(settingsFor('class_teams', { rounds: 2 })), [
    seat('a1', { team: '2B' }), seat('a2', { team: '2B' }), seat('b1', { team: '3A' }),
  ], 2)
  begin(r)
  let out = play(r, 1, { a1: [0], a2: [null], b1: [0] })
  const t1 = out.info.teams!
  eq(t1.map((t) => [t.team, t.roundScore, t.total, t.members, t.rank]), [
    ['3A', 500, 500, 1, 1],
    ['2B', 250, 250, 2, 2],
  ], 'round 1: 2B averages (500 + 0) / 2, so a lone 500 beats it')
  eq(row(out, 'a1').team, '2B', 'rows carry the class')
  out = play(r, 2, { a1: [0], a2: [0], b1: [null] })
  check(out.gameOver, 'cap reached')
  const f = finish(r)
  eq(f.sorted, ['a1', 'a2', 'b1'], 'the winning class first, best member first')
  eq(Array.from(f.outcome.winners, (p) => p.username).sort(), ['a1', 'a2'], 'both 2B members win')
  eq(Array.from(f.outcome.ladderWinners, (p) => p.username).sort(), ['a1', 'a2'], 'a class win is a versus win')
  eq(f.outcome.summary.teams?.map((t) => [t.team, t.total]), [['2B', 750], ['3A', 500]], 'summary standings')
  const a2 = r.players.get('sock-a2')!
  eq(gemsFromScore(a2.score, r.settings, true), Math.ceil(Math.floor(a2.score / 500) * (1 + 0 + 0 + 0.25)), 'winners get +25%')
  eq(modeGemBoost(r.settings, false), 0, 'losers get no mode bonus')
})

section('class_teams: a tie at the top has no winner; a class that left forfeits', () => {
  const r = room(normalizeSettings(settingsFor('class_teams', { rounds: 1 })), [seat('a', { team: '2B' }), seat('b', { team: '3A' })], 1)
  begin(r)
  play(r, 1, { a: [0], b: [0] })
  eq(finish(r).outcome.winners.size, 0, 'tie: no winner')

  const r2 = room(normalizeSettings(settingsFor('class_teams', { rounds: 5 })), [seat('a', { team: '2B' }), seat('b', { team: '3A' }), seat('c', { team: '3A' })])
  begin(r2)
  play(r2, 1, { a: [0], b: [null], c: [null] })
  r2.players.delete('sock-a')
  check(getMode('class_teams').isGameOver(r2, 1), 'one class left: the match is over')
  eq(Array.from(finish(r2).outcome.winners, (p) => p.username).sort(), ['b', 'c'], 'the class still at the table wins')
})

/* ── Razem na Węglarza ────────────────────────────────────────────────── */

section('coop: Węglarz takes a seat, and leaves with the mode', () => {
  const r = room(normalizeSettings(settingsFor('coop', { maxPlayers: 6 })), [seat('a')])
  r.status = 'lobby'
  syncCoopSeat(r)
  const bot = Array.from(r.players.values()).find((p) => p.bot)
  check(bot && bot.ready && bot.username === '#bot:weglarz' && bot.bot?.key === 'weglarz', 'bot seat added, ready')
  check(r.coopBot?.matchRef, 'coop seed minted')
  eq(seatLimit(r.settings), 7, 'seat limit = maxPlayers + Węglarz')
  eq(getMode('coop').startBlocker(r), 'Potrzeba co najmniej dwóch graczy. Węglarz już czeka.', 'one person cannot start')
  r.players.set('sock-b', seat('b'))
  eq(getMode('coop').startBlocker(r), null, 'two people start')
  const easy = { ...r.settings, coopLevel: 'easy' as const }
  r.settings = easy
  syncCoopSeat(r)
  eq(Array.from(r.players.values()).find((p) => p.bot)?.bot?.closeChance, 0.45, 'level swap changes his strength')
  eq(Array.from(r.players.values()).filter((p) => p.bot).length, 1, 'still one Węglarz')
  r.settings = normalizeSettings({ ...r.settings, gamemode: 'standard' })
  syncCoopSeat(r)
  eq(Array.from(r.players.values()).some((p) => p.bot), false, 'leaving coop removes him')
  eq(r.coopBot, undefined, 'and his seed')
})

section('coop: the team average against his score, round by round', () => {
  const r = room(normalizeSettings(settingsFor('coop', { rounds: 2 })), [seat('a'), seat('b')], 2)
  syncCoopSeat(r)
  begin(r)
  let out = play(r, 1, { a: [0], b: [null], '#bot:weglarz': [230] })
  eq(out.info.coop && [out.info.coop.teamScore, out.info.coop.botScore, out.info.coop.roundWinner, out.info.coop.roundsWon],
    [250, 300, 'bot', 0], 'round 1: (500 + 0) / 2 loses to his 300')
  out = play(r, 2, { a: [0], b: [0], '#bot:weglarz': [null] })
  eq(out.info.coop && [out.info.coop.teamTotal, out.info.coop.botTotal, out.info.coop.roundWinner, out.info.coop.roundsWon],
    [750, 300, 'team', 1], 'round 2 and the totals')
  check(out.gameOver, 'cap reached')
  const f = finish(r)
  eq(f.sorted.includes('#bot:weglarz'), false, 'Węglarz is not on the podium')
  eq(f.outcome.summary.coop?.won, true, 'team total beats his')
  eq(Array.from(f.outcome.winners, (p) => p.username).sort(), ['a', 'b'], 'every person wins')
  eq(f.outcome.ladderWinners.size, 0, 'not a versus win')
  eq(modeGemBoost(r.settings, true), 0.3, '+30% gems for the winners')
})

section('coop: losing to him', () => {
  const r = room(normalizeSettings(settingsFor('coop', { rounds: 1 })), [seat('a'), seat('b')], 1)
  syncCoopSeat(r)
  begin(r)
  play(r, 1, { a: [null], b: [null], '#bot:weglarz': [0] })
  const f = finish(r)
  eq([f.outcome.summary.coop?.won, f.outcome.winners.size], [false, 0], 'team lost, nobody wins')
})

/* ── Nagła śmierć ─────────────────────────────────────────────────────── */

section('sudden_death: wrong floor or no guess and you are out', () => {
  const r = room(normalizeSettings(settingsFor('sudden_death', { rounds: 0 })), [seat('a'), seat('b'), seat('c'), seat('d')])
  begin(r)
  let out = play(r, 1, { a: [0], b: [0, 4], c: [null], d: [800] })
  eq(out.info.eliminated, ['b', 'c'], 'b (wrong floor) and c (no guess) out')
  eq([row(out, 'b').eliminatedNow, row(out, 'c').eliminatedNow, row(out, 'a').eliminatedNow], [true, true, undefined], 'eliminatedNow')
  check(!out.gameOver, 'two left: go on')
  out = play(r, 2, { a: [0, 5], d: [0, 1] })
  eq([out.info.allMissed, out.info.eliminated], [true, []], 'everyone missed: nobody goes out')
  eq(out.results.filter((x) => x.eliminated).map((x) => x.username), ['b', 'c'], 'spectators still listed')
  out = play(r, 3, { a: [0], d: [0, 3] })
  check(out.gameOver, 'one left: over')
  const f = finish(r)
  eq(f.sorted, ['a', 'd', 'b', 'c'], 'survivor, then later knock-outs, then by points')
  eq(Array.from(f.outcome.winners, (p) => p.username), ['a'], 'a wins')
})

/* ── Gems ─────────────────────────────────────────────────────────────── */

section('gems: the mode bonus per mode', () => {
  const bonus: Record<Gamemode, [number, number]> = {
    standard: [0, 0], health_loss: [0.25, 0.25], best_score: [0.2, 0.2], duel: [0.2, 0.2],
    blitz: [0.1, 0.1], class_teams: [0, 0.25], coop: [0, 0.3], sudden_death: [0.25, 0.25],
  }
  for (const g of GAMEMODES) {
    eq([modeGemBoost({ gamemode: g }, false), modeGemBoost({ gamemode: g }, true)], bonus[g], `${g} bonus (lost, won)`)
  }
  eq(gemsFromScore(2600, { gamemode: 'blitz', restriction: 'none', timePerRound: 20 }), Math.ceil(5 * (1 + 0 + calcGemsBoostFromTime(20) + 0.1)), 'blitz total')
})

if (failureCount() > 0) {
  console.error(`strategies: ${failureCount()} failures`)
  process.exit(1)
}
console.log('strategies: OK')
