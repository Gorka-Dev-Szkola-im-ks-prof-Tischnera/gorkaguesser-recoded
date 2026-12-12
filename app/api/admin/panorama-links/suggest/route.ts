import { NextResponse } from 'next/server'
import { z } from 'zod'
import { VECTOR_PLAN_BUILDING } from '@/lib/floorPlanMeta'
import { suggestLinks } from '@/lib/panoramaLinks'
import { guard, invalid } from '../guard'

export const dynamic = 'force-dynamic'

/**
 * The suggestion generator's dry run: nearest neighbours in clear line plus
 * stairs between floors (lib/panoramaLinks.ts computeSuggestions). Writes
 * nothing; the tool shows the result as ghost lines and accepted ones go
 * through POST ./apply.
 *
 *   GET ?building=WF-1&scope=explore|all&floor=2
 *       scope 'explore' (default) looks only at panoramas Eksploruj shows,
 *       'all' at every placed one. `floor` narrows the run to one floor (stairs
 *       then need both floors, so leave it out to get them).
 */

const query = z.object({
  building: z.string().min(1).max(16).default(VECTOR_PLAN_BUILDING),
  scope: z.enum(['explore', 'all']).default('explore'),
  floor: z.coerce.number().int().min(1).max(5).optional(),
})

export async function GET(request: Request) {
  const g = await guard(request, false)
  if ('response' in g) return g.response

  const url = new URL(request.url)
  const parsed = query.safeParse({
    building: url.searchParams.get('building') || undefined,
    scope: url.searchParams.get('scope') || undefined,
    floor: url.searchParams.get('floor') || undefined,
  })
  if (!parsed.success) return invalid(parsed.error.issues)

  const report = await suggestLinks({
    building: parsed.data.building,
    scope: parsed.data.scope,
    floors: parsed.data.floor ? [parsed.data.floor] : undefined,
  })
  return NextResponse.json(report)
}
