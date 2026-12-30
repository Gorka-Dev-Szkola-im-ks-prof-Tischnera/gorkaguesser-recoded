'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { UNDO_MS } from '@/components/redesign/app/say'
import type { NoteText } from './parts'
import type { Answer } from './send'

export interface Decision<What> {
  what: What
  /** the time for "Cofnij" is over and the server has it */
  sent: boolean
}

/**
 * Decisions that show at once but are sent only when the time for "Cofnij" is over, because the server cannot take them back. Leaving the
 * tab or closing the page sends what still waits. A row keeps its decision after that, until the list comes without it.
 */
export function useLater<What>(act: {
  request: (id: number, what: What) => Promise<Answer<unknown>>
  /** the same with `sendLast`: the page is going away and nobody will read the answer */
  leave: (id: number, what: What) => void
  after?: () => void
}) {
  const router = useRouter()
  const [decisions, setDecisions] = useState<ReadonlyMap<number, Decision<What>>>(new Map())
  const [note, setNote] = useState<NoteText>(null)
  const [, start] = useTransition()
  const timers = useRef(new Map<number, { timer: ReturnType<typeof setTimeout>; what: What }>())
  const latest = useRef(act)
  useEffect(() => {
    latest.current = act
  })

  useEffect(() => {
    const all = timers.current
    const flush = () => {
      for (const [id, { timer, what }] of all) {
        clearTimeout(timer)
        latest.current.leave(id, what)
      }
      all.clear()
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  const put = (id: number, decision: Decision<What> | null) =>
    setDecisions((now) => {
      const next = new Map(now)
      if (decision) next.set(id, decision)
      else next.delete(id)
      return next
    })
  const stop = (id: number) => {
    clearTimeout(timers.current.get(id)?.timer)
    timers.current.delete(id)
  }
  const deliver = async (id: number, what: What) => {
    timers.current.delete(id)
    put(id, { what, sent: true })
    const answer = await latest.current.request(id, what)
    if (!answer.ok) {
      put(id, null)
      setNote({ text: answer.error, bad: true })
      return
    }
    latest.current.after?.()
    start(() => router.refresh())
  }

  return {
    decisions,
    note,
    decide: (id: number, what: What) => {
      stop(id)
      setNote(null)
      timers.current.set(id, { what, timer: setTimeout(() => void deliver(id, what), UNDO_MS) })
      put(id, { what, sent: false })
    },
    undo: (id: number) => {
      stop(id)
      put(id, null)
    },
  }
}
