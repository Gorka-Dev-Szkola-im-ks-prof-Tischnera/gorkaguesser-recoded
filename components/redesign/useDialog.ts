'use client'

import { useEffect, useRef, type RefObject } from 'react'

const STOPS = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

/** The dialogs that are open now, the newest last: Escape and Tab belong to the newest one only. */
const open: HTMLElement[] = []

/** True while any dialog is up: the keys of the page below stay quiet. */
export const dialogOpen = () => open.length > 0

/**
 * What every dialog owes a keyboard and a screen reader: focus moves in, Tab stays in, Escape closes it, and focus goes back where it was.
 * Put the ref on the element with role="dialog". Focus lands on `[data-focus]` inside it, or on the dialog itself: never on a button that
 * does something irreversible, and never on a field that would open a phone's keyboard unasked.
 */
export function useDialog<T extends HTMLElement = HTMLDivElement>(onClose?: () => void, active = true): RefObject<T | null> {
  const ref = useRef<T>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const el = ref.current
    if (!active || !el) return
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    open.push(el)
    if (!el.hasAttribute('tabindex')) el.tabIndex = -1
    if (!el.contains(document.activeElement)) (el.querySelector<HTMLElement>('[data-focus]') ?? el).focus({ preventScroll: true })

    const key = (e: KeyboardEvent) => {
      if (open[open.length - 1] !== el || e.defaultPrevented) return
      if (e.key === 'Escape' && close.current) {
        e.preventDefault()
        e.stopPropagation()
        close.current()
        return
      }
      if (e.key !== 'Tab') return
      const stops = [...el.querySelectorAll<HTMLElement>(STOPS)].filter((x) => x.getClientRects().length > 0)
      if (!stops.length) {
        e.preventDefault()
        el.focus({ preventScroll: true })
        return
      }
      const at = document.activeElement
      const [first, last] = [stops[0], stops[stops.length - 1]]
      if (!el.contains(at) || (e.shiftKey ? at === first || at === el : at === last)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      const k = open.indexOf(el)
      if (k >= 0) open.splice(k, 1)
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [active])

  return ref
}
