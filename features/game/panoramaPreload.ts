import type { PanoramaVariantWidth } from './panoramaVariant'

/*
 * Getting the next round's sphere onto the device before the round starts.
 *
 * Solo: the next panorama is only handed out by POST /api/game/round, which
 * also starts that round's clock on the server, so it cannot be asked for
 * early. Instead the result screen downloads it sealed
 * (app/api/game/panorama/preload/route.ts), and once /round has handed the
 * round out, the key is fetched, the bytes decrypted, and the image put
 * straight into photo-sphere-viewer's own file cache under the URL the
 * viewer is about to ask for. The viewer then finds it there and skips the
 * network. Every step can fail quietly; the round then loads as it always
 * did.
 *
 * Versus: the server knows the next round's panorama while everyone reads the
 * results, so `round_results` carries an opaque ticket for it. Each client
 * downloads the image sealed with that ticket (the route needs no room state:
 * the ticket says which panorama, encrypted), and `game_started`, which is
 * the moment the shared clock starts, carries the key. Nobody can open the
 * sphere before then.
 *
 * Guest: the next image URL comes with the guess response and the guest game
 * has no clock, so it is fetched plainly and cached the same way.
 *
 * Every claim runs on a short budget (CLAIM_BUDGET_MS) from the moment the
 * round's clock is running: past it, the sealed download is dropped and the
 * viewer fetches the image itself, as it did before preloading existed. A
 * stalled preload must never eat the round's own time.
 *
 * Why the viewer's cache and not a blob: URL: the CSP's connect-src does not
 * allow blob:, and three's FileLoader fetches the panorama.
 */

async function putInViewerCache(url: string, blob: Blob): Promise<void> {
  const { Cache } = await import('@photo-sphere-viewer/core')
  Cache.add(url, url, blob)
}

function timeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms)
    p.then(
      (v) => { clearTimeout(t); resolve(v) },
      () => { clearTimeout(t); resolve(null) },
    )
  })
}

/**
 * How long a claim may wait, in total, once the round's clock is running:
 * for the rest of the sealed download, the key and the decrypt together.
 * Solo's server grace is 8 s; this keeps a stalled preload to a fraction of it.
 */
export const CLAIM_BUDGET_MS = 1500

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/**
 * Decrypt a sealed download (app/api/game/panorama/_lib/seal.ts: iv ||
 * AES-GCM ciphertext || tag, plaintext = image, padding, 8-byte length) and
 * park the image in the viewer's cache. True when the viewer will find it.
 */
async function unsealIntoCache(sealed: ArrayBuffer, keyB64: string, viewerUrl: string): Promise<boolean> {
  if (sealed.byteLength < 12 + 16 + 8) return false
  const key = await crypto.subtle.importKey('raw', fromBase64Url(keyB64), 'AES-GCM', false, ['decrypt'])
  const iv = new Uint8Array(sealed, 0, 12)
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, new Uint8Array(sealed, 12)))
  const length = Number(new DataView(plain.buffer, plain.byteOffset, plain.byteLength).getBigUint64(plain.byteLength - 8, true))
  if (!(length > 0 && length <= plain.byteLength - 8)) return false
  await putInViewerCache(viewerUrl, new Blob([plain.subarray(0, length)], { type: 'image/jpeg' }))
  return true
}

function sealedDownload(body: unknown, round: number, controller: AbortController): Promise<ArrayBuffer | null> {
  return fetch('/api/game/panorama/preload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: controller.signal,
    priority: 'low',
  } as RequestInit & { priority?: 'low' | 'high' | 'auto' })
    .then((res) => (res.ok && res.headers.get('X-GG-Round') === String(round) ? res.arrayBuffer() : null))
    .catch(() => null)
}

// ── Solo: sealed ─────────────────────────────────────────────────────────────

interface Pending {
  sessionId: number
  round: number
  controller: AbortController
  bytes: Promise<ArrayBuffer | null>
}

let pending: Pending | null = null

/**
 * Start downloading round `round`'s image, sealed. Call right after the
 * previous round's guess has been scored. A no-op if it is already running.
 */
export function preloadSoloRound(sessionId: number, round: number, width: PanoramaVariantWidth | null): void {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return
  if (pending && pending.sessionId === sessionId && pending.round === round) return
  cancelSoloPreload()
  const controller = new AbortController()
  const bytes = sealedDownload({ sessionId, w: width }, round, controller)
  pending = { sessionId, round, controller, bytes }
}

export function cancelSoloPreload(): void {
  pending?.controller.abort()
  pending = null
}

/**
 * After /api/game/round has handed round `round` out: wait for the sealed
 * download, fetch its key, decrypt, and put the image in the viewer's cache
 * under `viewerUrl`. All of it within `budgetMs` (the round's clock is
 * already running); past that the download is aborted and the viewer loads
 * the image normally. True when the viewer will find it in the cache.
 */
export async function claimSoloRound(sessionId: number, round: number, viewerUrl: string, budgetMs = CLAIM_BUDGET_MS): Promise<boolean> {
  const p = pending
  if (!p || p.sessionId !== sessionId || p.round !== round) return false
  pending = null
  const deadline = Date.now() + budgetMs
  const left = () => Math.max(0, deadline - Date.now())
  const keyController = new AbortController()
  try {
    const sealed = await timeout(p.bytes, left())
    if (!sealed) return false
    const res = await timeout(
      fetch(`/api/game/panorama/preload?sessionId=${sessionId}`, { cache: 'no-store', signal: keyController.signal }),
      left(),
    )
    if (!res?.ok) return false
    const body = await timeout(res.json() as Promise<{ k?: string; round?: number }>, left())
    if (!body?.k || body.round !== round) return false
    return await unsealIntoCache(sealed, body.k, viewerUrl)
  } catch {
    return false
  } finally {
    // Whatever is still in flight past the budget only competes with the
    // viewer's own download now.
    p.controller.abort()
    keyController.abort()
  }
}

// ── Versus: sealed, key on game_started ──────────────────────────────────────

interface VersusPending {
  ticket: string
  round: number
  controller: AbortController
  bytes: Promise<ArrayBuffer | null>
}

let versusPending: VersusPending | null = null

/**
 * Start downloading the next versus round's image, sealed. Call on
 * `round_results` with the ticket it carries. A no-op if already running.
 */
export function preloadVersusRound(ticket: string, round: number, width: PanoramaVariantWidth | null): void {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return
  if (versusPending && versusPending.ticket === ticket) return
  cancelVersusPreload()
  const controller = new AbortController()
  const bytes = sealedDownload({ ticket, w: width }, round, controller)
  versusPending = { ticket, round, controller, bytes }
}

export function cancelVersusPreload(): void {
  versusPending?.controller.abort()
  versusPending = null
}

/** True when a sealed download for `round` is waiting to be claimed. */
export function hasVersusPreload(round: number): boolean {
  return versusPending?.round === round
}

/**
 * On `game_started` for `round`, with the key it carries: finish (within
 * `budgetMs`) and unseal the download into the viewer's cache under
 * `viewerUrl`. False, quickly, when there is nothing to claim.
 */
export async function claimVersusRound(round: number, keyB64: string, viewerUrl: string, budgetMs = CLAIM_BUDGET_MS): Promise<boolean> {
  const p = versusPending
  if (!p || p.round !== round) return false
  versusPending = null
  try {
    const sealed = await timeout(p.bytes, budgetMs)
    if (!sealed) return false
    return await unsealIntoCache(sealed, keyB64, viewerUrl)
  } catch {
    return false
  } finally {
    p.controller.abort()
  }
}

// ── Guest: plain ─────────────────────────────────────────────────────────────

const warmed = new Set<string>()

/** Download a guest round's image now and park it in the viewer's cache. */
export function preloadPlainPanorama(viewerUrl: string): void {
  if (typeof window === 'undefined' || warmed.has(viewerUrl)) return
  warmed.add(viewerUrl)
  fetch(viewerUrl, { priority: 'low' } as RequestInit & { priority?: 'low' })
    .then((res) => (res.ok ? res.blob() : null))
    .then((blob) => (blob ? putInViewerCache(viewerUrl, blob) : undefined))
    .catch(() => { warmed.delete(viewerUrl) })
}
