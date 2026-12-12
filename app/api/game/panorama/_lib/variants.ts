import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { isPanoramaVariantWidth, type PanoramaVariantWidth } from '@/features/game/panoramaVariant'

/*
 * Scaled copies of round panoramas, made once and kept on disk.
 *
 * lib/panoramaImage.ts says no pixels may be decoded on a request path, and
 * for the reason it gives (one libvips worker, `sharp.cache(false)`, a box
 * that also runs socket.io) this file keeps the cost bounded instead:
 *
 *   - JPEG shrink-on-load: libjpeg decodes an 11904 px sphere straight to
 *     1/2, 1/4 or 1/8 size, so a 4096 copy decodes about 5952x2976 pixels
 *     (~53 MB) rather than the full 212 MB.
 *   - One resize at a time, in process order, and at most QUEUE_LIMIT
 *     waiting (a caller may pass its own limit: Eksploruj keeps its warm-ups
 *     to a short queue and lets the copies a phone is waiting for queue
 *     longer). Past that the caller gets null and decides what to serve.
 *   - Two requests for the same copy share one job.
 *   - The result is written to disk, so each copy is made once per box.
 *     The directory is capped at PANO_VARIANT_CACHE_MB (default 256 MB);
 *     the least recently served files go first.
 */

// Outside the project, so the `turbopackIgnore` comments below keep Turbopack
// from tracing the whole repo into the server output for these fs calls.
const CACHE_DIR = process.env.PANO_VARIANT_DIR || path.join(os.tmpdir(), 'gg-pano-variants')
const CACHE_CAP_BYTES = Math.max(16, Number(process.env.PANO_VARIANT_CACHE_MB) || 256) * 1024 * 1024
const QUEUE_LIMIT = 3

/** `?w=`: null for the original, a width, or 'invalid'. */
export function parseVariantWidth(raw: string | null): PanoramaVariantWidth | null | 'invalid' {
  if (raw === null || raw === '' || raw === 'original') return null
  if (!/^\d{1,5}$/.test(raw)) return 'invalid'
  const n = Number(raw)
  return isPanoramaVariantWidth(n) ? n : 'invalid'
}

/** Where a panorama's original bytes live. */
export type PanoramaSource = { kind: 'file'; file: string } | { kind: 'url'; url: string }

/**
 * `panoramaPath` is heterogeneous: seeded rows hold a site-relative path under
 * public/, admin uploads an absolute R2 URL. Null for a path that would step
 * outside public/ (the column is admin-written).
 */
export function panoramaSource(panoramaPath: string): PanoramaSource | null {
  if (/^https?:\/\//i.test(panoramaPath)) return { kind: 'url', url: panoramaPath }
  const publicRoot = path.join(process.cwd(), 'public') + path.sep
  const file = path.join(process.cwd(), 'public', panoramaPath.replace(/^\/+/, ''))
  return file.startsWith(publicRoot) ? { kind: 'file', file } : null
}

// ── Disk cache index ─────────────────────────────────────────────────────────

interface Entry {
  size: number
  used: number
}

/*
 * The index and the lane live on `globalThis`: Next loads this file once per
 * route bundle (the game image, Eksploruj's image) and server.ts loads it
 * again for the background warm-up, and one lane per copy would let all of
 * them decode a sphere at the same time on the box's one libvips worker.
 */
interface VariantState {
  index: Map<string, Entry> | null
  indexLoad: Promise<Map<string, Entry>> | null
  totalBytes: number
  lane: Promise<unknown>
  waiting: number
  inflight: Map<string, Promise<string | null>>
}

const g = globalThis as unknown as { __ggPanoVariants?: VariantState }
const st: VariantState = (g.__ggPanoVariants ??= {
  index: null,
  indexLoad: null,
  totalBytes: 0,
  lane: Promise.resolve(),
  waiting: 0,
  inflight: new Map(),
})

async function loadIndex(): Promise<Map<string, Entry>> {
  if (st.index) return st.index
  st.indexLoad ??= (async () => {
    await mkdir(CACHE_DIR, { recursive: true })
    const map = new Map<string, Entry>()
    let total = 0
    for (const name of await readdir(/*turbopackIgnore: true*/ CACHE_DIR).catch(() => [] as string[])) {
      const full = path.join(CACHE_DIR, name)
      if (!name.endsWith('.jpg')) {
        // A leftover temp file from a crash mid-write.
        await unlink(full).catch(() => {})
        continue
      }
      const s = await stat(full).catch(() => null)
      if (!s) continue
      map.set(name, { size: s.size, used: s.atimeMs || s.mtimeMs })
      total += s.size
    }
    st.index = map
    st.totalBytes = total
    return map
  })()
  return st.indexLoad
}

async function evict(map: Map<string, Entry>): Promise<void> {
  if (st.totalBytes <= CACHE_CAP_BYTES) return
  const oldest = [...map.entries()].sort((a, b) => a[1].used - b[1].used)
  for (const [name, entry] of oldest) {
    if (st.totalBytes <= CACHE_CAP_BYTES) break
    map.delete(name)
    st.totalBytes -= entry.size
    await unlink(path.join(CACHE_DIR, name)).catch(() => {})
  }
}

async function cacheKey(source: PanoramaSource, width: PanoramaVariantWidth): Promise<string | null> {
  const h = createHash('sha1')
  if (source.kind === 'file') {
    const s = await stat(source.file).catch(() => null)
    if (!s) return null
    // The mtime is in the key, so a re-exported file gets new copies.
    h.update(`file|${source.file}|${s.mtimeMs}|${s.size}|${width}`)
  } else {
    // R2 uploads are immutable: a new upload gets a new URL.
    h.update(`url|${source.url}|${width}`)
  }
  return `${h.digest('hex')}-${width}.jpg`
}

// ── The single resize lane ───────────────────────────────────────────────────


async function readSource(source: PanoramaSource): Promise<Buffer | string> {
  if (source.kind === 'file') return source.file
  const res = await fetch(source.url)
  if (!res.ok) throw new Error(`upstream ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

async function render(source: PanoramaSource, width: PanoramaVariantWidth, name: string): Promise<string> {
  const input = await readSource(source)
  const out = await sharp(input, { failOn: 'none' })
    .resize({ width, withoutEnlargement: true, fastShrinkOnLoad: true })
    .jpeg({ quality: width <= 640 ? 70 : 80, progressive: true })
    .toBuffer()
  const map = await loadIndex()
  const final = path.join(CACHE_DIR, name)
  const tmp = `${final}.${process.pid}.${Date.now()}.tmp`
  await writeFile(tmp, out)
  await rename(tmp, final)
  const previous = map.get(name)
  if (previous) st.totalBytes -= previous.size
  map.set(name, { size: out.length, used: Date.now() })
  st.totalBytes += out.length
  await evict(map)
  return final
}

/**
 * The scaled copy if it is already on disk, without making it. Null when it
 * is not (or the source is missing).
 */
export async function cachedVariantFile(source: PanoramaSource, width: PanoramaVariantWidth): Promise<string | null> {
  const name = await cacheKey(source, width)
  if (!name) return null
  const map = await loadIndex().catch(() => null)
  if (!map) return null
  const full = path.join(/*turbopackIgnore: true*/ CACHE_DIR, name)
  const s = await stat(/*turbopackIgnore: true*/ full).catch(() => null)
  if (!s?.isFile() || s.size === 0) {
    const stale = map.get(name)
    if (stale) { map.delete(name); st.totalBytes -= stale.size }
    return null
  }
  const hit = map.get(name)
  if (hit) hit.used = Date.now()
  else { map.set(name, { size: s.size, used: Date.now() }); st.totalBytes += s.size }
  return full
}

/** Copies waiting for (or in) the resize lane right now. */
export function variantQueueLength(): number {
  return st.waiting
}

/** Bytes in the disk cache as the shared index knows them, and the cap. */
export async function variantCacheUsage(): Promise<{ bytes: number; cap: number }> {
  await loadIndex().catch(() => null)
  return { bytes: st.totalBytes, cap: CACHE_CAP_BYTES }
}

/**
 * The file path of the scaled copy, making it if need be. Null when it cannot
 * be had right now (more than `queueLimit` waiting, source missing, sharp
 * failed): the caller serves the original, or a smaller copy, or a 503.
 */
export async function panoramaVariantFile(
  source: PanoramaSource,
  width: PanoramaVariantWidth,
  opts: { queueLimit?: number } = {},
): Promise<string | null> {
  const queueLimit = opts.queueLimit ?? QUEUE_LIMIT
  const name = await cacheKey(source, width)
  if (!name) return null
  const map = await loadIndex().catch(() => null)
  if (!map) return null

  const hit = map.get(name)
  if (hit) {
    const full = path.join(/*turbopackIgnore: true*/ CACHE_DIR, name)
    // Someone may have cleaned /tmp under us.
    if (await stat(/*turbopackIgnore: true*/ full).then(() => true, () => false)) {
      hit.used = Date.now()
      return full
    }
    map.delete(name)
    st.totalBytes -= hit.size
  }

  const shared = st.inflight.get(name)
  if (shared) return shared

  // Not in the index, but maybe on disk: written by an earlier process (or
  // a module copy from before the state moved to globalThis) since the index
  // was read. Files only appear by rename, so one that exists
  // is whole. One stat beats a second resize.
  {
    const full = path.join(/*turbopackIgnore: true*/ CACHE_DIR, name)
    const s = await stat(/*turbopackIgnore: true*/ full).catch(() => null)
    if (s?.isFile() && s.size > 0) {
      if (!map.has(name)) st.totalBytes += s.size
      map.set(name, { size: s.size, used: Date.now() })
      return full
    }
  }

  if (st.waiting >= queueLimit) return null

  st.waiting++
  const job = st.lane
    .then(() => render(source, width, name))
    .catch((err) => {
      console.warn('[panorama variant] resize failed', width, err instanceof Error ? err.message : err)
      return null
    })
    .finally(() => {
      st.waiting--
      st.inflight.delete(name)
    })
  st.lane = job
  st.inflight.set(name, job)
  return job
}

/** The original or scaled bytes, whole. For the sealed preload, which must know its length. */
export async function panoramaBytes(source: PanoramaSource, width: PanoramaVariantWidth | null): Promise<Buffer | null> {
  if (width !== null) {
    const file = await panoramaVariantFile(source, width)
    if (file) return readFile(/*turbopackIgnore: true*/ file).catch(() => null)
  }
  if (source.kind === 'file') return readFile(source.file).catch(() => null)
  const res = await fetch(source.url).catch(() => null)
  if (!res?.ok) return null
  return Buffer.from(await res.arrayBuffer())
}
