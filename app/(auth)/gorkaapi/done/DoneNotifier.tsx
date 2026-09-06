'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  GORKAAPI_CHANNEL,
  GORKAAPI_STORAGE_KEY,
  type GorkaApiPopupMessage,
} from '@/lib/gorkaapi/types'
import { AuthText } from '../../_components/AuthKit'

/**
 * Hands the verdict to the tab that opened this popup, then gets out of the way.
 *
 * The message goes out twice on purpose. The BroadcastChannel is the real
 * path; the localStorage write is there for browsers without one, and it is
 * removed in the same breath because the opener only needs the `storage` event,
 * never the stored value. Leaving it behind would let a much later reload of
 * the profile page replay an ancient result.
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

  useEffect(() => {
    try {
      const channel = new BroadcastChannel(GORKAAPI_CHANNEL)
      channel.postMessage(message)
      channel.close()
    } catch {
      /* No BroadcastChannel here. The storage write below is the fallback. */
    }

    try {
      window.localStorage.setItem(GORKAAPI_STORAGE_KEY, JSON.stringify(message))
      window.localStorage.removeItem(GORKAAPI_STORAGE_KEY)
    } catch {
      /* Storage disabled. Nothing left to try; the player closes the window. */
    }

    // A window this script did not open cannot be closed by script, and the
    // player may also have promoted the popup to a tab. Either way the call is
    // silently ignored, which is what the delayed message below is for.
    window.close()

    const timer = window.setTimeout(() => setStuck(true), 1500)
    return () => window.clearTimeout(timer)
  }, [message])

  if (!stuck) return null

  return (
    <div className="flex flex-col items-center gap-2">
      <AuthText>Możesz zamknąć to okno.</AuthText>
      <Link
        href={returnTo}
        className="font-ui text-[13px] font-bold text-[var(--gg-pink)] underline decoration-wavy"
      >
        Wróć do gry
      </Link>
    </div>
  )
}
