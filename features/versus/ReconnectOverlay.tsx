'use client'

import { useEffect, useState } from 'react'
import { ggArt } from '@/lib/ggAssets'
import { CARD, GHOST_BTN } from '@/features/versus/versusTheme'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

/** How long the overlay waits before it offers a way out. */
const GIVE_UP_AFTER_MS = 10_000

/**
 * Shown while the socket is down. The seat is held on the server for 45 s
 * (3 min for a player alone in a lobby), so this no longer throws anyone out
 * by itself: it waits, and after a few seconds offers the room list for
 * someone who would rather not.
 *
 * `fixed` covers the page; the playing screen passes `absolute` because it
 * is already a fixed full-screen layer.
 */
export function ReconnectOverlay({
  onGiveUp,
  position = 'fixed',
}: {
  onGiveUp?: () => void
  position?: 'fixed' | 'absolute'
}) {
  const [offerExit, setOfferExit] = useState(false)

  useEffect(() => {
    const id = setTimeout(() => setOfferExit(true), GIVE_UP_AFTER_MS)
    return () => clearTimeout(id)
  }, [])

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label="Utracono połączenie"
      className={`${position} inset-0 z-[200] flex items-center justify-center bg-[rgb(11_7_19_/_0.8)]`}
    >
      <div className={`flex max-w-[320px] flex-col items-center gap-2 px-8 py-6 text-center ${CARD} -rotate-1`}>
        <img src={ggArt('blobBroken')} alt="" aria-hidden draggable={false} className="w-16" />
        <div className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-pink)]">Utracono połączenie</div>
        <span className="gg-meta">Łączę ponownie. Twoje miejsce w pokoju czeka.</span>
        {offerExit && onGiveUp && (
          <button type="button" onClick={onGiveUp} className={`${GHOST_BTN} mt-2 bg-[var(--gg-paper)] px-3.5 py-2`}>
            Wróć do listy pokoi
          </button>
        )}
      </div>
    </div>
  )
}
