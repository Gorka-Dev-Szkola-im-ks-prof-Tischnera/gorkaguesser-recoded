'use client'

import { useEffect, useState } from 'react'
import {
  GORKAAPI_CHANNEL,
  GORKAAPI_STORAGE_KEY,
  type GorkaApiPopupMessage,
  type GorkaApiStoredResult,
} from '@/lib/gorkaapi/types'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { Ways } from '@/features/states/DeadEnd'

/**
 * Hands the verdict to the tab that opened this popup, then gets out of the way.
 *
 * The message goes out twice on purpose. The BroadcastChannel is the real path;
 * the localStorage write covers browsers without one and, just as often, an
 * opener that had one but was asleep when it arrived. A tab in the background
 * can be frozen for the whole flow, and neither a channel message nor a storage
 * event reaches a frozen tab, so the value is left in place rather than removed
 * a line later: the opener reads it when the player looks at that tab again.
 * `at` is what keeps it from being replayed. The opener drops anything older
 * than one attempt and clears it as it reads, so a result cannot outlive the
 * run it belongs to.
 *
 * Both APIs throw outright in some privacy modes rather than being absent, so
 * each one is wrapped: a browser that refuses to deliver the message must still
 * show the player the way back instead of a blank card.
 */
export function DoneNotifier({
  message,
  returnTo,
}: {
  message: GorkaApiPopupMessage
  returnTo: string
}) {
  const [stuck, setStuck] = useState(false)
  // Why it failed stands on this very screen, so the window waits until it has been read. Whoever pressed "cancel" knows why.
  const stays = message.status === 'error' && message.code !== 'access_denied'

  useEffect(() => {
    try {
      const channel = new BroadcastChannel(GORKAAPI_CHANNEL)
      channel.postMessage(message)
      channel.close()
    } catch {
      /* No BroadcastChannel here. The storage write below is the fallback. */
    }

    try {
      const stored: GorkaApiStoredResult = { ...message, at: Date.now() }
      window.localStorage.setItem(GORKAAPI_STORAGE_KEY, JSON.stringify(stored))
    } catch {
      /* Storage disabled. Nothing left to try; the player closes the window. */
    }

    if (stays) return

    // A window this script did not open cannot be closed by script, and the
    // player may also have promoted the popup to a tab. Either way the call is
    // silently ignored, which is what the delayed message below is for.
    window.close()

    const timer = window.setTimeout(() => setStuck(true), 1500)
    return () => window.clearTimeout(timer)
  }, [message, stays])

  if (stays && !stuck) {
    return (
      <Ways>
        <Btn tone="y" onClick={() => { window.close(); window.setTimeout(() => setStuck(true), 300) }}>Zamknij okno</Btn>
      </Ways>
    )
  }
  if (!stuck) return null

  return (
    <>
      <p className="synote" role="status">Okno się nie zamknęło? Możesz zamknąć je sam albo grać dalej tutaj.</p>
      <Ways><BtnLink tone="y" href={returnTo}>Wróć do gry</BtnLink></Ways>
    </>
  )
}
