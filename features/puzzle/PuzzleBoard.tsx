'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

/**
 * The jigsaw board.
 *
 * ── Why swap-in-place, not free drag ────────────────────────────────────────
 * Free-dragging tiles around a canvas is the obvious reading of "puzzle", and it
 * is the wrong one here. It needs drop-target hit-testing, collision rules, an
 * answer for two tiles overlapping, and it is close to unusable with a thumb on
 * a 360 px screen. Swapping two cells of a fixed grid has none of that, is one
 * gesture on every input device, and is what every daily-puzzle app that works
 * on a phone actually does.
 *
 * Three input paths, all driving the same `swap()`:
 *   pointer   press a tile, drag onto another, release      (mouse + touch)
 *   tap       tap to select, tap another to swap            (touch fallback)
 *   keyboard  arrows to move focus, Enter/Space to pick up  (accessibility)
 *
 * ── Coordinates ─────────────────────────────────────────────────────────────
 * There are two numbering schemes and mixing them up is the bug to avoid:
 *   SOURCE tile   where a piece belongs in the real photo. Board is solved when
 *                 slot i holds source tile i.
 *   SHEET position where that piece is drawn from in the scrambled JPEG the
 *                 server generated.
 * `permutation[p]` is the source tile at sheet position p, so `inverse` below
 * turns a source tile back into the sheet position to sample.
 */

export interface PuzzleBoardProps {
  spriteUrl: string
  cols: number
  rows: number
  /** `permutation[p]` = source tile baked into sheet position p. */
  permutation: number[]
  /** `slots[i]` = source tile currently shown at board position i. */
  slots: number[]
  onChange: (slots: number[], moves: number) => void
  disabled?: boolean
}

export default function PuzzleBoard({
  spriteUrl,
  cols,
  rows,
  permutation,
  slots,
  onChange,
  disabled = false,
}: PuzzleBoardProps) {
  const [selected, setSelected] = useState<number | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const movesRef = useRef(0)
  const gridRef = useRef<HTMLDivElement | null>(null)

  /** Source tile → sheet position. */
  const inverse = useMemo(() => {
    const inv = new Array<number>(permutation.length)
    permutation.forEach((sourceTile, sheetPos) => {
      inv[sourceTile] = sheetPos
    })
    return inv
  }, [permutation])

  const swap = useCallback(
    (a: number, b: number) => {
      if (disabled || a === b) return
      const next = [...slots]
      ;[next[a], next[b]] = [next[b], next[a]]
      movesRef.current += 1
      onChange(next, movesRef.current)
    },
    [disabled, slots, onChange],
  )

  /** Which cell is under this point, or null. */
  const cellAt = useCallback((clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY)
    const cell = el?.closest('[data-puzzle-cell]')
    if (!cell) return null
    const index = Number((cell as HTMLElement).dataset.puzzleCell)
    return Number.isInteger(index) ? index : null
  }, [])

  function handlePointerDown(index: number, e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled) return
    // Capture so the gesture keeps reporting even when the finger leaves the
    // tile it started on — without this, dragging is unusable on touch.
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragFrom(index)
  }

  function handlePointerUp(index: number, e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled) return
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* already released */
    }

    const target = cellAt(e.clientX, e.clientY)
    const from = dragFrom
    setDragFrom(null)

    // Released on a different tile → a drag-swap.
    if (from !== null && target !== null && target !== from) {
      swap(from, target)
      setSelected(null)
      return
    }

    // Released where it started → treat as a tap: select, or complete a pair.
    if (selected === null) {
      setSelected(index)
    } else if (selected === index) {
      setSelected(null)
    } else {
      swap(selected, index)
      setSelected(null)
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return

    const move: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -cols,
      ArrowDown: cols,
    }

    if (e.key in move) {
      e.preventDefault()
      const next = index + move[e.key]
      // Guard the row edges as well as the array bounds, or ArrowLeft on the
      // first tile of a row would wrap to the end of the one above.
      const sameRow = Math.floor(index / cols) === Math.floor(next / cols)
      const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown'
      if (next < 0 || next >= slots.length || (!vertical && !sameRow)) return
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-puzzle-cell="${next}"]`)
        ?.focus()
      return
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (selected === null) setSelected(index)
      else if (selected === index) setSelected(null)
      else {
        swap(selected, index)
        setSelected(null)
      }
    }
  }

  const tilePercent = 100 / (cols - 1 || 1)

  return (
    <div
      ref={gridRef}
      role="group"
      aria-label="Ułóż zdjęcie"
      className="grid w-full max-w-[440px] gap-[3px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-edge)] shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)]"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, aspectRatio: `${cols} / ${rows}` }}
    >
      {slots.map((sourceTile, index) => {
        const sheetPos = inverse[sourceTile] ?? 0
        const sx = sheetPos % cols
        const sy = Math.floor(sheetPos / cols)
        const isSelected = selected === index
        const isDragging = dragFrom === index

        return (
          <button
            key={index}
            type="button"
            data-puzzle-cell={index}
            disabled={disabled}
            aria-label={`Kafelek ${index + 1}${isSelected ? ', wybrany' : ''}`}
            aria-pressed={isSelected}
            onPointerDown={(e) => handlePointerDown(index, e)}
            onPointerUp={(e) => handlePointerUp(index, e)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            className="relative block cursor-pointer touch-none border-0 p-0 outline-none focus-visible:z-10"
            style={{
              backgroundImage: `url(${spriteUrl})`,
              // The sheet is (cols × rows) tiles, so scaling it to cols*100% and
              // stepping by 100/(cols-1) percent lands exactly on tile edges.
              backgroundSize: `${cols * 100}% ${rows * 100}%`,
              backgroundPosition: `${sx * tilePercent}% ${sy * (100 / (rows - 1 || 1))}%`,
              // Outline rather than border: a border would change the box size
              // and make the grid twitch on every selection.
              outline: isSelected ? '3px solid var(--gg-pink)' : undefined,
              outlineOffset: '-3px',
              opacity: isDragging ? 0.55 : 1,
              // No transform here on purpose — see the containing-block note in
              // components/AppDocks.tsx. Opacity is enough feedback.
              transition: 'opacity 0.12s linear',
            }}
          />
        )
      })}
    </div>
  )
}
