'use client'

import Link from 'next/link'
import { GGButton, GGIcon } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'

/**
 * Guests browse the whole catalogue — rotation, prices, rarity — but every
 * action (buy / equip / wishlist) funnels into one die-cut CTA instead of
 * firing a request that would only come back 401.
 */
export const LOGIN_HREF = '/login?callbackUrl=/shop'

export function GuestBuyCTA({ label = 'Zaloguj się, aby kupić', className = '' }: { label?: string; className?: string }) {
  return (
    <GGButton as={Link} href={LOGIN_HREF} size="sm" className={`no-underline ${className}`}>
      <GGIcon group="object" name="lock" size={16} />
      {label}
    </GGButton>
  )
}

/** Card-sized twin of the CTA — sits in the price row of a grid tile. */
export function GuestTileCTA() {
  return (
    <Link
      href={LOGIN_HREF}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-[7px] font-display text-[13px] uppercase tracking-[1px] text-white no-underline shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
      style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
    >
      Zaloguj się
    </Link>
  )
}

/** Wishlist heart for guests — a link to the login wall, never a 401. */
export function GuestHeart({ className }: { className: string }) {
  return (
    <Link
      href={LOGIN_HREF}
      onClick={(e) => e.stopPropagation()}
      title="Zaloguj się, aby dodać do listy życzeń"
      aria-label="Zaloguj się, aby dodać do listy życzeń"
      className="cursor-pointer transition-transform duration-150 hover:-rotate-6 hover:scale-110"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ggArt('pixelHeart')} alt="" aria-hidden draggable={false} className={className} />
    </Link>
  )
}
