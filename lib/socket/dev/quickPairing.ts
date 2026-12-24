/**
 * Who the quick match queue pairs with whom (lib/socket/quickPairing.ts), with
 * made-up players and a made-up clock. No server, no database.
 *
 *   npx tsx lib/socket/dev/quickPairing.ts
 *
 * The queue itself, over real sockets: quickPairingHeadless.ts.
 */
import { QUICK_LOOK_AGAIN_MS, QUICK_RATING_START, QUICK_WINDOWS } from '@/lib/versusRating'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { check, eq, failureCount, rng } from '../modes/dev/fixtures'
import { pairQueue, ratingWindow, type WaitingPlayer } from '../quickPairing'
import { QUICK_MATCH_TIMEOUT_MS } from '../roomState'

interface Player extends WaitingPlayer { name: string }

/** The clock when a case starts. Not 0, so a wait is never mistaken for a time. */
const T0 = 1_000_000
const S = QUICK_RATING_START

/** Somebody who has waited `waited` ms at T0. */
function p(name: string, rating: number, waited = 0, mode: QuickMatchMode = 'standard'): Player {
  return { name, rating, queuedAt: T0 - waited, mode }
}
/** The pairs by name, `ms` after T0. */
function pairs(waiting: Player[], ms = 0): string[] {
  return pairQueue(waiting, T0 + ms).map(([a, b]) => `${a.name}+${b.name}`)
}

/* ── The window ──────────────────────────────────────────────────────── */
console.log('- the window')
{
  const at = (ms: number) => ratingWindow(ms)
  eq([at(0), at(4_999), at(5_000), at(10_000), at(14_999)], [100, 100, 200, 400, 400], 'the steps')
  eq(at(15_000), Infinity, 'after 15 s anyone fits')
  check(QUICK_WINDOWS.every((w, i) => i === 0 || (w.afterMs > QUICK_WINDOWS[i - 1].afterMs && w.within > QUICK_WINDOWS[i - 1].within)), 'it only grows')
  const last = QUICK_WINDOWS[QUICK_WINDOWS.length - 1]
  check(last.within === Infinity && last.afterMs + 5 * QUICK_LOOK_AGAIN_MS < QUICK_MATCH_TIMEOUT_MS, 'and is open to anyone well before the bot offer')
}

/* ── Small queues ────────────────────────────────────────────────────── */
console.log('- small queues')
eq(pairs([]), [], 'an empty queue')
eq(pairs([p('ania', S, 60_000)], 0), [], 'one player, however long they wait')
eq(pairs([p('ania', S), p('bartek', S)]), ['ania+bartek'], 'two new players start at once')
eq(pairs([p('ania', S), p('bartek', S, 1)]), ['bartek+ania'], 'the one who waited longer comes first')
eq(pairs([p('ania', S), p('bartek', S + 100)]), ['ania+bartek'], 'a gap as wide as the window fits')
eq(pairs([p('ania', S), p('bartek', S + 101)]), [], 'one point more does not')
{
  const far = [p('ania', 900), p('bartek', 1900)]
  eq([0, 5_000, 10_000, 14_999].map((ms) => pairs(far, ms)), [[], [], [], []], 'two players 1000 apart wait')
  eq(pairs(far, 15_000), ['ania+bartek'], 'and play each other after 15 s')
  const near = [p('ania', 1000), p('bartek', 1150)]
  eq([pairs(near, 0), pairs(near, 5_000)], [[], ['ania+bartek']], 'two players 150 apart wait 5 s')
  const middle = [p('ania', 1000), p('bartek', 1350)]
  eq([pairs(middle, 5_000), pairs(middle, 10_000)], [[], ['ania+bartek']], 'two players 350 apart wait 10 s')
}
eq(pairs([p('ania', 900, 15_000), p('bartek', 1900)]), ['ania+bartek'], 'whoever comes when the first one has waited 15 s plays at once')
eq(pairs([p('ania', 1000, 5_000), p('bartek', 1150)]), ['ania+bartek'], 'the window of the longer wait counts')
eq(pairs([p('ania', 1150), p('bartek', 1000, 5_000)]), ['bartek+ania'], 'also when that is the weaker one')

/* ── Who is picked ───────────────────────────────────────────────────── */
console.log('- who is picked')
eq(pairs([p('ania', 1000, 3_000), p('bartek', 1090, 2_000), p('celina', 1095, 1_000)]), ['bartek+celina'], 'the closest two play, not the two who waited longest')
eq(pairs([p('ania', S, 3_000), p('bartek', S, 2_000), p('celina', S, 1_000)]), ['ania+bartek'], 'among equals the two who waited longest')
eq(pairs([p('celina', S, 1_000), p('ania', S, 3_000), p('bartek', S, 2_000)]), ['ania+bartek'], 'whatever the order they come in')
eq(pairs([p('ania', 1000, 1_000), p('bartek', 1050, 3_000), p('celina', 1100, 2_000)]), ['bartek+celina'], 'two rivals equally close: the one who waited longer')
eq(pairs([p('ania', 1000), p('bartek', 1050), p('celina', 1060), p('darek', 1130)]), ['bartek+celina'], 'the best pair first, even if the other two are left without one')
eq(pairs([p('ania', 1000), p('bartek', 1010), p('celina', 1500), p('darek', 1530)]).sort(), ['ania+bartek', 'celina+darek'], 'two pairs at once')
eq(pairs([p('ania', 1600, 15_000), p('bartek', 1000), p('celina', 1000)]), ['ania+bartek'], 'after 15 s a player picks first, before two equal new ones')
eq(pairs([p('ania', 1600, 15_000), p('bartek', 1000, 14_000), p('celina', 1400)]), ['ania+celina'], 'and gets the closest rival')
eq(pairs([p('ania', 1000, 16_000), p('bartek', 1800, 17_000), p('celina', 1700)]), ['bartek+celina'], 'two of them: the longer wait picks first')

{
  const [ania, bartek, celina, darek] = [p('ania', 1000), p('bartek', 1010), p('celina', 1080), p('darek', 1700)]
  eq(pairs([ania, bartek, celina, darek]), ['ania+bartek'], 'four in the queue')
  eq(pairs([ania, celina, darek]), ['ania+celina'], 'the closest one left: the next one takes the seat')
  eq(pairs([ania, darek], 5_000), [], 'another one left: the last two are far apart')
  eq(pairs([ania, darek], 15_000), ['ania+darek'], 'and still get each other')
}

/* ── Two modes at once ───────────────────────────────────────────────── */
console.log('- two modes at once')
eq(pairs([p('ania', S, 60_000), p('bartek', S, 60_000, 'blitz')]), [], 'Klasyk and Blitz never meet')
eq(
  pairs([p('ania', 1000), p('bartek', 1000, 0, 'blitz'), p('celina', 1090), p('darek', 1090, 0, 'blitz')]).sort(),
  ['ania+celina', 'bartek+darek'],
  'each queue pairs its own, even with a closer rating next door',
)

/* ── A clock that jumps ──────────────────────────────────────────────── */
console.log('- a clock that jumps')
{
  const HOUR = 3_600_000
  const far = [p('ania', 900), p('bartek', 1900)]
  eq(pairs(far, -HOUR), [], 'back by an hour: they wait as if they had just come')
  eq(pairs([p('ania', S), p('bartek', S + 50)], -HOUR), ['ania+bartek'], 'and close ratings still pair')
  eq(pairs(far, 15_000), ['ania+bartek'], 'once it is right again so is the queue')
  eq(pairs([...far, p('celina', 950)], HOUR), ['ania+celina'], 'forward by an hour: everyone fits, nobody twice')
  eq(pairs([p('ania', 900), { ...p('bartek', 1900), queuedAt: T0 + HOUR }], 15_000), ['ania+bartek'], 'somebody from the future does not block the queue')
}

/* ── Crowds ──────────────────────────────────────────────────────────── */
console.log('- crowds')
{
  const rand = rng(11)
  const fits = (a: Player, b: Player, now: number) => Math.abs(a.rating - b.rating) <= ratingWindow(now - Math.min(a.queuedAt, b.queuedAt))
  let twice = 0
  let mixed = 0
  let leftOver = 0
  let outside = 0
  let notClosest = 0
  let changedInput = 0
  for (let run = 0; run < 2_000; run++) {
    const crowd = Array.from({ length: Math.floor(rand() * 24) }, (_, i) =>
      p(`${i}`, 700 + Math.floor(rand() * 900), Math.floor(rand() * 17_000), rand() < 0.5 ? 'standard' : 'blitz'))
    const before = JSON.stringify(crowd)
    const made = pairQueue(crowd, T0)
    if (JSON.stringify(crowd) !== before) changedInput++
    const paired = made.flat()
    if (new Set(paired).size !== paired.length) twice++
    for (const [a, b] of made) {
      if (a.mode !== b.mode) mixed++
      if (!fits(a, b, T0)) outside++
    }
    const left = crowd.filter((x) => !paired.includes(x))
    if (left.some((a) => left.some((b) => a !== b && a.mode === b.mode && fits(a, b, T0)))) leftOver++
    const fresh = crowd.filter((x) => x.mode === 'standard' && T0 - x.queuedAt < 15_000)
    const gaps = fresh.flatMap((a, i) => fresh.slice(i + 1).filter((b) => fits(a, b, T0)).map((b) => Math.abs(a.rating - b.rating)))
    const [first] = pairQueue(fresh, T0)
    if ((first ? Math.abs(first[0].rating - first[1].rating) : Infinity) !== Math.min(Infinity, ...gaps)) notClosest++
  }
  eq(twice, 0, 'nobody is in two pairs')
  eq(mixed, 0, 'no pair mixes the modes')
  eq(outside, 0, 'no pair is outside the window')
  eq(leftOver, 0, 'no two people who fit are left waiting')
  eq(notClosest, 0, 'the first pair is the closest one there is')
  eq(changedInput, 0, 'the queue handed in is not touched')
}
{
  // An hour of a busy evening, looked at every second: one to three people come
  // each time, nearly all close to 1000, and a few far away from everybody.
  const rand = rng(5)
  let queue: Player[] = []
  let longest = 0
  let rare = 0
  let played = 0
  for (let ms = 0; ms < 3_600_000; ms += QUICK_LOOK_AGAIN_MS) {
    for (let n = 1 + Math.floor(rand() * 3); n > 0; n--) {
      const odd = rand() < 0.02
      if (odd) rare++
      queue.push({ name: `${ms}-${n}`, mode: 'standard', queuedAt: ms, rating: odd ? 2600 + Math.floor(rand() * 4) * 700 : 950 + Math.floor(rand() * 100) })
    }
    const made = pairQueue(queue, ms)
    const gone = new Set(made.flat())
    for (const x of gone) longest = Math.max(longest, ms - x.queuedAt)
    played += gone.size
    queue = queue.filter((x) => !gone.has(x))
    longest = Math.max(longest, ...queue.map((x) => ms - x.queuedAt))
  }
  check(rare > 50 && longest <= 20_000, `nobody is passed over for ever (longest wait ${longest} ms, ${rare} unusual ratings)`)
  console.log(`  ${played} players paired in an hour, longest wait ${longest / 1000} s`)
}
{
  const crowd = Array.from({ length: 500 }, (_, i) => p(`${i}`, 500 + (i * 7919) % 1500))
  const t = performance.now()
  const now = pairQueue(crowd, T0).length
  const later = pairQueue(crowd, T0 + 15_000).length
  const took = performance.now() - t
  check(now > 200, `500 people at once: most play straight away (${now} pairs)`)
  eq(later, 250, 'and after 15 s every one of them')
  check(took < 500, `fast enough (${Math.round(took)} ms)`)
}

const failed = failureCount()
console.log(failed === 0 ? 'OK' : `${failed} FAILED`)
process.exit(failed > 0 ? 1 : 0)
