'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName } from '@/components/player/PlayerName'
import { ItemArt } from '@/components/ItemArt'
import { GGCeremony, GGCeremonyDismiss, GGMeta } from '@/components/gg'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { sparkFan } from '@/features/rewards/burstAt'
import type { GiftItem, GiftRecipient } from './types'

/* eslint-disable @next/next/no-img-element -- design art from /public at fixed
   sizes; the optimiser adds a request per sticker for no benefit. */

export type GiftPhase = 'sending' | 'delivered'

/**
 * Floor on how long the parcel is seen rocking, measured from when the ceremony
 * opens — NOT from when the server answers. A fast reply still gets the full
 * beat; a slow one has already spent it and bursts as soon as it lands.
 */
const MIN_ROCK_MS = 850

/**
 * The gift ceremony: a wrapped parcel rocks while the request is in flight,
 * then bursts, and the actual cosmetic pops out of it and lands on the
 * recipient's card.
 *
 * The animation is a reveal, not a negotiation — the charge and the delivery
 * already happened server-side before `phase` ever becomes `delivered`. If the
 * player has reduced motion on, the global media query in `globals.css`
 * collapses every step to its end state and they simply see the result.
 */
export default function GiftCeremony({
  item,
  recipient,
  phase,
  onDone,
}: {
  item: GiftItem
  recipient: Pick<GiftRecipient, 'username' | 'displayName' | 'avatarUrl' | 'cosmetics'>
  phase: GiftPhase
  onDone: () => void
}) {
  // The parcel has to be seen rocking even when the API answers instantly,
  // otherwise the burst reads as a glitch rather than as an event.
  const [burst, setBurst] = useState(false)
  // Stamped in an effect, not during render — `Date.now()` in a render body is
  // impure and the lint rule rightly rejects it.
  const openedAt = useRef<number | null>(null)
  useEffect(() => { openedAt.current = Date.now() }, [])
  useEffect(() => {
    if (phase !== 'delivered') return
    const spent = openedAt.current === null ? 0 : Date.now() - openedAt.current
    const id = setTimeout(() => setBurst(true), Math.max(0, MIN_ROCK_MS - spent))
    return () => clearTimeout(id)
  }, [phase])

  // The same fan `burstAt()` fires, from the same function, so the React and
  // DOM versions of this burst can never drift apart.
  const sparks = useMemo(() => sparkFan(12), [])

  const label = recipient.displayName || recipient.username

  return (
    <GGCeremony
      label="Prezent"
      tone="pink"
      /* The gift flow launches this from inside a GGModal that is still mounted
         at z-250 behind it, so the page-level scrim would be covered. */
      layer="over-modal"
      ariaLabel={burst ? `Podarowano ${item.name}` : 'Wysyłanie prezentu'}
      /* Not until the parcel is open: bailing mid-flight would suggest the gift
         did not go through, and it did. */
      dismissible={burst}
      onDismiss={onDone}
    >
      {/* ── Stage ─────────────────────────────────────────────────────── */}
      <div className="relative mt-3 flex h-[210px] w-full items-center justify-center overflow-visible">
        {/* Shockwave — one hard ring outward at the moment of the burst. */}
        {burst && (
          <span
            aria-hidden
            className="pointer-events-none absolute h-[120px] w-[120px] rounded-full border-[5px] border-[var(--gg-yellow)]"
            style={{ animation: 'gggiftshock 0.7s ease-out forwards' }}
          />
        )}

        {/* Confetti sheet. */}
        {burst && (
          <img
            src={ggArt('confetti')}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute w-[320px] max-w-none"
            style={{ animation: 'gggiftconfetti 0.95s ease-out forwards' }}
          />
        )}

        {/* Sparks flying out along their own vectors. */}
        {burst && sparks.map((s, i) => (
          <img
            key={i}
            src={s.art}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute"
            style={{
              width: s.size,
              ['--gg-spark-x' as string]: `${s.x}px`,
              ['--gg-spark-y' as string]: `${s.y}px`,
              animation: `ggspark 0.9s ease-out ${s.delay}s forwards`,
            }}
          />
        ))}

        {/* The parcel. Rocks, then blows itself apart. */}
        <img
          src={ggIcon('fun', 'gift')}
          alt=""
          aria-hidden
          draggable={false}
          className="absolute w-[150px]"
          style={{
            filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.35))',
            animation: burst
              ? 'gggiftburst 0.5s ease-out forwards'
              : 'gggiftrock 0.72s ease-in-out infinite',
          }}
        />

        {/* What was inside. */}
        {burst && (
          <span
            className="relative flex w-full items-center justify-center px-4"
            style={{ animation: 'gggiftpop 0.55s cubic-bezier(0.2, 1.4, 0.4, 1) 0.22s both' }}
          >
            {/* Full-width well on purpose — a gifted title is its badge, and
                the reveal is the one place there is room to show it whole. */}
            <ItemArt item={item} size={108} />
          </span>
        )}
      </div>

      {/* ── Caption ───────────────────────────────────────────────────── */}
      {!burst ? (
        <>
          <p className="m-0 font-hand text-[24px] text-[var(--gg-pink)]">pakowanie prezentu…</p>
          <GGMeta>DLA {label.toUpperCase()}</GGMeta>
        </>
      ) : (
        <>
          <span
            className="relative -mt-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1 font-display text-[15px] uppercase tracking-[2px] text-[#141118] shadow-[3px_3px_0_var(--gg-shadow)]"
            style={{ animation: 'gggiftstamp 0.45s ease-out 0.5s both' }}
          >
            Dostarczono
          </span>
          <p
            className="m-0 text-center font-display text-[19px] uppercase leading-tight tracking-[1px] text-[var(--gg-ink)]"
            style={{ animation: 'ggslideup 0.35s ease-out 0.4s both' }}
          >
            {item.name}
          </p>

          {/* Who it went to. */}
          <div
            className="flex w-full items-center gap-3 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-3 py-2.5 shadow-[3px_4px_0_var(--gg-shadow)]"
            style={{ animation: 'ggslideup 0.35s ease-out 0.55s both' }}
          >
            <span className="flex-none">
              <UserAvatar avatarUrl={recipient.avatarUrl} username={recipient.username} size={40} frameEffect={recipient.cosmetics?.frameEffect ?? null} />
            </span>
            <div className="min-w-0 flex-1">
              <GGMeta className="text-[11px]">POWĘDROWAŁO DO</GGMeta>
              <p className="m-0 font-ui text-sm font-bold text-[var(--gg-ink)]">
                <PlayerName name={label} nameEffect={recipient.cosmetics?.nameEffect} fontName={recipient.cosmetics?.fontName} />
              </p>
            </div>
            <Image
              src={ggIcon('fun', 'checkmark')}
              alt=""
              aria-hidden
              width={26}
              height={26}
              className="flex-none"
              unoptimized
            />
          </div>

          <GGCeremonyDismiss
            onClick={onDone}
            style={{ animation: 'ggslideup 0.3s ease-out 0.7s both' }}
          >
            Super
          </GGCeremonyDismiss>
        </>
      )}
    </GGCeremony>
  )
}
