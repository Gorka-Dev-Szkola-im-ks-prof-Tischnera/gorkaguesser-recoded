'use client'

import { Cache } from '@photo-sphere-viewer/core'
import { PANORAMA_THUMB_WIDTH, type PanoramaVariantWidth } from '@/features/game/panoramaVariant'

/**
 * Which file of a 360 the walk loads, and keeping the next few warm.
 *
 * ── Sizes ───────────────────────────────────────────────────────────────────
 * `/api/lern-map/panorama/<id>/image?w=` serves the same scaled copies the game
 * has (640, 2048, 4096). A phone gets what `pickPanoramaWidth` picks for it; a
 * computer with a mouse keeps the original file, exactly as in the game.
 *
 * ── Stepping without a wait ─────────────────────────────────────────────────
 * The 640 px copy of every 360 an arrow leads to is fetched while you look
 * around, one at a time and at low priority, and put straight into
 * photo-sphere-viewer's own file cache under the URL it will be asked for. A
 * step to a warm 360 then fades in at once from that copy, and the viewer swaps
 * in the full file a moment later (ExploreViewer). The fetches are ours, not
 * the viewer's: `setPanorama` aborts every load its own loader has in flight,
 * so a warm-up started through it would die at the next step.
 *
 * ── Bounded ─────────────────────────────────────────────────────────────────
 * The cache holds encoded files (Blobs), not decoded pixels, and after every
 * step it is cut back to the 360 on screen and the ones being warmed, so a
 * long walk never accumulates. A 640 copy is about 60 KB; Data Saver warms
 * only the next step of a route.
 */

/** FNV-1a of the file path: a changed photo gets a new URL, so the long cache lifetime is safe. */
function pathHash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

interface ImageOf {
  id: number
  imageUrl: string
}

/** The file to load for a 360 at a width; null keeps the original. */
export function exploreImageUrl(p: ImageOf, width: PanoramaVariantWidth | null): string {
  if (width === null) return p.imageUrl
  return `/api/lern-map/panorama/${p.id}/image?w=${width}&v=${pathHash(p.imageUrl)}`
}

/** The small copy a step fades in from. */
export function previewImageUrl(p: ImageOf): string {
  return exploreImageUrl(p, PANORAMA_THUMB_WIDTH)
}

/** Already in the viewer's file cache: loading it costs no request. */
export function isWarm(url: string): boolean {
  return Boolean(Cache.items[url]?.files[url])
}

/** Cut the viewer's file cache back to these URLs. */
export function trimPanoramaCache(keep: ReadonlySet<string>): void {
  for (const key of Object.keys(Cache.items)) {
    if (!keep.has(key)) delete Cache.items[key]
  }
}

async function fetchIntoCache(url: string, signal: AbortSignal): Promise<void> {
  const res = await fetch(url, { signal, priority: 'low' } as RequestInit)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const blob = await res.blob()
  if (signal.aborted || !blob.type.startsWith('image/')) return
  // Keyed exactly as the viewer's loader keys it (the URL is both the file
  // and the cache key), so its `setPanorama(url)` finds this and skips the
  // request.
  Cache.add(url, url, blob)
}

export interface Warmer {
  /** The files to have ready, most wanted first. Replaces the previous list. */
  want: (urls: readonly string[]) => void
  dispose: () => void
}

/** A failed warm-up (a busy resize lane answers 503) is retried after this. */
const RETRY_MS = 30_000

/** One fetch at a time, so warming never competes with the step itself. */
export function createWarmer(opts: { saveData?: boolean } = {}): Warmer {
  let queue: string[] = []
  let current: { url: string; ctrl: AbortController } | null = null
  let disposed = false
  const failed = new Map<string, number>()

  const pump = () => {
    if (current || disposed) return
    const now = Date.now()
    const next = queue.find((u) => !isWarm(u) && now - (failed.get(u) ?? -Infinity) > RETRY_MS)
    if (!next) return
    queue = queue.filter((u) => u !== next)
    const ctrl = new AbortController()
    current = { url: next, ctrl }
    fetchIntoCache(next, ctrl.signal)
      .catch(() => {
        if (!ctrl.signal.aborted) failed.set(next, Date.now())
      })
      .finally(() => {
        if (current?.ctrl === ctrl) current = null
        pump()
      })
  }

  return {
    want(urls) {
      // A new list after `dispose` starts it again: React runs an effect's
      // cleanup and the effect once more on a remount, with the same warmer.
      disposed = false
      queue = opts.saveData ? urls.slice(0, 1) : [...urls]
      if (current && !queue.includes(current.url)) {
        current.ctrl.abort()
        current = null
      }
      pump()
    },
    dispose() {
      disposed = true
      queue = []
      current?.ctrl.abort()
      current = null
    },
  }
}

/** Data Saver, where the browser says. */
export function saveDataOn(): boolean {
  if (typeof navigator === 'undefined') return false
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
}
