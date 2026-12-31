'use client'

import Link from 'next/link'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { useDialog } from './useDialog'

/** pink is the one main action of a screen; y yellow confirms, l lime rewards, c cream is quiet, k ink destroys or reports, cy cyan informs */
type Tone = 'y' | 'l' | 'c' | 'k' | 'cy'
type Look = { tone?: Tone; small?: boolean; off?: boolean }
const cls = ({ tone, small, off }: Look) => `btn ${tone ?? ''} ${small ? 'sm' : ''} ${off ? 'off' : ''}`

/** A cut-paper button. The wrapper carries the hard shadow, because clip-path would cut it off the button itself. */
export function Btn({ tone, small, off, wrap, className = '', ...rest }: ComponentProps<'button'> & Look & { wrap?: CSSProperties }) {
  return <span className="btnw" style={wrap}><button type="button" className={`${cls({ tone, small, off })} ${className}`} aria-disabled={off || undefined} {...rest} /></span>
}

export function BtnLink({ tone, small, wrap, className = '', ...rest }: ComponentProps<typeof Link> & Look & { wrap?: CSSProperties }) {
  return <span className="btnw" style={wrap}><Link className={`${cls({ tone, small })} ${className}`} {...rest} /></span>
}

/** A strip of black tape with Zupiter capitals: section names, short facts. */
export function Tape({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <span className="stks" style={{ display: 'inline-block' }}><span className="tp" style={style}>{children}</span></span>
}

/** Name of a section on the left, one quiet fact on the right. */
export function Section({ name, note, children }: { name: string; note?: string; children?: ReactNode }) {
  return <div className="sec"><span className="stks"><h2 className="tp">{name}</h2></span>{note && <small>{note}</small>}{children}</div>
}

/** Paper tabs and filters in one scrolling row. */
export function Chips<T extends string>({ items, value, onPick, label }: { items: { id: T; name: string; count?: number }[]; value: T; onPick: (id: T) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {items.map((x) => (
        <span key={x.id} className={`chw ${x.id === value ? 'on' : ''}`}>
          <button type="button" className="chip" aria-pressed={x.id === value} onClick={() => onPick(x.id)}>{x.name}{x.count ? <i>{x.count}</i> : null}</button>
        </span>
      ))}
    </div>
  )
}

/** One line of feedback above the dock. Give it `undo` instead of asking "are you sure" before anything that can be taken back. In the app call say() from components/redesign/app/say.ts. */
export function Toast({ children, undo, undoText = 'Cofnij', loud, phone }: { children: ReactNode; undo?: () => void; undoText?: string; /** an error: read out at once */ loud?: boolean; phone: boolean }) {
  return (
    <div className={`toastw ${phone ? 'low' : ''}`} role={loud ? 'alert' : 'status'} style={{ bottom: `calc(${phone ? 136 : 34}px + var(--safe-b, 0px))` }}>
      <div className="toast"><span>{children}</span>{undo && <button type="button" onClick={undo}>{undoText}</button>}</div>
    </div>
  )
}

/** A torn sheet from the bottom on a phone, a paper card in the middle on a computer. Put it in `overlay` of the page. Focus stays inside, Escape closes it. */
export function Sheet({ name, note, onClose, children, footer, width }: { name: string; note?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; /** on a computer, 820 when left out */ width?: number }) {
  const ref = useDialog(onClose)
  return (
    <>
      <div className="shade" onClick={onClose} style={{ zIndex: 56 }} />
      <div ref={ref} className="setsh" role="dialog" aria-modal="true" aria-label={name} style={width ? ({ '--sheet-w': `${width}px` } as CSSProperties) : undefined}>
        <div className="setshc">
          <div className="setshh"><div className="gg-grow"><b>{name}</b>{note && <small>{note}</small>}</div><button type="button" className="xbtn" aria-label="Zamknij" onClick={onClose} style={{ position: 'static' }}>X</button></div>
          <div className="setsb">{children}</div>
          {footer && <div className="setshf">{footer}</div>}
        </div>
      </div>
    </>
  )
}
