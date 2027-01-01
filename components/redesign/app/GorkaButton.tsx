'use client'

/* eslint-disable @next/next/no-img-element -- a 40 px avatar */
import { useState } from 'react'
import { enter } from '@/features/auth/gorkaapi/enter'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import type { GorkaApiIntent } from '@/lib/gorkaapi/types'
import { sfx } from '@/lib/redesign/sfx'
import { faceOf } from '@/lib/redesign/faces'
import { say } from './say'

/**
 * Signing in with GorkaAPI, the same on every screen: press, wait for its window, "Siema", and `returnTo` opens by itself. "Anuluj" goes
 * back at once.
 * On a phone the whole tab goes to GorkaAPI and comes back to `returnTo`, so "wait" is the last thing seen here.
 */
export function GorkaButton({
  text = 'Zaloguj szkolnym kontem',
  note = 'GorkaAPI · Twój szkolny mail',
  intent = 'login',
  returnTo = '/home',
  screen,
  referralCode,
  onDone,
}: {
  text?: string
  note?: string
  intent?: GorkaApiIntent
  returnTo?: string
  screen?: 'register'
  referralCode?: string | null
  /** instead of "Siema" and the way to `returnTo` */
  onDone?: () => void
}) {
  const [who, setWho] = useState<{ name: string; avatarUrl: string | null } | null>(null)
  const { pending, start, cancel } = useGorkaApiPopup({
    intent,
    returnTo,
    screen,
    referralCode,
    onResult: (result) => {
      if (result.status !== 'ok') {
        say(gorkaApiErrorMessage(result.code), { bad: true, ms: 9000 })
        return
      }
      sfx.play('friend')
      if (onDone) return onDone()
      setWho({ name: '', avatarUrl: null })
      fetch('/api/profile', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((p) => p && setWho({ name: String(p.displayName || p.username || ''), avatarUrl: p.avatarUrl ?? null }))
        .catch(() => {})
      enter(returnTo)
    },
  })

  if (who) {
    return (
      <div className="gapiw">
        {/* a full load, not a client one: every number on the next page belongs to somebody else now */}
        <a className="gapi in" href={returnTo}>
          <img className="face" src={faceOf(who.avatarUrl, who.name)} alt="" />
          <span><b>{who.name ? `Siema, ${who.name}!` : 'Siema!'}</b><small>Zalogowano. Wejdź do gry</small></span>
        </a>
      </div>
    )
  }
  if (pending) {
    return (
      <div className="gapiw">
        <div className="gapi wait" role="status"><span aria-hidden className="gspin" /><span><b>Czekam na GorkaAPI…</b><small>Dokończ logowanie w okienku</small></span></div>
        <button type="button" className="lnk" onClick={cancel} style={{ alignSelf: 'center', marginTop: 4 }}>Anuluj</button>
      </div>
    )
  }
  return (
    <div className="gapiw">
      <button type="button" className="gapi" onClick={start}><span aria-hidden className="ic j-gm" /><span><b>{text}</b><small>{note}</small></span></button>
    </div>
  )
}
