'use client'

import type { KeyboardEvent, ReactNode } from 'react'

/** Arrows move the choice inside a radio group, as they do for the browser's own radios. Goes on the element with role="radiogroup". */
export function radioKeys(e: KeyboardEvent<HTMLElement>) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
  const at = all.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  e.preventDefault()
  const next = all[(at + step + all.length) % all.length]
  next.focus()
  next.click()
}

/** What a radio of such a group needs: Tab reaches the picked one only, or the first when nothing is picked. */
export const radio = (on: boolean, first = false) => ({ type: 'button', role: 'radio', 'aria-checked': on, tabIndex: on || first ? 0 : -1 }) as const

export interface Option<T> {
  value: T
  name: ReactNode
  /** read out instead of `name` */
  label?: string
  icon?: string
}

/** One of a few, side by side. `cls` is the look: `seg two`, `seg`, `segx`. */
export function Choice<T extends string | number | boolean>({ label, options, value, onPick, cls = 'segx' }: { label: string; options: readonly Option<T>[]; value: T; onPick: (value: T) => void; cls?: string }) {
  const known = options.some((o) => o.value === value)
  return (
    <div className={cls} role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map((o, k) => {
        const on = o.value === value
        return (
          <button key={String(o.value)} {...radio(on, !known && k === 0)} className={on ? 'on' : ''} aria-label={o.label} data-sfx={on ? 'none' : 'tab'} onClick={() => !on && onPick(o.value)}>
            {o.icon && <span aria-hidden className={`ic ${o.icon}`} />}{o.name}
          </button>
        )
      })}
    </div>
  )
}
