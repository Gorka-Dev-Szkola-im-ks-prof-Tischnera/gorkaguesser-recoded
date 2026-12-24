/**
 * The quick match rating without a server or a database: the maths
 * (lib/versusRating.ts), every case that must NOT move a rating
 * (lib/socket/quickRating.ts), and that nothing about it reaches getRoomState.
 *
 *   npx tsx lib/socket/dev/quickRating.ts
 *
 * What does move a rating is written to a database: quickRatingHeadless.ts.
 */
import { K_PROVISIONAL, K_SETTLED, PROVISIONAL_MATCHES } from '@/lib/bots/elo'
import {
  QUICK_LOSS_FACTOR,
  QUICK_RATING_FLOOR,
  QUICK_RATING_START,
  rateQuickMatch,
  type QuickScore,
} from '@/lib/versusRating'
import { check, eq, failureCount, rng, room, seat, settingsFor } from '../modes/dev/fixtures'
import {
  newQuickRated,
  pendingQuickRatings,
  quickRatedAborted,
  quickRatedStarted,
  quickRatedStarting,
  quickSeatGone,
  settleQuickByScore,
  settleQuickForfeit,
} from '../quickRating'
import { serverState } from '../roomState'
import { getRoomState } from '../roomView'
import type { PlayerState, RoomData } from '../types'

const NEW = 0
const SETTLED = PROVISIONAL_MATCHES

/** The two changes of one match. */
function change(ratingA: number, ratingB: number, scoreA: QuickScore, matchesA = SETTLED, matchesB = matchesA): [number, number] {
  const after = rateQuickMatch({ rating: ratingA, matches: matchesA }, { rating: ratingB, matches: matchesB }, scoreA)
  return [after.a - ratingA, after.b - ratingB]
}

/* ── The maths ───────────────────────────────────────────────────────── */
console.log('- maths')
const S = QUICK_RATING_START
eq(change(S, S, 1, NEW), [16, -12], 'two new players: +16 and -12')
eq(change(S, S, 0, NEW), [-12, 16], 'the same from the other side')
eq(change(S, S, 1), [12, -9], 'two settled players: +12 and -9')
eq(change(S, S, 0.5, NEW), [0, 0], 'a draw between equals moves nobody')

eq(change(S, S, 1, NEW, SETTLED), [K_PROVISIONAL / 2, -(K_SETTLED / 2) * QUICK_LOSS_FACTOR], 'each side has its own K')
eq(change(S, S, 1, SETTLED - 1)[0], 16, 'the last provisional match')
eq(change(S, S, 1, SETTLED)[0], 12, 'the first settled one')

eq(change(1600, 1000, 1), [1, -1], 'a favourite by 600 wins next to nothing')
eq(change(1600, 1000, 0), [-17, 23], 'and loses a lot, still less than the other one wins')
eq(change(1600, 1000, 0.5), [-8, 11], 'a draw costs the favourite')

eq(change(QUICK_RATING_FLOOR, QUICK_RATING_FLOOR, 0), [0, 12], 'nobody drops below the floor, the winner still gains')
eq(change(QUICK_RATING_FLOOR + 4, QUICK_RATING_FLOOR + 4, 0), [-4, 12], 'a loss stops at the floor')

let grows = true
let strictly = true
let mirrored = true
for (const matches of [NEW, SETTLED]) {
  for (let gap = -2000; gap <= 2000; gap++) {
    const [win, loss] = change(3000 + gap, 3000, 1, matches)
    if (win < -loss) grows = false
    // Under 4 points both can round to the same number.
    if (win >= 4 && win <= -loss) strictly = false
    const [otherLoss, otherWin] = change(3000, 3000 + gap, 0, matches)
    if (otherWin !== win || otherLoss !== loss) mirrored = false
  }
}
check(grows, 'at any gap the win gives at least what the loss takes')
check(strictly, 'and more than that from 4 points up')
check(mirrored, 'the order of the two players does not matter')

{
  // 40 players of the same skill, 100 matches each against random others.
  const rand = rng(7)
  const pool = Array.from({ length: 40 }, () => ({ rating: S, matches: 0 }))
  const averages: string[] = []
  for (let n = 1; n <= 100; n++) {
    const order = pool.map((p) => ({ p, at: rand() })).sort((x, y) => x.at - y.at).map((x) => x.p)
    for (let i = 0; i < order.length; i += 2) {
      const [a, b] = [order[i], order[i + 1]]
      const after = rateQuickMatch(a, b, rand() < 0.5 ? 1 : 0)
      a.rating = after.a; a.matches++
      b.rating = after.b; b.matches++
    }
    if ([15, 50, 100].includes(n)) averages.push(`${n}: ${Math.round(pool.reduce((s, p) => s + p.rating, 0) / pool.length)}`)
  }
  const average = pool.reduce((s, p) => s + p.rating, 0) / pool.length
  check(average > S + 100 && average < S + 250, `the average grows with the matches played (${average})`)
  console.log(`  average of 40 equal players after N matches each  ${averages.join('  ')}`)
}

/* ── What must not move a rating ─────────────────────────────────────── */
console.log('- cases without a rating')

const ANIA = 11
const BARTEK = 7

function queueRoom(names: Array<[string, number]> = [['ania', ANIA], ['bartek', BARTEK]]): RoomData {
  const r = room(settingsFor('standard', { maxPlayers: 2 }), names.map(([n, userId]) => seat(n, { userId })))
  r.kind = 'quick'
  r.status = 'lobby'
  r.quickRated = newQuickRated(ANIA, BARTEK)
  return r
}
function start(r: RoomData): void {
  quickRatedStarting(r)
  quickRatedStarted(r)
}
function seatNamed(r: RoomData, name: string): PlayerState {
  const found = Array.from(r.players.values()).find((p) => p.username === name)
  if (!found) throw new Error(`no seat ${name}`)
  return found
}
/** Take the seat away and report it, the way cleanupPlayer does. */
function leave(r: RoomData, name: string): void {
  const p = seatNamed(r, name)
  r.players.delete(p.socketId)
  quickSeatGone(r, p.userId)
}
const none = (label: string) => eq(pendingQuickRatings(), 0, label)

eq(newQuickRated(ANIA, ANIA), undefined, 'one account twice is no match')
eq(newQuickRated(ANIA, BARTEK)?.pair, [BARTEK, ANIA], 'the lower id is player A')
check(newQuickRated(ANIA, BARTEK)?.matchRef !== newQuickRated(ANIA, BARTEK)?.matchRef, 'every room has its own matchRef')
{
  const r = queueRoom()
  start(r)
  eq(r.quickRated?.phase, 'running', 'the pair the queue made is rated')
}
{
  const r = queueRoom()
  leave(r, 'ania')
  settleQuickByScore(r)
  none('leaving in the lobby')
}
{
  const r = queueRoom()
  quickRatedStarting(r)
  leave(r, 'ania')
  quickRatedStarted(r)
  settleQuickForfeit(r)
  none('leaving before round one is on screen')
  quickRatedStarting(r)
  eq(r.quickRated?.phase, 'closed', 'and that room does not get a second chance')
}
{
  const r = queueRoom([['ania', ANIA], ['celina', 99]])
  start(r)
  eq(r.quickRated?.phase, 'closed', 'somebody else took the free seat')
  seatNamed(r, 'ania').score = 100
  settleQuickByScore(r)
  leave(r, 'ania')
  none('a match with somebody the queue did not pick')
}
{
  const r = queueRoom()
  r.settingsVersion++
  start(r)
  settleQuickByScore(r)
  none('settings the queue does not offer')
}
{
  const r = queueRoom()
  start(r)
  quickRatedAborted(r)
  settleQuickByScore(r)
  leave(r, 'ania')
  start(r)
  settleQuickByScore(r)
  none('a panorama that does not load, and the match after it')
}
{
  const r = queueRoom()
  start(r)
  seatNamed(r, 'ania').disconnectedAt = Date.now()
  seatNamed(r, 'bartek').disconnectedAt = Date.now()
  leave(r, 'ania')
  leave(r, 'bartek')
  none('both dropped and neither came back')
}
{
  const r = queueRoom()
  start(r)
  seatNamed(r, 'bartek').disconnectedAt = Date.now()
  settleQuickForfeit(r)
  seatNamed(r, 'bartek').disconnectedAt = null
  settleQuickForfeit(r)
  eq([r.quickRated?.phase, pendingQuickRatings()], ['running', 0], 'a drop that comes back in time changes nothing')
}
{
  const r = queueRoom()
  start(r)
  serverState.draining = true
  leave(r, 'ania')
  serverState.draining = false
  settleQuickForfeit(r)
  none('leaving because the server said it restarts')
}
{
  const r = room(settingsFor('standard'), [seat('ania', { userId: ANIA }), seat('bartek', { userId: BARTEK })])
  start(r)
  settleQuickByScore(r)
  leave(r, 'ania')
  none('a room the queue did not make')
}

/* ── Secrecy ─────────────────────────────────────────────────────────── */
console.log('- nothing in getRoomState')
{
  const r = queueRoom()
  start(r)
  const wire = JSON.stringify(getRoomState(r))
  check(!wire.includes(r.quickRated!.matchRef), 'the matchRef stays on the server')
  check(!/rated|rating/i.test(wire), 'and so does the word')
}

const failed = failureCount()
console.log(failed === 0 ? 'OK' : `${failed} FAILED`)
process.exit(failed > 0 ? 1 : 0)
