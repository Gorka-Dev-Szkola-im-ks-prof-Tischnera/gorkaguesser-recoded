/**
 * What `/api/lern-map` sends for the walk, shared by the route and the page.
 *
 * Client safe: plain shapes, no Prisma and no plan geometry. The server builds
 * them from `PanoramaLink` rows (lib/panoramaLinks.ts) and, for a 360 with no
 * usable link, from the wall-aware automatic neighbours.
 */
import type { LinkKind } from '@/lib/panoramaLinkTypes'
import type { ExplorePanoramaDTO, MapAreaDTO } from '@/lib/mapAreas'

/**
 * One stored link between two visible 360s, as the walk needs it. Both ends
 * are active, shown in Eksploruj and placed on the plan; rows touching a
 * hidden panorama are left out by the server.
 */
export interface WalkLinkRow {
  id: number
  fromId: number
  toId: number
  kind: LinkKind
  label: string
  labelBack: string
  yaw: number | null
  pitch: number | null
  yawBack: number | null
  pitchBack: number | null
  bidirectional: boolean
}

/**
 * An automatic arrow, for a 360 that has no stored link to a visible 360:
 * the nearest neighbours per direction whose straight line crosses no wall
 * (lib/panoramaLinks.ts autoNeighboursAmong), plus a stairs pair when the
 * generator finds one at a stairwell. The bearing and the distance are
 * recomputed on the client from the two points.
 */
export interface AutoArrowRow {
  toId: number
  kind: LinkKind
  /** Polish text under the arrow: the room there, or the panorama's name. */
  label: string
  /**
   * The way back into a 360 that has no stored link yet, at a 360 that has
   * some. The only automatic arrow drawn next to stored ones: without it a
   * step onto the unlinked part of the walk would have no step back.
   */
  back?: boolean
  /**
   * A generated stairs arrow between two floors that no stored stairs link
   * joins, at a 360 that has stored links. Also drawn next to stored ones:
   * without it the floors would fall apart and routes between them fail.
   */
  bridge?: boolean
}

export interface LernMapResponse {
  areas: MapAreaDTO[]
  panoramas: ExplorePanoramaDTO[]
  tourLength: number
  links: WalkLinkRow[]
  /** Keyed by the panorama the arrows are drawn in (as a string, it is JSON). */
  auto: Record<string, AutoArrowRow[]>
}
