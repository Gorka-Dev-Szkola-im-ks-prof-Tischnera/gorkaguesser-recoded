'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { useDialog } from '@/components/redesign/useDialog'

/**
 * The small parts every tab of the panel is made of. The panel is a tool: quiet, no stickers, no sounds. What the parts look like is in
 * styles/redesign/admin.css and styles/redesign/app/admin.css.
 */

/* ---------------------------------------------------------------- controls */

export interface Choice<T extends string | number> {
  id: T
  name: string
}

/** One of a few, side by side. The arrows move between them, as in every group of radio buttons. */
export function Segs<T extends string | number>({ name, value, items, onPick, disabled }: { name: string; value: T | null; items: readonly Choice<T>[]; onPick: (id: T) => void; disabled?: boolean }) {
  const at = items.findIndex((x) => x.id === value)
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = at < 0 ? 0 : (at + step + items.length) % items.length
    onPick(items[next].id)
    e.currentTarget.querySelectorAll('button')[next]?.focus()
  }
  return (
    <div className="segs" role="radiogroup" aria-label={name} onKeyDown={move}>
      {items.map((x, k) => (
        <button
          key={x.id}
          type="button"
          role="radio"
          aria-checked={k === at}
          tabIndex={k === Math.max(at, 0) ? 0 : -1}
          className={k === at ? 'on' : ''}
          disabled={disabled}
          onClick={() => onPick(x.id)}
        >{x.name}</button>
      ))}
    </div>
  )
}

export function Switch({ name, on, onFlip, disabled }: { name: string; on: boolean; onFlip: (on: boolean) => void; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={name} className={`sw ${on ? 'on' : ''}`} disabled={disabled} onClick={() => onFlip(!on)} />
}

/** A tick box with its words next to it. */
export function Check({ name, note, on, onFlip, disabled }: { name: string; note?: ReactNode; on: boolean; onFlip: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className="wp13-check">
      <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onFlip(e.target.checked)} />
      <span>{name}{note && <small>{note}</small>}</span>
    </label>
  )
}

/** A field with its name above it. */
export function Field({ name, note, children, wide }: { name: string; note?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <label className={`wp13-field ${wide ? 'wide' : ''}`}><span>{name}</span>{children}{note && <small>{note}</small>}</label>
}

export function Pill({ tone = '', children }: { tone?: '' | 'ok' | 'bad' | 'w2'; children: ReactNode }) {
  return <span className={`pill ${tone}`}>{children}</span>
}

/** A search field that waits until the typing stops. Enter does not wait. */
export function SearchBox({ name, hint, value, onSearch }: { name: string; hint: string; value: string; onSearch: (typed: string) => void }) {
  const [typed, setTyped] = useState(value)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const ask = (text: string, wait: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onSearch(text.trim()), wait)
  }
  return (
    <input
      className="inp w"
      type="search"
      aria-label={name}
      placeholder={hint}
      value={typed}
      maxLength={80}
      onChange={(e) => {
        setTyped(e.target.value)
        ask(e.target.value, 300)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') ask(typed, 0)
      }}
    />
  )
}

/* ---------------------------------------------------------------- tables */

/**
 * Rows under a head, `cols` as in grid-template-columns. In a narrow window every row turns into a card: the head goes, and a cell says
 * its own name from `data-l`.
 */
export function Table({ cols, head, empty, busy, children }: { cols: string; head: ReactNode[]; /** what to say when there are no rows */ empty?: ReactNode; /** newer rows are on their way */ busy?: boolean; children?: ReactNode }) {
  return (
    <div className="tbl" tabIndex={-1} aria-busy={busy || undefined} style={{ '--cols': cols } as CSSProperties}>
      <div className="tr th2">{head.map((x, k) => (typeof x === 'string' ? <span key={k}>{x}</span> : x))}</div>
      {children}
      {empty && <div className="empty2" role="status">{empty}</div>}
    </div>
  )
}

/** The pages of a list, under it. Another page starts from its top, so the table comes back into sight and has the focus. */
export function Pager({ page, pages, onPage, disabled }: { page: number; pages: number; onPage: (page: number) => void; disabled?: boolean }) {
  const bar = useRef<HTMLElement>(null)
  if (pages <= 1) return null
  const go = (to: number) => {
    onPage(to)
    const table = bar.current?.parentElement?.querySelector<HTMLElement>('.tbl')
    table?.focus({ preventScroll: true })
    table?.scrollIntoView({ block: 'start' })
  }
  return (
    <nav ref={bar} className="bar2 wp13-pager" aria-label="Strony">
      <button type="button" className="b g s" disabled={disabled || page <= 1} onClick={() => go(page - 1)}>Poprzednia</button>
      <span>Strona {page} z {pages}</span>
      <button type="button" className="b g s" disabled={disabled || page >= pages} onClick={() => go(page + 1)}>Następna</button>
    </nav>
  )
}

/** The button that was pressed is gone, so the one that takes the decision back gets its focus. */
const takeFocus = (button: HTMLButtonElement | null) => button?.focus({ preventScroll: true })

/** What was just decided about a row (useLater), and the way back while there is one. */
export function Decided({ name, tone, sent, onUndo }: { name: string; tone?: '' | 'ok' | 'bad' | 'w2'; sent: boolean; onUndo: () => void }) {
  return <><Pill tone={tone}>{name}</Pill>{!sent && <button ref={takeFocus} type="button" className="b g s" onClick={onUndo}>Cofnij</button>}</>
}

/* ---------------------------------------------------------------- what happened */

export type NoteText = { text: string; bad?: boolean } | null

/** What the last action did, or why it did not. Read out by screen readers when it changes. */
export function Note({ note, id }: { note: NoteText; id?: string }) {
  return <div role="status">{note && <p id={id} className={`msg2 ${note.bad ? 'wp13-bad' : ''}`}>{note.text}</p>}</div>
}

export function Loading({ what = 'Wczytuję…' }: { what?: string }) {
  return <p className="empty2" role="status">{what}</p>
}

export function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div className="empty2" role="alert">
      <p>{text}</p>
      <button type="button" className="b g" onClick={onRetry}>Spróbuj jeszcze raz</button>
    </div>
  )
}

/* ---------------------------------------------------------------- questions and windows */

/** The question before something that cannot be taken back, right where it was asked for. Focus goes to the question, not to an answer. */
export function Ask({ text, yes, no = 'Anuluj', onYes, onNo, busy, off, children }: { text: ReactNode; yes: string; no?: string; onYes: () => void; onNo: () => void; busy?: boolean; /** something is missing, "yes" cannot be pressed yet */ off?: boolean; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus(), [])
  return (
    <div ref={box} className="wp13-ask" role="group" aria-label="Na pewno?" tabIndex={-1}>
      <p>{text}</p>
      {children}
      <div className="row2">
        <button type="button" className="b r s" disabled={busy || off} onClick={onYes}>{yes}</button>
        <button type="button" className="b g s" disabled={busy} onClick={onNo}>{no}</button>
      </div>
    </div>
  )
}

/** A window over the panel, for a form that needs more room than the column on the right. */
export function Dialog({ name, note, onClose, wide, children }: { name: string; note?: ReactNode; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useDialog<HTMLDivElement>(onClose)
  return (
    <div className="wp13-over">
      <div className="wp13-shade" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={name} className={`panel wp13-dialog ${wide ? 'wide' : ''}`}>
        <div className="wp13-head">
          <div><h3>{name}</h3>{note && <p>{note}</p>}</div>
          <button type="button" className="b g s" onClick={onClose}>Zamknij</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* The style sheet decides when the panel is narrow and says so in a variable, so there is one place with the number and it counts with the
   magnified interface too. */
const isNarrow = () => {
  const frame = document.querySelector('.wp13-body')
  return !!frame && getComputedStyle(frame).getPropertyValue('--narrow').trim() === '1'
}
const onResize = (tell: () => void) => {
  window.addEventListener('resize', tell)
  return () => window.removeEventListener('resize', tell)
}

/**
 * The column on the right: details of what was picked, or a form. In a narrow window there is no room for it, so it waits until `open` and
 * then lies over the list like a dialog.
 */
export function Side({ name, open, onClose, children }: { name: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const narrow = useSyncExternalStore(onResize, isNarrow, () => false)
  const over = narrow && open
  const ref = useDialog<HTMLElement>(onClose, over)
  return (
    <>
      {open && <div className="wp13-shade wp13-only-narrow" onClick={onClose} />}
      <aside ref={ref} className={`panel wp13-side ${open ? 'open' : ''}`} aria-label={name} role={over ? 'dialog' : undefined} aria-modal={over || undefined}>
        <div className="wp13-only-narrow wp13-sidehead"><span aria-hidden="true">{name}</span><button type="button" className="b g s" onClick={onClose}>Zamknij</button></div>
        {children}
      </aside>
    </>
  )
}
