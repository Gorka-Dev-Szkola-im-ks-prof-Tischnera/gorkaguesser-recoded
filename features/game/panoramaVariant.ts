/**
 * Smaller copies of a round's panorama, for screens that cannot use the full
 * 11904x5952 sphere.
 *
 * `GET /api/game/panorama/<token>?w=<width>` serves the same image scaled to
 * one of the widths below (app/api/game/panorama/[token]/route.ts). Without
 * `w` it streams the original, byte for byte, as before. Pure and shared: the
 * route validates against the same list the client picks from.
 *
 *   640   the solo summary strip's thumbnails
 *   2048  a phone on Data Saver, or an old, low-density phone
 *   4096  phones and tablets: a phone's GPU texture limit is usually 4096
 *         or 8192, and three.js would scale an 11904 px sphere down on the
 *         device anyway, after downloading all of it
 *
 * A computer with a mouse keeps the original unless its screen is
 * phone-sized: at 70 to 90 degrees of field of view a 1366 or 1440 px wide
 * laptop shows about a quarter of the sphere's width, so 4096 would be
 * upscaled about 1.4x there and read softer than before. Those are exactly
 * the school laptops.
 */

export const PANORAMA_VARIANT_WIDTHS = [640, 2048, 4096] as const
export type PanoramaVariantWidth = (typeof PANORAMA_VARIANT_WIDTHS)[number]

/** The thumbnail size, for lists of rounds. */
export const PANORAMA_THUMB_WIDTH: PanoramaVariantWidth = 640

export function isPanoramaVariantWidth(n: number): n is PanoramaVariantWidth {
  return (PANORAMA_VARIANT_WIDTHS as readonly number[]).includes(n)
}

const ROUND_IMAGE_PREFIX = '/api/game/panorama/'

/** Only the opaque round images have variants; anything else is left as is. */
export function panoramaVariantUrl(url: string, width: PanoramaVariantWidth | null): string {
  if (width === null || !url.startsWith(ROUND_IMAGE_PREFIX) || url.includes('?')) return url
  return `${url}?w=${width}`
}

interface ScreenLike {
  width: number
  height: number
  dpr: number
  coarse: boolean
  saveData: boolean
}

/**
 * The width to ask for on this device, or null for the original.
 *
 * Kept deliberately coarse: three buckets, so the server's disk cache stays
 * small and every phone shares the same file.
 */
export function pickPanoramaWidth({ width, height, dpr, coarse, saveData }: ScreenLike): PanoramaVariantWidth | null {
  if (saveData) return 2048
  const short = Math.min(width, height)
  // A phone. The sphere is seen at ~70 to 90 degrees of field of view, so
  // the screen shows roughly a quarter of the image's width at once; 4096
  // gives a 2x or 3x phone about one image pixel per device pixel, and 2048
  // would already look soft on a 390 px wide 2x screen. Only an old or
  // low-density phone (under ~720 device px across) gets 2048.
  if (short < 600) return short * dpr >= 720 ? 4096 : 2048
  // A tablet: a phone's GPU and data plan on a bigger touch screen.
  if (coarse) return 4096
  // A computer with a mouse keeps the original, however small its screen
  // (see the header).
  return null
}

/** `pickPanoramaWidth` for the current browser. Null on the server. */
export function preferredPanoramaWidth(): PanoramaVariantWidth | null {
  if (typeof window === 'undefined') return null
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  return pickPanoramaWidth({
    width: window.screen?.width || window.innerWidth,
    height: window.screen?.height || window.innerHeight,
    dpr: window.devicePixelRatio || 1,
    coarse: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    saveData: nav.connection?.saveData === true,
  })
}

/** The URL the round's viewer should load on this device. */
export function viewerPanoramaUrl(url: string): string {
  return panoramaVariantUrl(url, preferredPanoramaWidth())
}

/** A small copy for a thumbnail. */
export function panoramaThumbUrl(url: string): string {
  return panoramaVariantUrl(url, PANORAMA_THUMB_WIDTH)
}
