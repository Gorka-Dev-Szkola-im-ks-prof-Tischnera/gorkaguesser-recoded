'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { sfx } from '@/lib/redesign/sfx'
import { NOTICE_IDS, offNow, offOnServer, onOff, putOff, type NoticeId } from './noticesOff'

/** How long "połączone" stands before the next notice. */
const LINKED_MS = 2600

/** One thing this player has not done yet, the most urgent first. What has been put away waits, and `steps` counts what this visit has to say. */
export function useNotice(school: boolean, back: boolean) {
  const player = usePlayer()
  const [done, ...off] = useSyncExternalStore(onOff, offNow, offOnServer).split(',')
  const [linked, setLinked] = useState(back && !!player?.schoolAccount)
  const locked = player?.verifyDaysLeft === 0
  const due: Record<NoticeId, boolean> = {
    mail: !!player && player.verifyDaysLeft !== null,
    api: !!player && school && !player.schoolAccount,
    class: !!player && !player.clan,
  }
  const left = NOTICE_IDS.filter((id) => due[id] && (!off.includes(id) || (id === 'mail' && locked)))
  return { id: left[0] ?? null, daysLeft: player?.verifyDaysLeft ?? 0, linked, setLinked, step: Number(done) + 1, steps: Number(done) + left.length }
}

const mailNote = (days: number) => (days === 0 ? 'Okres próbny minął. Bez tego nie zagrasz' : `${days === 1 ? 'Został 1 dzień' : `Zostały ${days} dni`}. Bez tego konto wygaśnie`)

/** The strip under the bar on a phone, on the bar on a computer. */
export function Notice({ notice: { id, daysLeft, linked, setLinked, step, steps }, back }: { notice: ReturnType<typeof useNotice>; /** this tab has just been to GorkaAPI and it worked */ back: boolean }) {
  const router = useRouter()
  const { pending, start, cancel } = useGorkaApiPopup({
    intent: 'link',
    returnTo: '/home?konto=szkolne',
    onResult: ({ status, code }) => {
      if (status !== 'ok') return void say(gorkaApiErrorMessage(code), { bad: true, ms: 9000 })
      sfx.play('good')
      setLinked(true)
    },
  })
  useEffect(() => {
    if (!linked) return
    const t = window.setTimeout(() => {
      setLinked(false)
      if (back) return window.history.replaceState(null, '', '/home')
      putOff('api', false)
      router.refresh()
    }, LINKED_MS)
    return () => window.clearTimeout(t)
  }, [linked, back, setLinked, router])

  if (linked) return <Strip look="l" icon="ic-check" title="Konto połączone ze szkolnym!" note="Następnym razem wejdziesz jednym kliknięciem" />
  if (!id) return null
  const later = id === 'mail' && daysLeft === 0 ? undefined : () => { cancel(); putOff(id, true) }
  const pip = steps > 1 ? `${step} z ${steps}` : ''
  if (id === 'mail') return <Strip look="y" icon="i-alert" title="Potwierdź e-mail" note={mailNote(daysLeft)} pip={pip} onLater={later}><Link className="nagb" href="/verify-required">Potwierdź</Link></Strip>
  if (id === 'class') return <Strip look="l" icon="ic-fist" title="Dołącz do swojej klasy" note="Twoje gry zaczną liczyć się dla klasy" pip={pip} onLater={later}><Link className="nagb" href="/klasy">Wybierz</Link></Strip>
  return pending
    ? <Strip look="c" icon="j-gm" title="Czekam na GorkaAPI…" note="Dokończ logowanie w okienku" pip={pip} onLater={later}><button type="button" className="nagb" onClick={cancel}>Anuluj</button></Strip>
    : <Strip look="c" icon="j-gm" title="Połącz konto szkolne" note="Następnym razem wejdziesz jednym kliknięciem" pip={pip} onLater={later}><button type="button" className="nagb" onClick={start}>Połącz</button></Strip>
}

function Strip({ look, icon, title, note, pip, onLater, children }: { look: string; icon: string; title: string; note: string; pip?: string; /** left out when it cannot wait */ onLater?: () => void; children?: ReactNode }) {
  return (
    <div className={`nag plnag ${look}`} role="status">
      <span aria-hidden className="nagi"><span className={`ic ${icon}`} /></span>
      <span className="gg-grow"><b style={{ '--n': title.length } as CSSProperties}>{title}</b><small>{note}</small></span>
      {children}
      {onLater && <button type="button" className="nagx" aria-label={`Później: ${title}`} onClick={onLater}><span aria-hidden>X</span></button>}
      {pip && <span aria-hidden className="nagp">{pip}</span>}
    </div>
  )
}
