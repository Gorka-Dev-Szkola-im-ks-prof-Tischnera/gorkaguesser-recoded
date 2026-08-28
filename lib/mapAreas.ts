/**
 * Room types for the learn-the-school map.
 *
 * A closed vocabulary rather than free text, because the marker art and the
 * filter chips both key off it — and because "sala lekcyjna" / "klasa" /
 * "sala" typed three different ways by the same person on three evenings is
 * exactly how a small content set becomes unusable.
 *
 * The schema stores it as a bare `String` (this repo has no Prisma enums), so
 * this list is the only thing keeping it honest. Validate against it on write.
 */

export const ROOM_TYPES = [
  'classroom',
  'lab',
  'gym',
  'canteen',
  'library',
  'office',
  'toilet',
  'stairs',
  'lift',
  'corridor',
  'outside',
  'other',
] as const

export type RoomType = (typeof ROOM_TYPES)[number]

export function isRoomType(value: unknown): value is RoomType {
  return typeof value === 'string' && (ROOM_TYPES as readonly string[]).includes(value)
}

/** Polish label and the marker colour for each type. */
export const ROOM_TYPE_META: Record<RoomType, { label: string; colour: string; ink: string }> = {
  classroom: { label: 'Sala lekcyjna', colour: 'var(--gg-yellow)', ink: '#141118' },
  lab: { label: 'Pracownia', colour: 'var(--gg-lime)', ink: '#141118' },
  gym: { label: 'Sala gimnastyczna', colour: 'var(--gg-orange)', ink: '#141118' },
  canteen: { label: 'Stołówka', colour: '#FF9E3D', ink: '#141118' },
  library: { label: 'Biblioteka', colour: 'var(--gg-cyan)', ink: '#141118' },
  office: { label: 'Sekretariat / gabinet', colour: 'var(--gg-purple)', ink: '#FFFFFF' },
  toilet: { label: 'Toalety', colour: '#8FB8FF', ink: '#141118' },
  stairs: { label: 'Schody', colour: '#C2B2D8', ink: '#141118' },
  lift: { label: 'Winda', colour: '#B18FE0', ink: '#141118' },
  corridor: { label: 'Korytarz', colour: '#9587AE', ink: '#141118' },
  outside: { label: 'Na zewnątrz', colour: '#7FD1A8', ink: '#141118' },
  other: { label: 'Inne', colour: 'var(--gg-pink)', ink: '#FFFFFF' },
}

/**
 * The marker art for a room type.
 *
 * Every type currently falls back to the generic `explorePin`, because the
 * room-type markers specced in ASSET_PROMPTS.md §4.2 have not been generated
 * yet. This map is where they get wired in — one line each, no other change.
 */
export function roomTypeArt(): 'explorePin' {
  return 'explorePin'
}

export interface MapAreaDTO {
  id: number
  building: string
  floor: number
  x: number
  y: number
  radius: number
  name: string
  description: string
  roomType: RoomType
  orderIndex: number
  isPublished: boolean
}
