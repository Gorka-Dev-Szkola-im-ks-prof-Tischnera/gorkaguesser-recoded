/**
 * What a finished puzzle is allowed to show.
 *
 * The run is over, so the two things withheld all the way through it can finally
 * be handed over: the panorama the crop came from, and where in the school it
 * was taken. Both `/api/puzzle` (for a player coming back to a settled day) and
 * `/api/puzzle/guess` (for the guess that ends the run) return this, so a
 * refresh shows exactly what the final guess showed.
 *
 * ── Why the sphere still arrives as a token ────────────────────────────────
 * `signPanoramaToken` rather than `panoramaPath`, for the reason
 * lib/panoramaToken.ts gives at length: a real path names a pin in Eksploruj,
 * and a player who is shown today's file name has been shown the answer to
 * tomorrow's game round on the same panorama. The reveal needs an image, not an
 * identity.
 *
 * ── Why the crop window is stored rather than measured ─────────────────────
 * Aiming the reveal at the piece of wall the player just assembled needs the
 * source image's dimensions. Reading them back would mean decoding a
 * multi-megapixel equirectangular JPEG inside a request, which
 * lib/panoramaImage.ts forbids — so the generator writes `panoWidth`/
 * `panoHeight` down while it has the image open. Days generated before those
 * columns existed report `crop: null` and the reveal simply opens facing
 * wherever the viewer likes.
 */

import { buildingOf, type PlanSpot } from '@/lib/constants'
import { signPanoramaToken } from '@/lib/panoramaToken'

/**
 * One stored guess, as `PuzzleAttempt.guesses` holds it. Guesses from before
 * the gym was on the map were stored without a building; `parseGuesses` reads
 * those as the school.
 */
export interface StoredGuess extends PlanSpot {
  score: number
}

/** Parse `PuzzleAttempt.guesses` (JSON-as-TEXT), tolerating a column that is not what we think. */
export function parseGuesses(json: string): StoredGuess[] {
  try {
    const parsed: unknown = JSON.parse(json || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((g): g is StoredGuess =>
        typeof g === 'object' && g !== null &&
        typeof (g as StoredGuess).x === 'number' &&
        typeof (g as StoredGuess).y === 'number' &&
        typeof (g as StoredGuess).floor === 'number')
      .map((g) => ({ ...g, building: buildingOf(g.building) }))
  } catch {
    return []
  }
}

/**
 * The guess the score was taken from — the one worth drawing on the reveal map.
 *
 * `bestScore` is the max over the attempt, so pinning the LAST guess would put
 * the pin somewhere that did not earn what the card says it earned.
 */
export function bestGuessOf(guesses: StoredGuess[]): StoredGuess | null {
  let best: StoredGuess | null = null
  for (const g of guesses) {
    if (!best || (g.score ?? 0) > (best.score ?? 0)) best = g
  }
  return best
}

/** The same, from the stored column. */
export function bestGuess(json: string): StoredGuess | null {
  return bestGuessOf(parseGuesses(json))
}

/** Where the cut-up square sat on the sphere. Angles in radians, PSV's convention. */
export interface RevealCrop {
  /** Camera direction that centres the crop. */
  yaw: number
  pitch: number
  /** The window in source pixels, for drawing its outline on the sphere. */
  left: number
  top: number
  size: number
  panoWidth: number
  panoHeight: number
}

export interface PuzzleRevealDTO {
  /** Opaque, short-lived URL for the full 360. */
  panoramaUrl: string
  name: string
  building: string
  floor: number
  x: number
  y: number
  crop: RevealCrop | null
}

/** The DailyPuzzle columns a reveal is built from. */
export interface RevealPuzzle {
  panoWidth: number
  panoHeight: number
  cropLeft: number
  cropTop: number
  cropSize: number
  cropLeftB: number | null
  cropTopB: number | null
  cropSizeB: number | null
  panorama: {
    id: number
    name: string
    building: string
    floor: number
    x: number
    y: number
  }
}

/** The DailyPuzzle columns `buildReveal` needs, as a Prisma `select`. */
export const REVEAL_SELECT = {
  panoWidth: true,
  panoHeight: true,
  cropLeft: true,
  cropTop: true,
  cropSize: true,
  cropLeftB: true,
  cropTopB: true,
  cropSizeB: true,
  panorama: {
    select: { id: true, name: true, building: true, floor: true, x: true, y: true },
  },
} as const

/**
 * Texture pixels → camera direction, following photo-sphere-viewer exactly.
 *
 * PSV puts yaw 0 at the CENTRE of an equirectangular image, not at its left
 * edge — `textureCoordsToSphericalCoords` in @photo-sphere-viewer/core reads
 * `relativeX >= π ? relativeX - π : relativeX + π`, which is the half-turn
 * offset reproduced here. Getting this backwards points the reveal at the wall
 * behind the player, which looks like a bug in the photo rather than in the
 * maths.
 */
function cropDirection(
  left: number,
  top: number,
  size: number,
  width: number,
  height: number,
): { yaw: number; pitch: number } {
  const relativeX = ((left + size / 2) / width) * Math.PI * 2
  const relativeY = ((top + size / 2) / height) * Math.PI
  return {
    yaw: relativeX >= Math.PI ? relativeX - Math.PI : relativeX + Math.PI,
    pitch: Math.PI / 2 - relativeY,
  }
}

/**
 * Build the reveal for one settled attempt.
 *
 * `variant` is the attempt's own: a player who spent their "obróć kamerę" solved
 * the second window, and framing the first one would be showing them a view they
 * never saw.
 */
export function buildReveal(puzzle: RevealPuzzle, variant: number): PuzzleRevealDTO {
  const useB = variant === 1 && puzzle.cropSizeB !== null
  const left = useB ? puzzle.cropLeftB! : puzzle.cropLeft
  const top = useB ? puzzle.cropTopB! : puzzle.cropTop
  const size = useB ? puzzle.cropSizeB! : puzzle.cropSize

  const { panoWidth, panoHeight } = puzzle
  const measured = panoWidth > 0 && panoHeight > 0 && size > 0

  return {
    panoramaUrl: `/api/game/panorama/${signPanoramaToken(puzzle.panorama.id)}`,
    name: puzzle.panorama.name,
    building: puzzle.panorama.building,
    floor: puzzle.panorama.floor,
    x: puzzle.panorama.x,
    y: puzzle.panorama.y,
    crop: measured
      ? {
          ...cropDirection(left, top, size, panoWidth, panoHeight),
          left,
          top,
          size,
          panoWidth,
          panoHeight,
        }
      : null,
  }
}
