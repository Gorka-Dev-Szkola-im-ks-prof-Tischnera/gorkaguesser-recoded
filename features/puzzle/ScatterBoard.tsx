'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  PUZZLE_BOARD_H,
  PUZZLE_BOARD_W,
  PUZZLE_SNAP_TOLERANCE,
  solveState,
  type PuzzlePieceMeta,
  type XY,
} from '@/lib/puzzle'

/**
 * The whiteboard: ragged pieces you drag around, pinch and pan.
 *
 * ── Three coordinate spaces, and never mix them up ─────────────────────────
 * This is the bug to avoid here, the way SOURCE vs SHEET was the bug to avoid in
 * the swap board this replaced.
 *
 *   unit    the solved picture is [0,1] x [0,1]. `hx/hy/hw/hh` live here.
 *   board   the whiteboard, same scale as unit, [0,BOARD_W] x [0,BOARD_H].
 *           Piece positions live here.
 *   screen  CSS pixels: `screen = board * UNIT_PX * scale + pan`.
 *
 * ── One transformed layer ──────────────────────────────────────────────────
 * Zoom and pan are a single composited transform on one wrapper, so a pinch
 * touches one node instead of nine. Anything `position: fixed` must therefore
 * stay OUTSIDE that wrapper — a transformed ancestor becomes its containing
 * block, which is the trap `components/AppDocks.tsx` already documents.
 *
 * ── Why the pieces still carry a clip-path ─────────────────────────────────
 * The atlas already has the alpha baked in, so the clip is not what makes a
 * piece ragged. It earns its place twice over anyway:
 *
 *   hit testing  a div with a background image takes pointer events across its
 *                whole box, transparent corners included. `clip-path` clips hit
 *                testing too, so overlapping pieces hand the pointer to whichever
 *                one actually has ink under the finger — the entire drag-target
 *                problem solved with no point-in-polygon code.
 *   edge bleed   lossy WebP smears colour a pixel or two past the alpha edge.
 *                The path is inset slightly, so that smear is never drawn.
 *
 * ── Solving is translation-invariant ───────────────────────────────────────
 * See `solveState`. A correctly assembled picture counts wherever it sits on the
 * board; making the player land it on an absolute frame would be a fight with
 * the pan.
 */

export interface ScatterBoardProps {
  atlasUrl: string
  atlasWidth: number
  atlasHeight: number
  sheetSize: number
  pieces: PuzzlePieceMeta[]
  /** Fires on every drop, with the live positions and the move count. */
  onChange?: (positions: XY[], moves: number) => void
  /** Fires once, the first time every piece is home. */
  onSolved?: (positions: XY[], moves: number) => void
  disabled?: boolean
  className?: string
}

/** Screen pixels per unit at scale 1. Board maths stays in unit space. */
const UNIT_PX = 520

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** How much whiteboard there is, in unit-squares. Fixed; only its shape moves. */
const BOARD_AREA = PUZZLE_BOARD_W * PUZZLE_BOARD_H

/** Board shapes past these stop reading as a desk and start reading as a corridor. */
const MIN_BOARD_EDGE = 1.3
const MAX_BOARD_EDGE = 2.6

/**
 * A board shaped like the screen it is on.
 *
 * The generator lays the scatter out on a fixed 2.1 x 1.6 landscape board,
 * because it has no idea what it is being opened on. Fitting that into a
 * portrait phone is decided by the width, and the leftover height — a third of
 * the viewport — is spent on nothing, while the photo shrinks to about 170px
 * across. THAT is why the picture reads as tiny on a phone, and no amount of
 * zooming fixes it, because zooming in is exactly what the player is trying to
 * avoid doing.
 *
 * So the board takes the viewport's aspect and keeps its area: the same amount
 * of room to scatter into, in the shape of the screen. On a 390px phone that
 * takes the solved picture from about 169px across to about 226px — a third
 * bigger for no lost scatter — and on a wide desktop the board stops being
 * letterboxed top and bottom.
 */
function boardFor(viewW: number, viewH: number): { w: number; h: number } {
  if (viewW <= 0 || viewH <= 0) return { w: PUZZLE_BOARD_W, h: PUZZLE_BOARD_H }
  const w = clamp(Math.sqrt(BOARD_AREA * (viewW / viewH)), MIN_BOARD_EDGE, MAX_BOARD_EDGE)
  return { w, h: clamp(BOARD_AREA / w, MIN_BOARD_EDGE, MAX_BOARD_EDGE) }
}

/**
 * Move one piece's start position onto a board of a different shape.
 *
 * Proportional in the space the piece actually has, so a piece the generator put
 * hard against the right edge stays against the right edge instead of falling
 * off it, and the shuffle keeps the spread-out look it was laid out for.
 */
function remap(v: number, size: number, from: number, to: number): number {
  const free = from - size
  if (free <= 0) return 0
  return clamp((v / free) * Math.max(0, to - size), 0, Math.max(0, to - size))
}

export default function ScatterBoard({
  atlasUrl,
  atlasWidth,
  atlasHeight,
  sheetSize,
  pieces,
  onChange,
  onSolved,
  disabled = false,
  className = '',
}: ScatterBoardProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const layerRef = useRef<HTMLDivElement | null>(null)

  const [positions, setPositions] = useState<XY[]>(() => pieces.map((p) => ({ x: p.sx, y: p.sy })))
  const [view, setView] = useState({ scale: 1, panX: 0, panY: 0 })
  const [fitted, setFitted] = useState(false)
  /** The whiteboard's own size. Reshaped to the viewport once, on first measure. */
  const [board, setBoard] = useState({ w: PUZZLE_BOARD_W, h: PUZZLE_BOARD_H })

  /** Live positions during a drag — committed to React state on pointer-up. */
  const live = useRef<XY[]>(positions)
  const moves = useRef(0)
  const solvedOnce = useRef(false)
  const zTop = useRef(pieces.length)

  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ id: number; pointerId: number; gx: number; gy: number; el: HTMLElement } | null>(null)
  const panFrom = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const pinch = useRef<{ dist: number; midX: number; midY: number } | null>(null)
  /** A two-finger gesture happened; no new drag until every pointer lifts. */
  const locked = useRef(false)

  const home = useMemo(() => pieces.map((p) => ({ x: p.hx, y: p.hy })), [pieces])

  /**
   * Atlas pixels → board units. One scalar for every piece, which holds because
   * the generator asserts `aw === hw * sheetSize`.
   */
  const k = UNIT_PX / sheetSize

  /** Memoised once per piece; the outline never changes. */
  const clips = useMemo(
    () =>
      pieces.map((p) => {
        const pts: string[] = []
        for (let i = 0; i < p.poly.length; i += 2) pts.push(`${p.poly[i]}% ${p.poly[i + 1]}%`)
        return `polygon(${pts.join(',')})`
      }),
    [pieces],
  )

  /* No reset effect: a reroll hands this component a different `atlasUrl`, and
     the page mounts it with `key={board.atlasUrl}`, so React tears the whole
     thing down and the state initialisers above run again. Syncing the props
     back into state by hand would be a second, divergent path to the same
     result — and a setState in an effect, which this repo lints as an error. */

  /**
   * Open with the whole scatter in view, on a board shaped like the screen.
   *
   * The first draft framed the solved square instead, on the theory that panning
   * to find the pieces was part of the game. On a 390px phone that showed about
   * four of the nine at a time and the board read as broken rather than as a
   * board. Seeing every piece at once is the thing being asked for — it is what
   * a pile of cut-up photo on a desk looks like — and zooming in to work on one
   * corner is a deliberate act the controls already support.
   *
   * Reshaping the board (see `boardFor`) happens here too, once, because it
   * needs a measured viewport. It has to be before the first drag: moving the
   * board under a player who has already started arranging would take pieces out
   * from under their finger.
   */
  useEffect(() => {
    if (fitted) return
    const el = viewportRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return

      const next = boardFor(r.width, r.height)
      const moved = pieces.map((p, i) => ({
        x: remap(positions[i].x, p.hw, PUZZLE_BOARD_W, next.w),
        y: remap(positions[i].y, p.hh, PUZZLE_BOARD_H, next.h),
      }))
      live.current = moved.map((p) => ({ ...p }))

      const scale = clamp(
        Math.min(r.width / (next.w * UNIT_PX), r.height / (next.h * UNIT_PX)) * 0.97,
        0.15,
        3,
      )
      setBoard(next)
      setPositions(moved)
      setView({
        scale,
        panX: (r.width - next.w * UNIT_PX * scale) / 2,
        panY: (r.height - next.h * UNIT_PX * scale) / 2,
      })
      setFitted(true)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
    // `positions` is read, not tracked: this runs exactly once, off the
    // generator's layout, and re-running it on every drop would re-scatter the
    // board under the player.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted, pieces])

  const minScale = 0.25
  const maxScale = 4

  /** Screen point → board units. Inverts the layer transform. */
  const toBoard = useCallback((clientX: number, clientY: number): XY => {
    const r = viewportRef.current?.getBoundingClientRect()
    if (!r) return { x: 0, y: 0 }
    return {
      x: (clientX - r.left - view.panX) / view.scale / UNIT_PX,
      y: (clientY - r.top - view.panY) / view.scale / UNIT_PX,
    }
  }, [view])

  const commit = useCallback(() => {
    const next = live.current.map((p) => ({ ...p }))
    setPositions(next)
    onChange?.(next, moves.current)
    if (!solvedOnce.current && solveState(next, home).solved) {
      solvedOnce.current = true
      onSolved?.(next, moves.current)
    }
  }, [home, onChange, onSolved])

  /** Snap a dropped piece onto the frame the already-placed pieces define. */
  const commitDrop = useCallback(() => {
    const d = drag.current
    drag.current = null
    if (!d) return

    const { dx, dy, placed } = solveState(live.current, home)
    // The first piece dropped anchors the frame; there is nothing to snap to yet.
    if (placed >= 1) {
      const target = { x: home[d.id].x + dx, y: home[d.id].y + dy }
      const cur = live.current[d.id]
      if (Math.hypot(cur.x - target.x, cur.y - target.y) <= PUZZLE_SNAP_TOLERANCE) {
        live.current[d.id] = target
        d.el.style.transition = 'transform 120ms ease-out'
        d.el.style.transform = `translate3d(${target.x * UNIT_PX}px, ${target.y * UNIT_PX}px, 0)`
        // Clear it, or the next drag would animate instead of tracking the finger.
        window.setTimeout(() => { d.el.style.transition = '' }, 140)
      }
    }
    commit()
  }, [home, commit])

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Capture on the CONTAINER, so a finger that leaves a small piece keeps
    // reporting to us rather than to whatever is underneath.
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size >= 2) {
      // A second finger abandons whatever single-pointer gesture was running.
      // The dragged piece stays where it is rather than snapping back: punishing
      // a two-finger zoom that began with a thumb resting on a piece would be
      // maddening.
      drag.current = null
      panFrom.current = null
      pinch.current = null // recomputed on the first move
      locked.current = true
      return
    }
    if (locked.current || disabled) return

    const hit = (e.target as HTMLElement).closest('[data-piece]') as HTMLElement | null
    if (hit) {
      const id = Number(hit.dataset.piece)
      const b = toBoard(e.clientX, e.clientY)
      zTop.current += 1
      hit.style.zIndex = String(zTop.current)
      drag.current = {
        id,
        pointerId: e.pointerId,
        gx: b.x - live.current[id].x,
        gy: b.y - live.current[id].y,
        el: hit,
      }
    } else {
      panFrom.current = { x: e.clientX, y: e.clientY, panX: view.panX, panY: view.panY }
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(b.x - a.x, b.y - a.y)
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2
      const prev = pinch.current
      if (prev && dist > 0 && prev.dist > 0) {
        const rect = viewportRef.current?.getBoundingClientRect()
        if (rect) {
          const lx = prev.midX - rect.left
          const ly = prev.midY - rect.top
          setView((v) => {
            const next = clamp(v.scale * (dist / prev.dist), minScale, maxScale)
            const ratio = next / v.scale
            return {
              scale: next,
              // Zoom about the previous midpoint, then add the midpoint delta —
              // which is what makes a two-finger pan fall out of the pinch for
              // free, with no separate gesture.
              panX: lx - (lx - v.panX) * ratio + (midX - prev.midX),
              panY: ly - (ly - v.panY) * ratio + (midY - prev.midY),
            }
          })
        }
      }
      pinch.current = { dist, midX, midY }
      return
    }

    const d = drag.current
    if (d && e.pointerId === d.pointerId) {
      const b = toBoard(e.clientX, e.clientY)
      // A little slack past the edges, so a piece near the boundary is still
      // grabbable; the board pans, so nothing is ever truly lost.
      const x = clamp(b.x - d.gx, -0.4, board.w)
      const y = clamp(b.y - d.gy, -0.4, board.h)
      live.current[d.id] = { x, y }
      // Written straight to the DOM: nine React re-renders per frame is
      // survivable, this is free, and it keeps a 360px phone at 60Hz.
      d.el.style.transform = `translate3d(${x * UNIT_PX}px, ${y * UNIT_PX}px, 0)`
      return
    }

    const p = panFrom.current
    if (p) {
      setView((v) => ({ ...v, panX: p.panX + (e.clientX - p.x), panY: p.panY + (e.clientY - p.y) }))
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) locked.current = false

    if (drag.current?.pointerId === e.pointerId) {
      moves.current += 1
      commitDrop()
    }
    if (pointers.current.size === 0) panFrom.current = null
  }

  /* React's synthetic wheel handler is passive and cannot preventDefault, so
     the page would scroll under the board. Bound manually. */
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const lx = e.clientX - rect.left
      const ly = e.clientY - rect.top
      setView((v) => {
        const next = clamp(v.scale * (e.deltaY < 0 ? 1.12 : 0.89), minScale, maxScale)
        const ratio = next / v.scale
        return { scale: next, panX: lx - (lx - v.panX) * ratio, panY: ly - (ly - v.panY) * ratio }
      })
    }
    // iOS Safari fires its own pinch gestures at the page; without these a
    // two-finger zoom scales the whole site instead of the board.
    const block = (e: Event) => e.preventDefault()
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('gesturestart', block)
    el.addEventListener('gesturechange', block)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('gesturestart', block)
      el.removeEventListener('gesturechange', block)
    }
  }, [])

  /** Fit the whole board, for finding a piece flung into a corner. */
  const fitAll = useCallback(() => {
    const r = viewportRef.current?.getBoundingClientRect()
    if (!r) return
    const scale = clamp(
      Math.min(r.width / (board.w * UNIT_PX), r.height / (board.h * UNIT_PX)) * 0.95,
      minScale,
      maxScale,
    )
    setView({
      scale,
      panX: (r.width - board.w * UNIT_PX * scale) / 2,
      panY: (r.height - board.h * UNIT_PX * scale) / 2,
    })
  }, [board])

  /** Pull anything dragged off the board back into view. */
  const gatherStrays = useCallback(() => {
    let moved = false
    live.current = live.current.map((p, i) => {
      const x = clamp(p.x, 0, board.w - pieces[i].hw)
      const y = clamp(p.y, 0, board.h - pieces[i].hh)
      if (x !== p.x || y !== p.y) moved = true
      return { x, y }
    })
    if (moved) commit()
    else setPositions(live.current.map((p) => ({ ...p })))
  }, [pieces, commit, board])

  const zoomBy = (factor: number) =>
    setView((v) => {
      const r = viewportRef.current?.getBoundingClientRect()
      const lx = (r?.width ?? 0) / 2
      const ly = (r?.height ?? 0) / 2
      const next = clamp(v.scale * factor, minScale, maxScale)
      const ratio = next / v.scale
      return { scale: next, panX: lx - (lx - v.panX) * ratio, panY: ly - (ly - v.panY) * ratio }
    })

  const state = solveState(positions, home)

  return (
    <div
      ref={viewportRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      // `active:` rather than reading the drag ref: a ref read during render
      // makes the cursor depend on when React happens to re-run, and CSS already
      // knows whether a pointer is down.
      className={`relative cursor-grab touch-none overflow-hidden overscroll-contain border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] active:cursor-grabbing ${className}`}
    >
      {/* Dot wall, so the board reads as a surface rather than a void. */}
      <span aria-hidden className="gg-dots pointer-events-none absolute inset-0 opacity-60" />

      <div
        ref={layerRef}
        className="absolute left-0 top-0"
        style={{
          transform: `translate(${view.panX}px, ${view.panY}px) scale(${view.scale})`,
          transformOrigin: '0 0',
          width: board.w * UNIT_PX,
          height: board.h * UNIT_PX,
          // Hidden for the one frame between mounting on the generator's layout
          // and reshaping it to this screen, so the board does not visibly jump.
          opacity: fitted ? 1 : 0,
        }}
      >
        {/* Where the picture goes. A faint frame at the current offset, so the
            player can see the shape forming rather than guessing at it. */}
        <div
          aria-hidden
          className="pointer-events-none absolute border-2 border-dashed border-[var(--gg-sketch)] opacity-50"
          style={{
            left: state.dx * UNIT_PX,
            top: state.dy * UNIT_PX,
            width: UNIT_PX,
            height: UNIT_PX,
          }}
        />

        {pieces.map((piece, i) => (
          <div
            key={piece.i}
            data-piece={i}
            className="absolute left-0 top-0"
            style={{
              width: piece.aw * k,
              height: piece.ah * k,
              transform: `translate3d(${positions[i].x * UNIT_PX}px, ${positions[i].y * UNIT_PX}px, 0)`,
              backgroundImage: `url(${atlasUrl})`,
              backgroundSize: `${atlasWidth * k}px ${atlasHeight * k}px`,
              backgroundPosition: `${-piece.ax * k}px ${-piece.ay * k}px`,
              clipPath: clips[i],
              // Follows the alpha silhouette, so the piece reads as cut paper
              // lifted off the board rather than a rectangle.
              filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))',
              willChange: 'transform',
              cursor: disabled ? 'default' : 'grab',
            }}
          />
        ))}
      </div>

      {/* Controls. OUTSIDE the transformed layer — see the header note.
          44px square on touch, 32 tall on a pointer: these sit on top of a surface
          you drag with the same finger, so a near-miss is a dragged board. */}
      <div className="absolute bottom-2 right-2 flex flex-col gap-1.5">
        {([['+', 1.25], ['−', 0.8]] as const).map(([label, factor]) => (
          <button
            key={label}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => zoomBy(factor)}
            aria-label={label === '+' ? 'Przybliż' : 'Oddal'}
            className="h-11 w-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] font-num text-[17px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] sm:h-8 sm:w-10 sm:text-[15px]"
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={fitAll}
          className="h-11 w-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-[11px] font-bold leading-tight text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] sm:h-8 sm:w-10"
        >
          CAŁA
        </button>
      </div>

      <div className="absolute bottom-2 left-2 flex items-stretch gap-1.5">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={gatherStrays}
          className="min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] sm:min-h-8"
        >
          Zbierz kawałki
        </button>
        <span className="flex items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          {state.placed}/{pieces.length}
        </span>
      </div>
    </div>
  )
}
