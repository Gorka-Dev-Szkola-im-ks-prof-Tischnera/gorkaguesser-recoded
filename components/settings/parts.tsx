'use client'

import type { ReactNode } from 'react'
import { Section } from '@/components/redesign/ui'
import { radio, radioKeys } from '@/features/versus/Choice'

/** Settings that belong together, and where they are kept: in this browser or on the account. */
export function Group({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={name} style={{ breakInside: 'avoid' }}>
      <Section name={name} note={note} />
      <div className="slist">{children}</div>
    </section>
  )
}

/** One setting on a strip of paper. What changes it stands on the right (`end`), or under the text when it needs the room. */
export function Row({ icon, title, hint, bad = false, look = '', end, children }: { icon: string; title: string; hint?: ReactNode; /** the hint says what went wrong */ bad?: boolean; look?: string; end?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rww">
      <div className={`set ${look}`}>
        <span aria-hidden className={`ic ${icon}`} />
        <div className="gg-grow"><b>{title}</b>{hint && <p role={bad ? 'alert' : undefined}>{hint}</p>}{children}</div>
        {end}
      </div>
    </div>
  )
}

/** `off` while the value is not known yet or is being saved. */
export function Switch({ name, on, off = false, onFlip }: { name: string; on: boolean; off?: boolean; onFlip: (on: boolean) => void }) {
  return <button type="button" className={`tog ${on ? 'on' : ''} ${off ? 'wp6-off' : ''}`} role="switch" aria-checked={on} aria-label={name} aria-disabled={off || undefined} onClick={() => !off && onFlip(!on)}><i /></button>
}

/** A few answers next to each other, one of them picked. */
export function Choice<T extends string | number>({ name, options, value, off = false, onPick }: { name: string; options: readonly { id: T; name: string }[]; value: T | null; off?: boolean; onPick: (id: T) => void }) {
  return (
    <div className={`seg ${options.length > 3 ? 'four' : ''} ${off ? 'wp6-off' : ''}`} role="radiogroup" aria-label={name} aria-disabled={off || undefined} onKeyDown={radioKeys}>
      {options.map((o, k) => {
        const on = o.id === value
        return <button key={o.id} {...radio(on, value === null && k === 0)} className={on ? 'on' : ''} onClick={() => !on && !off && onPick(o.id)}>{o.name}</button>
      })}
    </div>
  )
}
