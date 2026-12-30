import type { MapTool } from '@/features/explore/AreaMap'
import type { Building, Floor } from '@/lib/constants'
import type { AreaShape, MapAreaDTO } from '@/lib/mapAreas'

/** A saved area being changed, or a new one that has no id yet. */
export type Draft = Omit<MapAreaDTO, 'id'> & { id: number | null }

/** The id the map sees for a new one. Never a real one: those are positive. */
export const DRAFT_ID = -1

export const TOOLS: readonly { id: MapTool; name: string; hint: string }[] = [
  { id: 'select', name: 'Wskaż', hint: 'Kliknij znacznik, żeby go edytować. Zaznaczony możesz przeciągnąć.' },
  { id: 'pin', name: 'Pinezka', hint: 'Kliknij miejsce, żeby postawić pinezkę.' },
  { id: 'rect', name: 'Prostokąt', hint: 'Przeciągnij, żeby narysować salę. Kliknięcie wstawia domyślną.' },
  { id: 'circle', name: 'Koło', hint: 'Kliknij środek, żeby postawić koło. Uchwyt zmienia promień.' },
]

export const SHAPES: readonly { id: AreaShape; name: string }[] = [
  { id: 'rect', name: 'Prostokąt' },
  { id: 'circle', name: 'Koło' },
  { id: 'pin', name: 'Pinezka' },
]

export function emptyDraft(building: Building, floor: Floor, x: number, y: number, shape: AreaShape): Draft {
  return {
    id: null,
    building,
    floor,
    x,
    y,
    radius: 60,
    shape,
    width: 160,
    height: 120,
    panoramaId: null,
    name: '',
    description: '',
    // A pin marks a spot; a box or a circle is nearly always a room.
    roomType: shape === 'pin' ? 'other' : 'classroom',
    orderIndex: 0,
    // Seen by everybody the moment it is saved: a marker that then has to be found and switched on is one the author forgets.
    isPublished: true,
  }
}
