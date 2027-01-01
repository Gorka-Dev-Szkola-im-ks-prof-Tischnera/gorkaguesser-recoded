'use client'

/* eslint-disable @next/next/no-img-element -- the logo, drawn at a fixed size */
import Link from 'next/link'
import type { ReactNode } from 'react'
import { useConsent } from '@/components/CookieConsent'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'

const DISCORD = 'https://discord.gg/EeStgVSB4R'
/** On a phone lower than this the quiz leaves no room for much more than the school button, which ends at 660 px. */
export const LOW = 780

/** The torn strip with a panorama across the wall. `turn` changes with the picture, so the new one fades in. The quiz says in words what it is. */
function Strip({ src, turn }: { src: string | null; turn: number }) {
  return (
    <div aria-hidden className="wp11-strip">
      <div className={`lband ${turn % 2 ? 'b' : 'a'}`}>
        <i className="sh tornTB" />
        <i className="ed tornTB" />
        <i className={`lpano tornTB ${src ? '' : 'wp11-plan'}`} style={src ? { backgroundImage: `url("${src}")` } : undefined} />
      </div>
    </div>
  )
}

function Logo({ phone }: { phone: boolean }) {
  return (
    <Link href="/home" className={`wp11-logo ${phone ? '' : 'big'}`} aria-label="GórkaGuesser, do gry">
      <img src="/gg/r/brand/logo.webp" alt="" />
    </Link>
  )
}

/**
 * Every screen about signing in: a place from the school on the wall, the logo, one sheet of paper and the small print.
 * On a phone it is one column that scrolls when the window is low. On a computer the paper lies to the right of `wall`.
 */
export function AuthScreen({
  src,
  turn = 0,
  wall,
  up,
  form,
  overlay,
  children,
}: {
  /** the panorama on the strip; without one the floor plan is there */
  src: string | null
  turn?: number
  /** what lies on the strip: the quiz, or the name of the page */
  wall?: ReactNode
  /** on a phone: leaves `wall` out and moves the paper up, for a form with a keyboard under it */
  up?: boolean
  /** the paper holds a form that is taller than usual, so the phone keeps less of the wall above it */
  form?: boolean
  overlay?: ReactNode
  /** on the paper */
  children: ReactNode
}) {
  const { phone, height } = useLayout()
  // The cookie question covers some 200 px at the bottom (components/CookieConsent.tsx). On a low phone there is no room for the wall and
  // for it: the paper moves up, so that the way in stays above it.
  const asking = useConsent() === null
  const high = phone && (up || (asking && height < LOW))
  const links = (
    <nav className="logf" aria-label="Linki">
      <a href={DISCORD} target="_blank" rel="noopener noreferrer">Discord</a>
      {!phone && <Link href="/o-nas">O grze</Link>}
      <Link href="/regulamin">Regulamin</Link>
      <Link href="/privacy">Prywatność</Link>
      {!phone && <Link href="/cookies">Cookies</Link>}
      <Link href="/contact">Kontakt</Link>
    </nav>
  )
  return (
    <Screen cls={`p-me lgn ${high ? 'up' : ''} ${asking ? 'ask' : ''} ${form ? 'wp11-s' : ''}`} tint="me" behind={phone ? undefined : <Strip src={src} turn={turn} />} overlay={overlay}>
      {phone ? (
        <main id="tresc" tabIndex={-1} className="lgsc">
          <Strip src={src} turn={turn} />
          <Logo phone />
          {!high && wall && <div className="lquiz">{wall}</div>}
          <div className="logw"><div className="logc">{children}</div></div>
          {links}
        </main>
      ) : (
        <main id="tresc" tabIndex={-1} className="wp11-desk">
          <Logo phone={false} />
          <div className="logd">
            {wall && <div className="lquiz">{wall}</div>}
            <div className="logw"><div className="logc">{children}</div></div>
          </div>
          {links}
        </main>
      )}
    </Screen>
  )
}
