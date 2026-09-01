/**
 * Reading a stored puzzle back out.
 *
 * Both `/api/puzzle/start` and `/api/puzzle/reroll` hand the client the same
 * payload, and `/api/puzzle/assemble` has to recover the same home positions to
 * check an arrangement. One place to parse the JSON-as-TEXT columns, so the
 * three cannot drift.
 */

import type { PuzzlePieceMeta } from '@/lib/puzzle'

/** The columns a board payload is built from. */
export interface StoredPuzzle {
  id: number
  date: string
  sheetSize: number
  pieceCount: number
  piecesA: string
  piecesB: string
  atlasAW: number
  atlasAH: number
  atlasBW: number
  atlasBH: number
}

export interface BoardPayload {
  variant: number
  atlasUrl: string
  atlasWidth: number
  atlasHeight: number
  sheetSize: number
  pieces: PuzzlePieceMeta[]
}

/** Parse one variant's piece list, tolerating a column that is not what we think. */
export function parsePieces(json: string): PuzzlePieceMeta[] {
  try {
    const parsed: unknown = JSON.parse(json || '[]')
    if (!Array.isArray(parsed)) return []
    // Shape-checked rather than cast: a half-written generation should fail
    // loudly at the route rather than render as an empty board.
    return parsed.filter((p): p is PuzzlePieceMeta =>
      typeof p === 'object' && p !== null &&
      typeof (p as PuzzlePieceMeta).i === 'number' &&
      typeof (p as PuzzlePieceMeta).ax === 'number' &&
      typeof (p as PuzzlePieceMeta).hx === 'number' &&
      Array.isArray((p as PuzzlePieceMeta).poly))
  } catch {
    return []
  }
}

/** Everything the client needs to lay out one variant of a day's board. */
export function boardPayload(puzzle: StoredPuzzle, variant: number): BoardPayload | null {
  const pieces = parsePieces(variant === 1 ? puzzle.piecesB : puzzle.piecesA)
  if (pieces.length === 0) return null

  return {
    variant,
    atlasUrl: `/api/puzzle/${puzzle.date}/atlas?v=${variant}`,
    atlasWidth: variant === 1 ? puzzle.atlasBW : puzzle.atlasAW,
    atlasHeight: variant === 1 ? puzzle.atlasBH : puzzle.atlasAH,
    sheetSize: puzzle.sheetSize,
    pieces,
  }
}

/** The columns `boardPayload` reads, as a Prisma `select`. */
export const BOARD_SELECT = {
  id: true,
  date: true,
  sheetSize: true,
  pieceCount: true,
  piecesA: true,
  piecesB: true,
  atlasAW: true,
  atlasAH: true,
  atlasBW: true,
  atlasBH: true,
} as const
