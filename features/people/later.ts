'use client'

import { create } from 'zustand'
import { say, UNDO_MS } from '@/components/redesign/app/say'

/**
 * People who have just left a list although the server does not know it yet (or is only being told). It outlives the page, so somebody who
 * was removed is not back when the player returns to /znajomi five seconds later.
 */
export const useGone = create<{ ids: ReadonlySet<number> }>(() => ({ ids: new Set() }))
export const goes = (id: number) => useGone.setState((s) => ({ ids: new Set(s.ids).add(id) }))
export const comesBack = (id: number) => useGone.setState((s) => ({ ids: new Set([...s.ids].filter((x) => x !== id)) }))

const waiting = new Set<() => void>()
const leave = () => [...waiting].forEach((send) => send())

/**
 * For a thing the server cannot take back: it has happened on the screen, `send` goes out only when "Cofnij" is gone, or at once when the
 * page is closed (`leaving`, use `keepalive` then).
 */
export function sayThenSend(text: string, { undo, send }: { undo: () => void; send: (leaving: boolean) => void }) {
  const end = (leaving: boolean) => {
    waiting.delete(quit)
    clearTimeout(timer)
    send(leaving)
  }
  const quit = () => end(true)
  // a little longer than the button, so a tap in the last moment still counts
  const timer = setTimeout(() => end(false), UNDO_MS + 400)
  if (!waiting.size) window.addEventListener('pagehide', leave)
  waiting.add(quit)
  say(text, {
    sound: 'close',
    undo: () => {
      if (!waiting.delete(quit)) return
      clearTimeout(timer)
      undo()
    },
  })
}
