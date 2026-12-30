'use client'

import { useEffect, useState } from 'react'
import { send, type Answer } from './send'

/** Data a part of a tab asks for by itself. `null` as the address asks for nothing. */
export function useGet<T>(url: string | null) {
  const [got, setGot] = useState<{ url: string | null; answer: Answer<T> | null }>({ url: null, answer: null })
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!url) return
    let on = true
    void send<T>(url).then((answer) => {
      if (on) setGot({ url, answer })
    })
    return () => {
      on = false
    }
  }, [url, round])

  const answer = got.url === url ? got.answer : null
  return {
    data: answer?.ok ? answer.data : null,
    error: answer && !answer.ok ? answer.error : null,
    /** Ask again. `quiet` keeps what is on the screen until the answer comes. */
    reload: (quiet = false) => {
      if (!quiet) setGot({ url: null, answer: null })
      setRound((n) => n + 1)
    },
    /** What a change answered with, in place of asking again. */
    put: (data: T) => setGot({ url, answer: { ok: true, data } }),
  }
}
