'use client'

import { useEffect, useState } from 'react'
import { syncVersusState } from '@/features/versus/versusSocket'
import type { PodiumEntry } from '@/features/versus/versusTypes'

/** The server waits a second and a half for the payouts before it sends the podium; what took longer is in its `sync_state` a moment later. */
const ASK_AFTER_MS = [2500, 6000]

/**
 * Your own row of the podium, with what the match paid. When the payout did not make it into the podium (the row has no pass step, which every
 * paid one has while a season runs), it is asked for again, twice at most.
 */
export function useLateAwards(own: PodiumEntry | undefined, paid: boolean): PodiumEntry | undefined {
  const [late, setLate] = useState<PodiumEntry | null>(null)
  const waiting = Boolean(own && paid && !own.pass && !late?.pass)
  const name = own?.username
  useEffect(() => {
    if (!waiting) return
    let on = true
    const timers = ASK_AFTER_MS.map((ms) => setTimeout(() => {
      void syncVersusState().then((s) => {
        const row = s?.finished?.results.find((r) => r.username === name)
        if (on && row) setLate(row)
      })
    }, ms))
    return () => {
      on = false
      timers.forEach(clearTimeout)
    }
  }, [waiting, name])
  return late ?? own
}
