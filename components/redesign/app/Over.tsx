'use client'

import type { CSSProperties, ReactNode } from 'react'
import { useLayout } from '../useLayout'

/**
 * What lies over every page, whichever page it is: the tape with a message, the sheet for guests, a challenge from a friend, a chest.
 * Higher numbers are nearer. Everything a page opens by itself goes into the page's own `overlay` instead.
 */
export const LAYER = {
  /** "wróć do pokoju" */
  dock: 40,
  /** a chest, a gift, a new level */
  ceremony: 80,
  /** coins on their way to the purse */
  flight: 85,
  /** why this needs an account */
  guest: 90,
  /** challenges and invites */
  people: 95,
  say: 100,
  cookies: 110,
} as const

/** The root such a thing needs: outside the page it has no `.gg`, no zoom and no padding for the notch of its own. Clicks fall through where it is empty. */
export function Over({ layer, children, cls = '', solid }: { layer: keyof typeof LAYER; children: ReactNode; cls?: string; /** catches clicks everywhere: a full cover */ solid?: boolean }) {
  const { phone, scale, safe } = useLayout()
  return (
    <div className={`gg pg ${phone ? 'ph' : 'dt'} ${cls}`} style={{ position: 'fixed', inset: 0, zIndex: LAYER[layer], overflow: 'clip', pointerEvents: solid ? undefined : 'none', color: '#fff8ec', fontFamily: 'var(--font-pakenham), var(--font-space-grotesk), system-ui, sans-serif' }}>
      <div style={{ '--safe-t': `${safe.top}px`, '--safe-b': `${safe.bottom}px`, position: 'relative', width: '100%', height: '100%', zoom: scale } as CSSProperties}>{children}</div>
    </div>
  )
}
