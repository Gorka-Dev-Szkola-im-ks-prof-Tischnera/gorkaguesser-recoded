'use client'

import Link from 'next/link'
import { GGButton, GGIcon } from '@/components/gg'

/**
 * Guests browse the whole shop (rotation, prices, rarity, the try-on), but
 * every action funnels into one sign-in CTA instead of a request that would
 * only come back 401.
 */
export const LOGIN_HREF = '/login?callbackUrl=/shop'

export function GuestBuyCTA({ label = 'Zaloguj się, aby kupić', className = '' }: { label?: string; className?: string }) {
  return (
    <GGButton as={Link} href={LOGIN_HREF} size="sm" className={`min-h-[44px] no-underline ${className}`}>
      <GGIcon group="object" name="lock" size={16} />
      {label}
    </GGButton>
  )
}
