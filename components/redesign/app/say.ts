'use client'

import { create } from 'zustand'
import { sfx } from '@/lib/redesign/sfx'
import type { SfxId } from '@/lib/redesign/sfxList'

/**
 * One line of feedback on a strip of tape: say('Skopiowano link'), say('Usunięto', { undo: putBack }).
 * One at a time, the newest wins. SayHost in the root layout draws it over whatever is on the screen.
 */
export interface SayOptions {
  /** offers "Cofnij" and stays longer: use it instead of asking "are you sure" before anything that can be taken back */
  undo?: () => void
  /** another word on the button: "Pokaż" */
  undoText?: string
  /** how long it stays, in milliseconds */
  ms?: number
  /** an error: read out at once, and it sounds like one */
  bad?: boolean
  /** its sound; `null` when the thing that happened has already made one */
  sound?: SfxId | null
  /** a line with the same id replaces itself quietly */
  id?: string
}

export interface Line extends SayOptions {
  n: number
  text: string
}

/** Long enough to read, and to reach the button with a thumb. */
export const SAY_MS = 4500
export const UNDO_MS = 7000

export const useSay = create<{ line: Line | null }>(() => ({ line: null }))
let n = 0
let timer: ReturnType<typeof setTimeout> | undefined

export function hush(which?: number | string) {
  const { line } = useSay.getState()
  if (!line || (which !== undefined && line.n !== which && line.id !== which)) return
  clearTimeout(timer)
  useSay.setState({ line: null })
}

export function say(text: string, options: SayOptions = {}): number {
  const was = useSay.getState().line
  const line: Line = { ...options, text, n: ++n }
  clearTimeout(timer)
  useSay.setState({ line })
  timer = setTimeout(() => hush(line.n), options.ms ?? (options.undo ? UNDO_MS : SAY_MS))
  const same = was && (was.text === text || (options.id !== undefined && was.id === options.id))
  if (options.sound !== null && !same) sfx.play(options.sound ?? (options.bad ? 'nope' : 'toast'))
  return line.n
}

/* ---------------------------------------------------------------- the same thing in the words of `sonner`, which the features were written with */

interface ToastOptions {
  id?: string | number
  description?: string
  duration?: number
  action?: { label: string; onClick: () => void }
}

const speak = (bad: boolean) => (text: string | undefined, o: ToastOptions = {}) =>
  say([text || (bad ? 'Coś poszło nie tak. Spróbuj ponownie.' : 'Gotowe'), o.description].filter(Boolean).join('. ').replace(/([.!?…])\. /, '$1 '), {
    bad,
    id: o.id === undefined ? undefined : String(o.id),
    ms: o.duration === Infinity ? 60_000 : o.duration,
    undo: o.action?.onClick,
    undoText: o.action?.label,
  })

/** `toast.success(...)` and the rest, on the tape. New code calls say(). */
export const toast = Object.assign(speak(false), {
  success: speak(false),
  info: speak(false),
  message: speak(false),
  warning: speak(true),
  error: speak(true),
  dismiss: (id?: string | number) => hush(id),
})
