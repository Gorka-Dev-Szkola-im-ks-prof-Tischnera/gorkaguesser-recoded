'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { GorkaApiIntent } from '@/lib/gorkaapi/types'
import {
  openGorkaApiPopup,
  type GorkaApiPopupHandle,
  type GorkaApiPopupResult,
} from './openGorkaApiPopup'

/**
 * The React side of the GorkaAPI popup: pending state, a cancel button and a
 * guarantee that nothing is left listening once the component goes away.
 *
 * `start` is deliberately a plain synchronous function. It is meant to be
 * handed straight to `onClick`, because `openGorkaApiPopup` has to call
 * `window.open` while the user gesture is still on the stack.
 */

export interface UseGorkaApiPopupOptions {
  intent: GorkaApiIntent
  /** Where the full-page fallback lands after a successful flow. */
  returnTo: string
  /** Called once per attempt, unless the attempt was cancelled. */
  onResult: (result: GorkaApiPopupResult) => void
}

export interface GorkaApiPopupController {
  pending: boolean
  start: () => void
  cancel: () => void
}

export function useGorkaApiPopup(options: UseGorkaApiPopupOptions): GorkaApiPopupController {
  const [pending, setPending] = useState(false)
  const handleRef = useRef<GorkaApiPopupHandle | null>(null)
  const mountedRef = useRef(true)

  // The attempt outlives the render that started it, so `start` reads the
  // current options through a ref instead of closing over them. That keeps
  // `start` referentially stable, which matters for a click handler.
  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      handleRef.current?.cancel()
      handleRef.current = null
    }
  }, [])

  const start = useCallback(() => {
    if (handleRef.current) return

    const { intent, returnTo } = optionsRef.current
    const handle = openGorkaApiPopup({ intent, returnTo })
    setPending(true)

    // A null handle means there is no popup to wait for and this tab is already
    // navigating to the provider: either a phone, where the flow always takes
    // the tab, or a blocked popup. Staying pending is right either way, because
    // the button must not spring back to life during the unload.
    if (!handle) return

    handleRef.current = handle
    void handle.result.then((result) => {
      handleRef.current = null
      if (!mountedRef.current) return
      setPending(false)
      if (result) optionsRef.current.onResult(result)
    })
  }, [])

  const cancel = useCallback(() => {
    handleRef.current?.cancel()
    handleRef.current = null
    setPending(false)
  }, [])

  return { pending, start, cancel }
}
