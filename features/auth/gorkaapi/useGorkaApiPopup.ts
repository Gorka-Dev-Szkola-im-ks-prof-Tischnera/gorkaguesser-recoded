'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { GorkaApiIntent } from '@/lib/gorkaapi/types'
import { clearStoredReferral, readStoredReferral } from '../referralCode'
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
  /** `register` opens GorkaAPI on its sign-up screen. */
  screen?: 'register'
  /**
   * The referral code to carry through a sign-up. Omitted on a login: the code
   * an invite page stored in this browser (features/auth/referralCode.ts) is
   * used instead, so an invite still counts when the player signs up from
   * /login rather than from the invite itself.
   */
  referralCode?: string | null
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

    const { intent, returnTo, screen } = optionsRef.current
    // A synchronous localStorage read, so the user gesture is still on the
    // stack when `openGorkaApiPopup` calls `window.open`.
    const referralCode =
      intent === 'login' ? (optionsRef.current.referralCode ?? readStoredReferral()) : null
    const handle = openGorkaApiPopup({ intent, returnTo, screen, referralCode })
    setPending(true)

    // A null handle means there is no popup to wait for and this tab is already
    // navigating to the provider: either a phone, where the flow always takes
    // the tab, or a blocked popup. Staying pending is right either way, because
    // the button must not spring back to life during the unload.
    if (!handle) return

    handleRef.current = handle
    void handle.result.then((result) => {
      handleRef.current = null
      // Signed in: the invite has done its job (credited on a new account, or
      // irrelevant to an existing one), so it stops riding along on later
      // logins from this browser.
      if (result?.status === 'ok' && intent === 'login') clearStoredReferral()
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
