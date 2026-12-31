/**
 * The description on the profile: up to BIO_MAX characters in one of four looks, with up to three small facts under it
 * ("Ulubione piętro: P2"). Each fact is an id from a fixed list, so nothing a player types ends up there. Plain data, no React and
 * no Prisma: the editor, the profile and PATCH /api/profile read the same lists.
 */
import { BIO_STYLES, type BioFacts, type BioStyle } from '@/lib/apiTypes'
import { BUILDING_LABELS, FLOORS, floorLabel } from '@/lib/constants'
import { MODE_RULES } from '@/lib/versusModes'

export interface BioOption {
  id: string
  label: string
}

/** The floors of the school as the map names them, and the gym. */
export const BIO_FLOORS: readonly BioOption[] = [...FLOORS.map((floor) => floorLabel('WF-1', floor)), BUILDING_LABELS['WF-2']].map((name) => ({ id: name, label: name }))

/** The modes of the play screen, and Blitz, the one versus mode people name as their own. */
export const BIO_MODES: readonly BioOption[] = [
  { id: 'solo', label: 'Solo' },
  { id: 'versus', label: 'Versus' },
  { id: MODE_RULES.blitz.key, label: MODE_RULES.blitz.label },
  { id: 'puzzle', label: 'Puzzle' },
]

export const BIO_WHENS: readonly BioOption[] = [
  { id: 'morning', label: 'rano' },
  { id: 'break', label: 'na przerwie' },
  { id: 'after', label: 'po lekcjach' },
  { id: 'night', label: 'w nocy' },
]

/** The rows of the editor, in the order the facts are shown. */
export const BIO_ROWS: readonly { key: keyof BioFacts; name: string; options: readonly BioOption[] }[] = [
  { key: 'floor', name: 'Ulubione piętro', options: BIO_FLOORS },
  { key: 'mode', name: 'Mój tryb', options: BIO_MODES },
  { key: 'when', name: 'Gram', options: BIO_WHENS },
]

/** The facts out of User.bioFacts or a request body: unknown keys and ids are dropped. */
export function readBioFacts(json: unknown): BioFacts {
  const facts: BioFacts = {}
  if (typeof json !== 'object' || json === null) return facts
  for (const { key, options } of BIO_ROWS) {
    const id: unknown = Object.prototype.hasOwnProperty.call(json, key) ? (json as Record<string, unknown>)[key] : undefined
    if (typeof id === 'string' && options.some((o) => o.id === id)) facts[key] = id
  }
  return facts
}

/** User.bioStyle as one of the looks; anything else is the speech bubble. */
export function readBioStyle(style: string): BioStyle {
  return BIO_STYLES.find((s) => s === style) ?? 'say'
}

/** What the chips under the description say: "Ulubione piętro: P2", "Mój tryb: Versus", "Gram: w nocy". */
export function bioFactLines(facts: BioFacts): string[] {
  return BIO_ROWS.flatMap(({ key, name, options }) => {
    const option = options.find((o) => o.id === facts[key])
    return option ? [`${name}: ${option.label}`] : []
  })
}
