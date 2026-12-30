import { eloChevron, eloTitle, expectedScore } from '@/lib/bots/elo'

/** Where each title of eloTitle() begins. */
const STEPS = [400, 800, 1200, 1600, 2000, 2400, 2800]

/** A rating on its way to the next title. `next` is null at the top. */
export function onLadder(elo: number) {
  const at = STEPS.findIndex((from) => elo < from)
  const [from, to] = at < 0 ? [STEPS[STEPS.length - 1], elo] : [STEPS[at - 1] ?? 0, STEPS[at]]
  return { title: eloTitle(elo), chevrons: eloChevron(elo), next: at < 0 ? null : eloTitle(to), left: to - elo, share: at < 0 ? 1 : (elo - from) / (to - from) }
}

/** Rounded, so it reads as a claim and not as false precision. */
export function chanceText(mine: number, theirs: number): string {
  const pct = Math.round(expectedScore(mine, theirs) * 100)
  return pct >= 97 ? 'prawie pewna wygrana' : pct <= 3 ? 'prawie bez szans' : `szanse około ${pct}%`
}
