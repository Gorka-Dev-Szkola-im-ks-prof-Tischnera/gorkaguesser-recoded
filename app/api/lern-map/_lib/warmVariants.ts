import { prisma } from '@/lib/prisma'
import {
  panoramaSource,
  panoramaVariantFile,
  variantCacheUsage,
  variantQueueLength,
} from '@/app/api/game/panorama/_lib/variants'
import type { PanoramaVariantWidth } from '@/features/game/panoramaVariant'

/**
 * Makes the 640 and 2048 copies of every Eksploruj 360 in the background,
 * so a phone that opens Eksploruj after a deploy (the copies live in the
 * container's temp directory, which a deploy empties) finds them ready, and
 * the image route always has a smaller copy to fall back on when its resize
 * lane is swamped (app/api/lern-map/panorama/[id]/image/route.ts). 4096 is
 * still made on demand: it is the big one, and only phones that open a 360
 * need it.
 *
 * Gentle by design: one copy at a time, only while the lane has nothing
 * waiting, a pause between copies, and it stops once the disk cache is over
 * WARM_SHARE of its cap, so it never pushes out the copies players are
 * actually using. Started by server.ts a little after boot; set
 * PANO_WARM_EXPLORE=off to skip it.
 */

const WARM_WIDTHS: PanoramaVariantWidth[] = [640, 2048]
const WARM_SHARE = 0.6
const PAUSE_MS = 400
const IDLE_WAIT_MS = 2000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function warmExploreVariants(): Promise<{ made: number; skipped: number }> {
  const rows = await prisma.panorama.findMany({
    where: { isActive: true, showInExplore: true, NOT: { AND: [{ x: 0 }, { y: 0 }] } },
    select: { panoramaPath: true },
    orderBy: { id: 'asc' },
  })
  let made = 0
  let skipped = 0
  for (const width of WARM_WIDTHS) {
    for (const row of rows) {
      const source = panoramaSource(row.panoramaPath)
      if (!source) { skipped++; continue }
      const { bytes, cap } = await variantCacheUsage()
      if (bytes > cap * WARM_SHARE) return { made, skipped: skipped + 1 }
      // Players first: wait while anything is queued.
      while (variantQueueLength() > 0) await sleep(IDLE_WAIT_MS)
      const file = await panoramaVariantFile(source, width, { queueLimit: 1 })
      if (file) made++
      else skipped++
      await sleep(PAUSE_MS)
    }
  }
  return { made, skipped }
}
