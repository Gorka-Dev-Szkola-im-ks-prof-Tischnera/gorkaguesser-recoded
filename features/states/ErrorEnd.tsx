'use client'

import { useEffect, useTransition } from 'react'
import Link from 'next/link'
import { say } from '@/components/redesign/app/say'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { DeadEnd, Ways } from './DeadEnd'
import { digestOf } from './digest'

/** When somebody last pressed "Spróbuj jeszcze raz". A try that fails puts a new one of these screens here, which then says so. */
let triedAt = 0
const SAME_TRY_MS = 60_000

/**
 * What error.tsx shows in every route group: a page fell over while it was made. `retry` fetches and renders it again.
 * Nothing tries by itself, because a server in trouble does not need the whole school knocking on a timer.
 */
export function ErrorEnd({ error, retry }: { error: unknown; retry: () => void }) {
  const [busy, startTrying] = useTransition()
  const digest = digestOf(error)

  useEffect(() => {
    console.error(error)
    if (Date.now() - triedAt < SAME_TRY_MS) say('Dalej nie działa. Spróbuj za chwilę.', { bad: true })
    triedAt = 0
  }, [error])

  const again = () => {
    if (busy) return
    triedAt = Date.now()
    startTrying(retry)
  }

  return (
    <DeadEnd arrive icon="i-alert" words={['UPS!']} max={[130, 180]} label="Błąd po naszej stronie" tape="To nasza wina, nie Twoja" text="Coś się wysypało po naszej stronie. Twoje punkty i przedmioty są bezpieczne.">
      <Ways>
        <Btn tone="y" aria-busy={busy} onClick={again}>{busy ? 'Próbuję…' : 'Spróbuj jeszcze raz'}</Btn>
        <BtnLink tone="c" href="/home">Wróć do menu</BtnLink>
      </Ways>
      <small className="synote">
        {digest ? <>Kod błędu <b className="wp11-code">{digest}</b> · podaj ten kod, jeśli piszesz do nas przez <Link href="/contact">Kontakt</Link>.</> : <>Błąd wraca? Napisz do nas przez <Link href="/contact">Kontakt</Link>.</>}
      </small>
    </DeadEnd>
  )
}
