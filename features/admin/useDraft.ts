'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { NoteText } from './parts'
import { send, sendLast } from './send'

/** Ten presses of "+" are one request. */
const QUIET_MS = 700

/**
 * Something one presses or drags through, like the parts of a pool or an order: `draft` shows at once, and is stored when the changing
 * stops, or when the tab is left before that. If the server refuses, the old state comes back with the reason.
 */
export function useDraft<T extends object, A>(url: string, method: 'PATCH' | 'PUT', onSaved: (answer: A) => void) {
  const router = useRouter()
  const [draft, setDraft] = useState<T | null>(null)
  const [note, setNote] = useState<NoteText>(null)
  const waits = useRef<{ timer: ReturnType<typeof setTimeout>; body: T } | null>(null)

  useEffect(() => {
    const flush = () => {
      if (!waits.current) return
      clearTimeout(waits.current.timer)
      sendLast(url, method, waits.current.body)
      waits.current = null
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [url, method])

  const save = async (body: T) => {
    waits.current = null
    const answer = await send<A>(url, method, body)
    // Changed again meanwhile: that one stores the newest state.
    if (waits.current) return
    setDraft(null)
    if (answer.ok) {
      onSaved(answer.data)
      router.refresh()
    } else setNote({ text: answer.error, bad: true })
  }

  const change = (next: T) => {
    if (waits.current) clearTimeout(waits.current.timer)
    waits.current = { body: next, timer: setTimeout(() => save(next), QUIET_MS) }
    setNote(null)
    setDraft(next)
  }

  return { draft, note, change }
}
