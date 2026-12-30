'use client'

import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { Btn } from '@/components/redesign/ui'
import { PUZZLE_ASSEMBLED_BONUS } from '@/lib/puzzle'
import { sfx } from '@/lib/redesign/sfx'
import { fitsHome, keepOn, layPieces, onPaper, type PieceLay, type Spot } from './pieceLayout'
import { clockText } from './puzzleText'
import type { PuzzleRun } from './puzzleTypes'

/** The board under a magnifying glass: x and y are how far it has moved, in percent of its own size. */
interface Glass {
  zoom: number
  x: number
  y: number
}

const WHOLE: Glass = { zoom: 1, x: 0, y: 0 }
const CLOSEST = 3.5
const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** `factor` closer around a point of the window, given in percent of it. The board never leaves its window. */
function closer(g: Glass, factor: number, at: Spot, to: Spot = at): Glass {
  const zoom = within(g.zoom * factor, 1, CLOSEST)
  const edge = (v: number) => within(v, 100 - 100 * zoom, 0)
  return { zoom, x: edge(to[0] - ((at[0] - g.x) / g.zoom) * zoom), y: edge(to[1] - ((at[1] - g.y) / g.zoom) * zoom) }
}

const STEPS: Record<string, Spot> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const middle = (at: Spot, p: PieceLay): Spot => [at[0] + p.w / 2, at[1] + p.h / 2]

/** The nearest one in the direction of the arrow; the same one when there is nothing there. */
function towards(from: Spot, step: Spot, others: { i: number; at: Spot }[]): number | null {
  let best: { i: number; far: number } | null = null
  for (const o of others) {
    const [dx, dy] = [o.at[0] - from[0], o.at[1] - from[1]]
    const along = dx * step[0] + dy * step[1]
    const aside = Math.abs(dx * step[1]) + Math.abs(dy * step[0])
    const far = along + aside * 2
    if (along > 0.5 && (!best || far < best.far)) best = { i: o.i, far }
  }
  return best?.i ?? null
}

type SheetState = 'coming' | 'slow' | 'lost' | 'here'

/** The picture the pieces are cut out of. Until it is here they are blank paper, and the clock runs, so a slow or a lost one is worth a word. */
function useSheet(url: string) {
  const [known, setKnown] = useState<{ url: string; state: SheetState } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const picture = new Image()
    const slow = window.setTimeout(() => setKnown({ url, state: 'slow' }), 700)
    const told = (state: SheetState) => () => {
      window.clearTimeout(slow)
      setKnown({ url, state })
    }
    picture.onload = told('here')
    picture.onerror = told('lost')
    picture.src = url
    return () => {
      window.clearTimeout(slow)
      picture.onload = null
      picture.onerror = null
    }
  }, [url, attempt])
  function again() {
    setKnown({ url, state: 'slow' })
    setAttempt((n) => n + 1)
  }
  return { state: known?.url === url ? known.state : 'coming', again }
}

/**
 * The table with the torn pieces. One finger or the mouse carries a piece, and near its place it snaps in and stays. Two fingers or the
 * wheel bring the board closer. From the keyboard: arrows choose a piece, Enter picks it up, arrows carry it over the frame, Enter lets go.
 *
 * What lies in the frame belongs to the parent (`placed`), because it outlives a reload. Where the loose ones lie is only this board's
 * business. A dragged piece is moved past React, straight on its element, so an old phone keeps up with the finger.
 */
export function ScatterBoard({ run, placed, phone, done, onDrop }: { run: PuzzleRun; placed: number[]; phone: boolean; /** the last shot has been fired */ done: boolean; onDrop: (i: number, home: boolean) => void }) {
  const lay = useMemo(() => layPieces(run, phone), [run, phone])
  const [spots, setSpots] = useState<Record<number, Spot>>({})
  /** loose pieces in the order they were touched, the last one on top */
  const [order, setOrder] = useState<number[]>([])
  const [held, setHeld] = useState<{ i: number; /** the place of the frame it is held over, when the keyboard holds it */ slot: number | null } | null>(null)
  /** the piece the arrows have reached, while the keyboard is in use */
  const [chosen, setChosen] = useState<number | null>(null)
  const [glass, setGlass] = useState(WHOLE)
  const sheet = useSheet(run.atlasUrl)

  const board = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, Spot>())
  const drag = useRef<{ piece: PieceLay; finger: number; from: Spot; grip: Spot; at: Spot; el: HTMLElement } | null>(null)
  const slide = useRef<{ from: Spot; glass: Glass } | null>(null)
  const pinch = useRef<{ far: number; mid: Spot } | null>(null)

  const whole = placed.length === lay.pieces.length
  const still = whole || done
  /** Where a piece lies when it is held over another place of the frame. */
  const overSlot = (p: PieceLay, slot: number): Spot => keepOn([p.home[0] + ((slot % 3) - (p.i % 3)) * lay.tile.w, p.home[1] + (Math.floor(slot / 3) - Math.floor(p.i / 3)) * lay.tile.h], p)
  const spotOf = (p: PieceLay): Spot => {
    if (placed.includes(p.i)) return p.home
    if (held?.i === p.i && held.slot !== null) return overSlot(p, held.slot)
    return keepOn(spots[p.i] ?? p.start, p)
  }

  /** A point of the screen in percent of the window. */
  function onWindow(e: { clientX: number; clientY: number }): Spot {
    const box = board.current?.getBoundingClientRect()
    return box ? [((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100] : [0, 0]
  }
  const onBoard = ([x, y]: Spot): Spot => [(x - glass.x) / glass.zoom, (y - glass.y) / glass.zoom]

  /** The piece on top under a point: by its torn outline, or by its box where no paper is hit. */
  function pieceAt([x, y]: Spot): PieceLay | undefined {
    const rank = (p: PieceLay) => order.indexOf(p.i)
    const under = lay.pieces
      .filter((p) => !placed.includes(p.i))
      .map((p) => ({ p, at: spotOf(p) }))
      .filter(({ p, at }) => x >= at[0] && x <= at[0] + p.w && y >= at[1] && y <= at[1] + p.h)
      .sort((a, b) => rank(b.p) - rank(a.p) || b.p.i - a.p.i)
    return (under.find(({ p, at }) => onPaper(p.poly, ((x - at[0]) / p.w) * 100, ((y - at[1]) / p.h) * 100)) ?? under[0])?.p
  }

  function lift(i: number, slot: number | null) {
    setHeld({ i, slot })
    setOrder((o) => [...o.filter((x) => x !== i), i])
    sfx.play('piece')
  }

  function letGo(p: PieceLay, at: Spot) {
    const home = fitsHome(at, p, lay)
    setSpots((s) => ({ ...s, [p.i]: at }))
    setHeld(null)
    onDrop(p.i, home)
    return home
  }

  /** A second finger or a lost pointer: the piece stays where it has got to. */
  function leaveIt() {
    const d = drag.current
    drag.current = null
    if (!d) return
    d.el.style.translate = ''
    setSpots((s) => ({ ...s, [d.piece.i]: d.at }))
    setHeld(null)
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (e.isPrimary) fingers.current.clear()
    const at = onWindow(e)
    fingers.current.set(e.pointerId, at)
    e.currentTarget.setPointerCapture(e.pointerId)
    setChosen(null)
    if (fingers.current.size > 1) {
      leaveIt()
      slide.current = null
      pinch.current = null
      return
    }
    const on = onBoard(at)
    const piece = still ? undefined : pieceAt(on)
    const el = piece && e.currentTarget.querySelector<HTMLElement>(`[data-piece="${piece.i}"]`)
    if (piece && el) {
      const from = spotOf(piece)
      drag.current = { piece, finger: e.pointerId, from, grip: [on[0] - from[0], on[1] - from[1]], at: from, el }
      lift(piece.i, null)
    } else if (glass.zoom > 1) slide.current = { from: at, glass }
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    if (!fingers.current.has(e.pointerId)) return
    const at = onWindow(e)
    fingers.current.set(e.pointerId, at)
    if (fingers.current.size > 1) {
      const [a, b] = [...fingers.current.values()]
      const now = { far: Math.hypot(b[0] - a[0], b[1] - a[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Spot }
      const was = pinch.current
      pinch.current = now
      if (was && was.far > 0) setGlass((g) => closer(g, now.far / was.far, was.mid, now.mid))
      return
    }
    const d = drag.current
    if (d?.finger === e.pointerId) {
      const on = onBoard(at)
      d.at = keepOn([on[0] - d.grip[0], on[1] - d.grip[1]], d.piece)
      d.el.style.translate = `${((d.at[0] - d.from[0]) / d.piece.w) * 100}% ${((d.at[1] - d.from[1]) / d.piece.h) * 100}%`
    } else if (slide.current) {
      const s = slide.current
      setGlass(closer({ ...s.glass, x: s.glass.x + at[0] - s.from[0], y: s.glass.y + at[1] - s.from[1] }, 1, [0, 0]))
    }
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    fingers.current.delete(e.pointerId)
    pinch.current = null
    slide.current = null
    const d = drag.current
    if (d?.finger !== e.pointerId) return
    if (e.type === 'pointercancel') return leaveIt()
    drag.current = null
    d.el.style.translate = ''
    letGo(d.piece, d.at)
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return
    const step = STEPS[e.key]
    const act = e.key === 'Enter' || e.key === ' '
    const loose = lay.pieces.filter((p) => !placed.includes(p.i))
    const piece = lay.pieces.find((p) => p.i === (held?.i ?? chosen))
    if (held && held.slot !== null && piece) {
      if (step) {
        const [col, row] = [(held.slot % 3) + step[0], Math.floor(held.slot / 3) + step[1]]
        if (col >= 0 && col < 3 && row >= 0 && row < 3) setHeld({ i: held.i, slot: row * 3 + col })
      } else if (act) {
        if (letGo(piece, overSlot(piece, held.slot))) setChosen(loose.find((p) => p.i !== piece.i)?.i ?? null)
      } else if (e.key === 'Escape') setHeld(null)
      else return
    } else if (still || (!step && !act)) {
      if (e.key === '+' || e.key === '=') setGlass((g) => closer(g, 1.5, [50, 50]))
      else if (e.key === '-') setGlass((g) => closer(g, 1 / 1.5, [50, 50]))
      else if (e.key === '0') setGlass(WHOLE)
      else return
    } else if (!piece) setChosen(loose[0]?.i ?? null)
    else if (act) lift(piece.i, 4)
    else setChosen((was) => towards(middle(spotOf(piece), piece), step, loose.map((p) => ({ i: p.i, at: middle(spotOf(p), p) }))) ?? was)
    e.preventDefault()
  }

  const wheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault()
    setGlass((g) => closer(g, Math.exp(-within(e.deltaY, -140, 140) * (e.ctrlKey ? 0.011 : 0.0024)), onWindow(e)))
  })
  useEffect(() => {
    const el = board.current
    if (!el) return
    // React listens to the wheel passively, and Safari's own pinch would enlarge the whole page
    const roll = (e: WheelEvent) => wheel(e)
    const block = (e: Event) => e.preventDefault()
    el.addEventListener('wheel', roll, { passive: false })
    el.addEventListener('gesturestart', block)
    return () => {
      el.removeEventListener('wheel', roll)
      el.removeEventListener('gesturestart', block)
    }
  }, [])

  const left = lay.pieces.length - placed.length
  const bonus = `Ułożone +${Math.round(PUZZLE_ASSEMBLED_BONUS * 100)}%`
  let hint = 'Przeciągnij kawałki do ramki. Albo strzelaj od razu.'
  if (sheet.state === 'lost') hint = 'Zdjęcie się nie wczytało. Sprawdź internet.'
  else if (sheet.state === 'slow') hint = 'Wczytuję zdjęcie na kawałki'
  else if (whole) hint = `Całe zdjęcie${run.assembledAt ? ` w ${clockText(Date.parse(run.assembledAt) - Date.parse(run.startedAt))}` : ''}. Teraz wskaż to miejsce na mapie.`
  else if (held) hint = held.slot === null ? 'Puść kawałek w ramce' : 'Strzałki niosą kawałek, Enter go kładzie, Escape odkłada'
  else if (chosen !== null) hint = 'Strzałki wybierają kawałek, Enter go podnosi'
  else if (placed.length) hint = `Zostało kawałków: ${left}`

  return (
    <>
      <div className="pzbox">
        <div className="rww">
          <div
            ref={board}
            className={`pzb ${held?.slot === null ? 'drag' : ''} ${whole ? 'whole' : ''}`}
            role="application"
            aria-label="Tablica z kawałkami zdjęcia. Przeciągnij kawałek do ramki."
            aria-describedby="wp10-hint"
            tabIndex={0}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={key}
            onFocus={(e) => {
              if (e.target === e.currentTarget && !still && e.currentTarget.matches(':focus-visible')) setChosen(lay.pieces.find((p) => !placed.includes(p.i))?.i ?? null)
            }}
            onBlur={() => {
              setChosen(null)
              if (held && held.slot !== null) setHeld(null)
            }}
          >
            <div className="wp10-table" style={{ transform: `translate(${glass.x}%, ${glass.y}%) scale(${glass.zoom})` }}>
              <div aria-hidden className="pzf" style={{ left: `${lay.frame.x}%`, top: `${lay.frame.y}%`, width: `${lay.frame.w}%` }}>{lay.pieces.map((p) => <i key={p.i} />)}</div>
              {lay.pieces.map((p) => {
                const on = placed.includes(p.i)
                const lifted = held?.i === p.i
                const [x, y] = spotOf(p)
                return (
                  <span
                    key={p.i}
                    data-piece={p.i}
                    className={`pzp wp10-p ${on ? 'on' : ''} ${lifted ? 'lift' : ''} ${chosen === p.i || (lifted && held.slot !== null) ? 'wp10-at' : ''}`}
                    style={{ left: `${x}%`, top: `${y}%`, width: `${p.w}%`, height: `${p.h}%`, zIndex: on ? 1 : lifted ? 99 : 3 + order.indexOf(p.i), rotate: `${on || lifted ? 0 : p.askew}deg` }}
                  >
                    <span className="pzi" style={{ clipPath: p.clip }}><i style={{ clipPath: p.clip, ...(sheet.state === 'here' ? p.picture : {}) } as CSSProperties} /></span>
                  </span>
                )
              })}
            </div>
            {whole && glass.zoom === 1 && <span className="stks pzwhole"><span className="tp">{bonus}</span></span>}
            {glass.zoom > 1 && <button type="button" className="wp10-out" aria-label="Pokaż całą tablicę" onClick={() => setGlass(WHOLE)}>×{glass.zoom.toFixed(1).replace('.', ',')}</button>}
          </div>
        </div>
      </div>
      <p id="wp10-hint" className="pzhint" role="status">{hint}</p>
      {sheet.state === 'lost' && <Btn tone="y" small wrap={{ alignSelf: 'center' }} onClick={() => { sheet.again(); board.current?.focus() }}>Jeszcze raz</Btn>}
    </>
  )
}
