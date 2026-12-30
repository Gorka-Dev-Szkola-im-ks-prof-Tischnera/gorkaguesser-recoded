'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { call } from '@/features/profile/api'
import type { OwnProfileAnswer } from '@/lib/profileSocialTypes'
import { sfx } from '@/lib/redesign/sfx'
import { Row } from './parts'

const HERE = '/profile?tab=ustawienia'
const NO_PASSWORD = 'Najpierw ustaw hasło, żeby nie stracić dostępu do konta.'
const DAY = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' })

type School = OwnProfileAnswer['gorkaApi']

/**
 * The school account: one click links it, a question comes before it goes away, because linking it again takes a visit to GorkaAPI.
 * This is also the way out of "this school e-mail already has an account": the login never merges two accounts by itself, so the
 * player who is signed in to the old one says so here.
 */
export function SchoolAccount({ school: { enabled, link }, hasPassword, code, onChange }: { school: School; hasPassword: boolean; /** why the login came back without a link: `?gorkaapi=` */ code: string | null; onChange: (school: School) => void }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!code) return
    say(gorkaApiErrorMessage(code), { bad: true, ms: 9000 })
    // said once: a reload must not repeat it
    window.history.replaceState(null, '', HERE)
  }, [code])

  const { pending, start, cancel } = useGorkaApiPopup({
    intent: 'link',
    returnTo: HERE,
    onResult: async (result) => {
      if (result.status !== 'ok') return void say(gorkaApiErrorMessage(result.code), { bad: true })
      sfx.play('good')
      say('Konto szkolne połączone!', { sound: null })
      const answer = await call<School>('GET', '/api/profile/gorkaapi')
      if (answer.ok) onChange(answer.data)
      router.refresh()
    },
  })

  const unlink = async () => {
    if (busy) return
    setBusy(true)
    const answer = await call('DELETE', '/api/profile/gorkaapi')
    setBusy(false)
    setAsking(false)
    // 404: it has been unlinked in another tab
    if (!answer.ok && answer.status !== 404) return void say(answer.status === 409 ? NO_PASSWORD : answer.error, { bad: true })
    onChange({ enabled, link: null })
    say('Odłączone. Teraz wchodzisz nickiem i hasłem.', { sound: 'close' })
    router.refresh()
  }

  if (!enabled && !link) return null
  if (!link) {
    return (
      <Row icon="j-gm" look="gacc" title="Połącz ze szkolnym kontem" hint="Następnym razem wejdziesz jednym kliknięciem, bez hasła. Postępy, monety i przedmioty zostają.">
        {pending
          ? <span className="accw" role="status"><span aria-hidden className="gspin" />Dokończ w okienku GorkaAPI<button type="button" className="lnk" onClick={cancel}>Anuluj</button></span>
          : <button type="button" className="gapib wp6-gapib" onClick={start}><span aria-hidden className="ic j-gm" />Połącz z GorkaAPI</button>}
      </Row>
    )
  }
  const canGo = hasPassword && !asking
  return (
    <Row
      icon="j-gm"
      look="gacc ok"
      title="Konto szkolne połączone"
      hint={[`@${link.username}`, link.class && `klasa ${link.class}`, `od ${DAY.format(new Date(link.linkedAt))}. Wchodzisz jednym kliknięciem.`].filter(Boolean).join(' · ')}
      end={canGo && <button type="button" className="lnk" onClick={() => setAsking(true)}>Odłącz</button>}
    >
      {!hasPassword && <p className="wp6-why">Chcesz odłączyć? {NO_PASSWORD}</p>}
      {asking && (
        <span className="accw" role="group" aria-label="Na pewno odłączyć?">
          Na pewno odłączyć?
          <button type="button" className="lnk" aria-disabled={busy} data-sfx="none" onClick={() => void unlink()}>{busy ? 'Odłączam…' : 'Odłącz'}</button>
          <button type="button" className="lnk" autoFocus onClick={() => setAsking(false)}>Zostaw</button>
        </span>
      )}
    </Row>
  )
}
