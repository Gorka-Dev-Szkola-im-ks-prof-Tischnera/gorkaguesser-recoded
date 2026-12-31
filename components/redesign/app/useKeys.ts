'use client'

import { useEffect, useRef } from 'react'
import { dialogOpen } from '../useDialog'

/** By `event.key`: 'Escape', ' ', 'ArrowLeft', 'm', '1'. Letters also answer when typed as capitals. Return false to let the browser have the key after all. */
export type Keys = Record<string, ((e: KeyboardEvent) => void | false) | undefined>

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
const pressing = (el: EventTarget | null) => el instanceof Element && !!el.closest('button, a[href], summary, [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="slider"]')

/**
 * Keys of a screen on a computer. They stay quiet while somebody types, while a dialog is open (it has its own Escape), with Ctrl, Alt or
 * Cmd held, and for Space, Enter and the arrows while focus is on a control that uses them itself.
 */
export function useKeys(keys: Keys, active = true) {
  const now = useRef(keys)
  useEffect(() => {
    now.current = keys
  })
  useEffect(() => {
    if (!active) return
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return
      const run = now.current[e.key] ?? now.current[e.key.toLowerCase()]
      if (!run) return
      if (typing(e.target) && e.key !== 'Escape') return
      if ((e.key === ' ' || e.key === 'Enter') && pressing(e.target)) return
      if (run(e) !== false) e.preventDefault()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [active])
}
