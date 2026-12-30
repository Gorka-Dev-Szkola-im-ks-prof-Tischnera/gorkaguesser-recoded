'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import type { NoteText } from './parts'
import type { Answer } from './send'

/**
 * Changing something: one request at a time, the server's own words when it refuses, and fresh data for the whole tab when it worked.
 * `busy` names the action that is running, so only its button has to look busy.
 */
export function useDo<What extends string = string>() {
  const router = useRouter()
  const running = useRef(false)
  const [busy, setBusy] = useState<What | null>(null)
  const [note, setNote] = useState<NoteText>(null)
  const [, start] = useTransition()

  /** Null when it did not work; the reason is in `note` then. `done` is what to say, or makes it from the answer. */
  async function run<T>(what: What, request: () => Promise<Answer<T>>, done?: string | ((data: T) => string)): Promise<T | null> {
    if (running.current) return null
    running.current = true
    setBusy(what)
    setNote(null)
    const answer = await request()
    running.current = false
    setBusy(null)
    if (!answer.ok) {
      setNote({ text: answer.error, bad: true })
      return null
    }
    const text = typeof done === 'function' ? done(answer.data) : done
    setNote(text ? { text } : null)
    start(() => router.refresh())
    return answer.data
  }

  return { busy, note, setNote, run }
}
