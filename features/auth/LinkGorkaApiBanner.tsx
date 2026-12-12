'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { ggArt } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import { GorkaApiButton } from './gorkaapi/GorkaApiButton'
import { gorkaApiErrorMessage } from './gorkaapi/messages'
import type { GorkaApiPopupResult } from './gorkaapi/openGorkaApiPopup'
import type { GorkaApiLinkView } from '@/lib/gorkaapi/types'
import { LINK_BANNER_DISMISS_DAYS, LINK_BANNER_DISMISS_KEY } from './linkBannerKey'
import './linkBanner.css'

/**
 * "Połącz z GorkaAPI": a nudge for a signed-in player whose account is not
 * linked to a school account yet, which in practice means an old password
 * account. Linking turns their next login into one click and is the fix for
 * the `email_taken` dead end, so it is worth asking for, but not every day:
 * "Nie teraz" hides it for a week in this browser.
 *
 * Mounting:
 *   - With `linked` and `enabled` given (the profile page already knows
 *     both), it renders from those.
 *   - Without them it asks GET /api/profile/gorkaapi once. That answers 401
 *     for a guest and 503 when GorkaAPI is not configured, and the banner
 *     stays hidden for both, so it is safe to drop on any (app) page. Mount it
 *     for signed-in players only all the same, to spare guests the request.
 *
 * Renders nothing on the server and until it knows the answer, so it never
 * flashes in and back out again.
 */

const DISMISS_KEY = LINK_BANNER_DISMISS_KEY
const DISMISS_EVENT = 'gg-link-banner'
const DISMISS_MS = LINK_BANNER_DISMISS_DAYS * 24 * 60 * 60 * 1000

function dismissedNow(): boolean {
  try {
    const until = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0)
    return Number.isFinite(until) && until > Date.now()
  } catch {
    return false
  }
}

function subscribeDismissed(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === DISMISS_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(DISMISS_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(DISMISS_EVENT, onChange)
  }
}

/** Hidden on the server: nothing to show until the browser has been asked. */
const dismissedOnServer = () => true

function dismissForAWeek() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_MS))
  } catch {
    /* Storage disabled: it hides for this page view and comes back next time. */
  }
  window.dispatchEvent(new Event(DISMISS_EVENT))
}

export interface LinkGorkaApiBannerProps {
  /** Whether the account already has a GorkaAPI link. Omit to fetch it. */
  linked?: boolean
  /** Whether GorkaAPI is configured on this deploy. Omit to fetch it. */
  enabled?: boolean
  /** Where the full-page flow (phones, blocked popups) comes back to. */
  returnTo?: string
  /** Called after a successful link, e.g. to refresh the profile section. */
  onLinked?: () => void
  className?: string
}

export function LinkGorkaApiBanner({
  linked,
  enabled,
  returnTo,
  onLinked,
  className,
}: LinkGorkaApiBannerProps) {
  const dismissed = useSyncExternalStore(subscribeDismissed, dismissedNow, dismissedOnServer)
  const known = linked !== undefined && enabled !== undefined
  const [fetched, setFetched] = useState<{ enabled: boolean; linked: boolean } | null>(null)
  const [hiddenAfterLink, setHiddenAfterLink] = useState(false)
  // Hidden while the browser is in a dismissal week, so the request is not
  // made just to be thrown away.
  const shouldFetch = !known && !dismissed

  useEffect(() => {
    if (!shouldFetch) return
    let cancelled = false
    fetch('/api/profile/gorkaapi', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return { enabled: false, linked: true }
        const view = (await res.json()) as { enabled: boolean; link: GorkaApiLinkView | null }
        return { enabled: view.enabled, linked: view.link !== null }
      })
      .catch(() => ({ enabled: false, linked: true }))
      .then((state) => {
        if (!cancelled) setFetched(state)
      })
    return () => {
      cancelled = true
    }
  }, [shouldFetch])

  const onResult = useCallback(
    (result: GorkaApiPopupResult) => {
      if (result.status !== 'ok') {
        toast.error(gorkaApiErrorMessage(result.code))
        return
      }
      toast.success('Konto połączone ze szkolnym! Następnym razem wejdziesz jednym kliknięciem.')
      setHiddenAfterLink(true)
      onLinked?.()
    },
    [onLinked],
  )

  const state = known ? { enabled: enabled!, linked: linked! } : fetched
  if (dismissed || hiddenAfterLink || !state || !state.enabled || state.linked) return null

  const back =
    returnTo ??
    (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/home')

  return (
    <section
      aria-label="Połącz konto ze szkolnym kontem GorkaAPI"
      className={cn(
        'gg-link-banner relative flex flex-col gap-3 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] p-3.5 text-[#141118]',
        'shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_rgb(0_0_0_/_0.45)] -rotate-[0.4deg] sm:flex-row sm:items-center sm:gap-4',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggArt('gorkaApiMark')}
          alt=""
          aria-hidden
          draggable={false}
          className="mt-0.5 h-11 w-11 flex-none -rotate-6 border-[3px] border-[var(--gg-edge)] bg-white shadow-[2px_2px_0_rgb(0_0_0_/_0.35)]"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <strong className="font-display text-[16px] uppercase leading-tight tracking-[0.5px]">
            Połącz ze szkolnym kontem
          </strong>
          <span className="font-ui text-[13px] leading-snug">
            Następnym razem wejdziesz jednym kliknięciem, bez hasła. Postępy, monety i przedmioty
            zostają na miejscu.
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-none sm:flex-nowrap">
        <GorkaApiButton intent="link" returnTo={back} onResult={onResult} label="Połącz z GorkaAPI" />
        <button
          type="button"
          onClick={dismissForAWeek}
          className="mb-2 min-h-11 cursor-pointer border-0 border-b-[3px] border-dashed border-[#141118]/40 bg-transparent px-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[#141118] hover:border-[#141118]"
        >
          Nie teraz
        </button>
      </div>
    </section>
  )
}
