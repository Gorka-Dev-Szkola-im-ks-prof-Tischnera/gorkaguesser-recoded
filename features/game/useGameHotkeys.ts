'use client'

import { useEffect, useEffectEvent } from 'react'
import { matchGameHotkey, type GameHotkeyAction, type GameHotkeyMatch } from '@/lib/gameHotkeys'

/**
 * The game screens' keyboard layer (solo, guest and versus), driven by the
 * table in lib/gameHotkeys.ts.
 *
 * Pass a handler for each action the screen supports; a handler that returns
 * `false` says "not now" and leaves the key to the browser (and to the
 * panorama, which listens on the window too). Anything without a handler is
 * ignored, so Q and E cost nothing where there are no power-ups.
 *
 * Guards, in order:
 *   1. A key someone else already handled (`defaultPrevented`) is left alone.
 *      The floor plan, when focused, handles its own arrows, digits, + and -
 *      and Enter, and calls preventDefault.
 *   2. Ctrl, Cmd and Alt combinations, IME composition, and anything typed
 *      into an input, textarea, select or contenteditable (the versus chat).
 *   3. Another modal dialog (the leave confirmation) owns the keyboard. Only
 *      the help overlay, which this layer opens itself, is let through, and
 *      then only for `help` and `close`.
 *   4. Space and Enter on a focused button or link keep their native click.
 *   5. Tab toggles the map only when nothing is focused and no dialog is
 *      open, so keyboard users can still Tab through the HUD and through the
 *      open map. Shift+Tab is never taken.
 *   6. A key that is held down repeats only where that helps: zooming and
 *      looking around. One press of Space is one guess, never a guess and the
 *      next round.
 */

export type GameHotkeyHandler = (match: GameHotkeyMatch) => boolean | void

export type GameHotkeyHandlers = Partial<Record<GameHotkeyAction, GameHotkeyHandler>>

const ONCE = new Set<GameHotkeyAction>(['toggleMap', 'guess', 'next', 'powerUp1', 'powerUp2', 'close', 'help'])

/** Marks our own help overlay, so the dialog guard can tell it apart. */
export const HOTKEY_HELP_ATTR = 'data-gg-hotkey-help'

function isTypingTarget(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'reset', 'submit', 'color', 'file', 'image'].includes(el.type)
  }
  return false
}

/** Something Space or Enter would click on its own. */
function isActivatable(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return Boolean(el.closest('button, a[href], summary, input, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="menuitem"]'))
}

/** Focus is "nowhere": the page, or a non-interactive game surface. */
function nothingFocused(el: Element | null): boolean {
  if (!el || el === document.body || el === document.documentElement) return true
  return el instanceof HTMLElement && el.hasAttribute('data-gg-stage')
}

function visibleDialogs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')].filter(
    (d) => !d.hidden && !d.closest('[hidden]') && d.getClientRects().length > 0,
  )
}

/**
 * `handlers` may be the table itself or a function returning it. The function
 * form is read only when a key lands, never during render, so handlers can
 * reach for refs (the panorama's `resetView`) without tripping React's rules.
 */
export function useGameHotkeys(
  handlers: GameHotkeyHandlers | (() => GameHotkeyHandlers),
  { enabled = true }: { enabled?: boolean } = {},
): void {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing) return
    const match = matchGameHotkey(e)
    if (!match) return
    const target = document.activeElement
    if (isTypingTarget(target)) return

    const dialogs = visibleDialogs()
    const helpOpen = dialogs.some((d) => d.hasAttribute(HOTKEY_HELP_ATTR))
    const foreignModal = dialogs.some((d) => d.getAttribute('aria-modal') === 'true' && !d.hasAttribute(HOTKEY_HELP_ATTR))
    if (foreignModal) return
    if (helpOpen && match.action !== 'help' && match.action !== 'close') return

    if (match.action === 'guess' && isActivatable(target)) return
    if (e.key === 'Tab' && (dialogs.length > 0 || !nothingFocused(target))) return

    const table = typeof handlers === 'function' ? handlers() : handlers
    const handler = table[match.action]
    if (!handler) return
    if (e.repeat && ONCE.has(match.action)) return e.preventDefault()
    if (handler(match) === false) return
    e.preventDefault()
  })

  useEffect(() => {
    if (!enabled) return
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [enabled])
}
