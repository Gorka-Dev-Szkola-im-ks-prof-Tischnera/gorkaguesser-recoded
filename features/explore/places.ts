/**
 * What can be looked up and walked to: the rooms an admin described on the plan, the rooms and toilets the drawing knows by itself, and every
 * spot somebody took a 360 from. Pure and client safe: everything is in memory once /api/lern-map has answered, so typing costs no request.
 */
import { LEGEND_LABELS, floorPlanMeta } from '@/lib/floorPlanMeta'
import type { FloorRoomMeta, RoomKind } from '@/lib/floorPlanTypes'
import { ROOM_TYPE_META, areaContains, placeAt, type ExplorePanoramaDTO, type MapAreaDTO, type RoomType } from '@/lib/mapAreas'
import type { Building, Floor } from '@/lib/constants'

/** A spot a route can end at. */
export interface PlaceTarget {
  name: string
  building: string
  floor: number
  x: number
  y: number
  /** The 360 that shows it, when that is known for sure (a room's linked 360, or the 360 itself). */
  panoramaId: number | null
  /** The room's footprint, so a 360 standing inside it counts as arriving. */
  area: MapAreaDTO | null
}

export interface Place {
  key: string
  name: string
  /** What it is: its mark and the tape on its card. Null for a spot with a 360. */
  type: RoomType | null
  description: string
  /** One spot, or for "Najbliższa toaleta" every one of them: the route takes the cheapest. */
  targets: readonly PlaceTarget[]
}

interface School {
  areas: readonly MapAreaDTO[]
  panoramas: readonly ExplorePanoramaDTO[]
}

/** The pattern of its square (`.xk`) and the colour of its tape. */
const LOOKS: Record<RoomType, [mark: string, tape: string]> = {
  classroom: ['k-klasa', '#c9a6ff'],
  lab: ['k-klasa', '#c9a6ff'],
  gym: ['k-wf', '#ffd02e'],
  canteen: ['k-stolowka', '#ffb98a'],
  library: ['k-biblioteka', '#8fe6f5'],
  office: ['k-biuro', '#ffd02e'],
  toilet: ['k-wc', '#ff9ccb'],
  stairs: ['k-schody', '#f3e6cf'],
  lift: ['k-winda', '#d9cdea'],
  corridor: ['k-korytarz', '#f3e6cf'],
  outside: ['k-wyjscie', '#b6ec5a'],
  other: ['', '#e7dcf7'],
}

export function placeLook({ type }: Pick<Place, 'type'>): { mark: string; tape: string; kind: string } {
  if (!type) return { mark: 'k-widok', tape: '#8fe6f5', kind: 'Widok 360' }
  const [mark, tape] = LOOKS[type]
  return { mark, tape, kind: ROOM_TYPE_META[type].label }
}

/** A room an admin described. */
export const areaPlace = (a: MapAreaDTO): Place => ({
  key: `area-${a.id}`,
  name: a.name,
  type: ROOM_TYPE_META[a.roomType] ? a.roomType : 'other',
  description: a.description,
  targets: [{ name: a.name, building: a.building, floor: a.floor, x: a.x, y: a.y, panoramaId: a.panoramaId, area: a }],
})

/** Does a 360 stand right in it, and not only next to it? */
export const standsIn = ({ targets }: Place, p: ExplorePanoramaDTO | null): boolean =>
  p !== null && targets.some((t) => t.building === p.building && t.floor === p.floor && (t.area ? areaContains(t.area, p.x, p.y) : t.panoramaId === p.id))

const ofPanorama = (p: ExplorePanoramaDTO, room: string | null = null): Place => ({
  key: `pano-${p.id}`,
  name: room ? `${room} (${p.name})` : p.name,
  type: null,
  description: p.description,
  targets: [{ name: room ?? p.name, building: p.building, floor: p.floor, x: p.x, y: p.y, panoramaId: p.id, area: null }],
})

/** Rooms of the drawing that are worth a row: those with a name of their own, and toilets, which need none. */
const ROOM_TYPES_OF: Partial<Record<RoomKind, RoomType>> = { klasa: 'classroom', wc: 'toilet', klatka: 'stairs', korytarz: 'corridor' }

const ofRoom = (building: string, floor: number, r: FloorRoomMeta): Place => {
  const name = r.named || r.kind !== 'wc' ? r.name : 'Toaleta'
  return {
    key: `room-${building}-${r.id}`,
    name,
    type: ROOM_TYPES_OF[r.kind] ?? 'other',
    description: '',
    targets: [{ name, building, floor, x: r.anchor[0], y: r.anchor[1], panoramaId: null, area: null }],
  }
}

export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pl', { numeric: true })

/** Everything on one floor, rooms first and then the spots that stand in none of them. A room of the drawing that somebody described is not there twice. */
export function placesOn(building: Building, floor: Floor, { areas, panoramas }: School): Place[] {
  const here = areas.filter((a) => a.building === building && a.floor === floor)
  const drawn = (floorPlanMeta(building, floor)?.rooms ?? [])
    .filter((r) => (r.named || r.kind === 'wc') && !here.some((a) => areaContains(a, r.anchor[0], r.anchor[1])))
    .map((r) => ofRoom(building, floor, r))
  const spots = panoramas.filter((p) => p.building === building && p.floor === floor && !placeAt(p, here))
  return [...[...here.map(areaPlace), ...drawn].sort(byName), ...spots.map((p) => ofPanorama(p)).sort(byName)]
}

/* ---------------------------------------------------------------- search */

/** Lowercased, without Polish diacritics, single-spaced: "Stołówka" finds "STOLOWKA". */
export function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * "Where is the nearest…". Each gathers the described rooms of some types and the drawn rooms of some kinds, and a route to it goes to
 * whichever is cheapest to reach from where you stand.
 */
const NEAREST: ReadonlyArray<{ name: string; words: string; types: RoomType[]; kinds: RoomKind[] }> = [
  { name: 'Najbliższa toaleta', words: 'toaleta toalety wc łazienka ubikacja kibel', types: ['toilet'], kinds: ['wc'] },
  { name: 'Najbliższe schody', words: 'schody klatka schodowa piętro', types: ['stairs'], kinds: ['klatka'] },
  { name: 'Najbliższa winda', words: 'winda', types: ['lift'], kinds: [] },
  { name: 'Biblioteka', words: 'biblioteka książki', types: ['library'], kinds: [] },
  { name: 'Stołówka', words: 'stołówka obiad jedzenie', types: ['canteen'], kinds: [] },
  { name: 'Sala gimnastyczna', words: 'sala gimnastyczna wf wuef sport', types: ['gym'], kinds: [] },
  { name: 'Sekretariat', words: 'sekretariat gabinet dyrektor pedagog', types: ['office'], kinds: [] },
  { name: 'Wyjście', words: 'wyjście wejście na zewnątrz dziedziniec', types: ['outside'], kinds: [] },
]

/**
 * Places matching a query, best first, at most `limit`. Every word of the query must appear, in any order, in the name, the description or
 * the kind. `roomOf` says which room a 360 stands in.
 */
export function searchPlaces(query: string, { areas, panoramas }: School, roomOf: (p: ExplorePanoramaDTO) => string | null, limit = 14): Place[] {
  const q = normText(query)
  if (!q) return []
  const words = q.split(' ')
  const found: { place: Place; score: number }[] = []
  const offer = (place: Place, name: string, rest: string, handicap: number) => {
    const n = normText(name)
    const hay = `${n} ${normText(rest)}`
    const score = n.startsWith(q) ? 0 : n.includes(q) ? 1 : words.every((w) => n.includes(w)) ? 2 : words.every((w) => hay.includes(w)) ? 3 : null
    if (score !== null) found.push({ place, score: score + handicap })
  }

  for (const a of areas) offer(areaPlace(a), a.name, `${a.description} ${ROOM_TYPE_META[a.roomType]?.label ?? ''}`, 0)
  for (const p of panoramas) {
    const room = roomOf(p)
    // named after its room: the room itself is there already
    if (room === null || normText(room) !== normText(p.name)) offer(ofPanorama(p, room), room ?? p.name, `${p.name} ${p.description}`, 0.5)
  }

  // the drawing, only on floors somebody can stand on
  const drawn: { place: Place; room: FloorRoomMeta }[] = []
  for (const key of new Set(panoramas.map((p) => `${p.building} ${p.floor}`))) {
    const [building, floor] = key.split(' ')
    for (const room of floorPlanMeta(building as Building, Number(floor))?.rooms ?? []) drawn.push({ place: ofRoom(building, Number(floor), room), room })
  }
  for (const { place, room } of drawn) if (room.named) offer(place, room.name, LEGEND_LABELS[room.kind], 0.25)

  for (const { name, words: more, types, kinds } of NEAREST) {
    const targets = [
      ...areas.filter((a) => types.includes(a.roomType)).map(areaPlace),
      ...drawn.filter((d) => kinds.includes(d.room.kind)).map((d) => d.place),
    ].flatMap((p) => p.targets)
    // a kind beats a single room only when it is what was typed
    if (targets.length) offer({ key: `near-${types[0]}`, name, type: types[0], description: '', targets }, name, more, -0.5)
  }

  return found
    .sort((a, b) => a.score - b.score || byName(a.place, b.place))
    .slice(0, limit)
    .map((f) => f.place)
}
