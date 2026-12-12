import type { ExplorePanoramaDTO } from '@/lib/mapAreas'

/**
 * A route as lines on one floor's plan: the stretches of it that run on that
 * floor, each either already walked or still ahead. Pure, so the big plan and
 * the phone's mini map draw the same thing.
 */
export interface RouteRun {
  key: string
  stops: ExplorePanoramaDTO[]
  /** Still to walk (dashed) rather than walked (solid). */
  ahead: boolean
}

/**
 * `stepIndex` is where in `path` you stand: the leg into a stop after it is
 * ahead. A leg between two floors (the stairs) is never drawn; the line stops
 * at the stairs and picks up again on the other floor.
 */
export function routeRuns(
  path: readonly number[],
  stepIndex: number,
  panoramas: readonly ExplorePanoramaDTO[],
  building: string,
  floor: number,
): RouteRun[] {
  const byId = new Map(panoramas.map((p) => [p.id, p]))
  const runs: RouteRun[] = []
  let cur: RouteRun | null = null
  for (let i = 0; i < path.length; i++) {
    const p = byId.get(path[i])
    if (!p || p.building !== building || p.floor !== floor) {
      cur = null
      continue
    }
    if (!cur) {
      cur = { key: `r${i}`, stops: [p], ahead: i >= stepIndex }
      runs.push(cur)
      continue
    }
    const legAhead = i > stepIndex
    if (legAhead !== cur.ahead) {
      cur = { key: `r${i}`, stops: [cur.stops[cur.stops.length - 1]], ahead: legAhead }
      runs.push(cur)
    }
    cur.stops.push(p)
  }
  return runs.filter((r) => r.stops.length > 1)
}
