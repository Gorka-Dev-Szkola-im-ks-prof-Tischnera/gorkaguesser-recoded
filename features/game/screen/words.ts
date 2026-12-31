import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { plural } from '@/lib/mapCoverage'
import { distanceToMeters } from '@/lib/scoreUtils'
import type { RoundResult } from '../useGameStore'

/** The words and colours of a round's result, the same on the map, in the summary and on the picture one shares. */

export const points = (n: number) => `${n} ${plural(n, 'punkt', 'punkty', 'punktów')}`

/** g: close, y: so so, p: far. The classes of `.pips` and `.fr`. */
export const toneOf = (r: RoundResult) => (r.score >= 400 ? 'g' : r.score >= 200 ? 'y' : 'p')

const otherBuilding = (r: RoundResult) => !r.skipped && r.guessedBuilding !== r.correctBuilding
const placeOf = (r: RoundResult) => floorLabel(r.correctBuilding as Building, r.correctFloor as Floor)

/** Under the frame of a round: short. */
export function missShort(r: RoundResult): string {
  if (r.lost) return 'brak danych'
  if (r.skipped) return 'bez pinezki'
  if (r.timedOut) return 'po czasie'
  if (otherBuilding(r)) return 'zły budynek'
  if (r.wrongFloor || r.distance === null) return 'złe piętro'
  return `${distanceToMeters(r.distance)} m od celu`
}

/** Next to the points, right after the guess. */
export function missLong(r: RoundResult): string {
  if (r.lost) return 'Strzał doszedł, ale odpowiedź zgubiła się po drodze. Punkty zobaczysz na koniec gry.'
  if (r.skipped) return 'Czas minął bez pinezki.'
  if (r.timedOut) return 'Strzał doszedł po czasie, więc punktów nie ma.'
  if (otherBuilding(r)) return `Inny budynek: zdjęcie zrobiono ${r.correctBuilding === 'WF-2' ? 'w sali WF' : 'w szkole'}, na ${placeOf(r)}.`
  // A round whose answer got lost knows its points from the end of the game, but not the place.
  if (r.wrongFloor || r.distance === null) return r.correctName ? `Inne piętro: zdjęcie zrobiono na ${placeOf(r)}.` : 'Inne piętro.'
  return `${distanceToMeters(r.distance)} m od celu. ${r.score >= 400 ? 'Prawie w punkt!' : r.score >= 200 ? 'Niezły strzał.' : 'Daleko, ale piętro dobre.'}`
}
