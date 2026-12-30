'use client'

import { useCallback, useState } from 'react'
import type { SeasonData } from './load/season'
import { Note } from './parts'
import { SeasonBackup } from './SeasonBackup'
import { send } from './send'
import StepUpField, { EMPTY_STEP_UP, type StepUpValue } from './StepUpField'
import { STEP_UP_PHRASES } from './stepUpPhrases'
import { tabHref } from './tabs'
import { useDo } from './useDo'
import { longDay } from './when'
import { count, many } from './words'

const daysLeft = (n: number | null) => (n === null ? 'bez daty końca' : n === 0 ? 'kończy się dziś' : `jeszcze ${many(n, 'dzień', 'dni', 'dni')}`)

/** Sezon: how it goes, a copy of everybody's numbers, and ending it before its day. */
export function SeasonTab({ data }: { data: SeasonData }) {
  return (
    <>
      <div className="cards wp13-three">
        <div className="card"><small>Trwa sezon</small><b>{data.name}</b><em>{data.preview ? 'podgląd z ustawień serwera' : daysLeft(data.daysLeft)}</em></div>
        <div className="card"><small>Graczy w sezonie</small><b>{count(data.players.all)}</b><em>{count(data.players.week)} grało w ostatnich 7 dniach</em></div>
        <div className="card"><small>Średni poziom karnetu</small><b>{data.pass.average} / {data.pass.top}</b><em>{many(data.pass.full, 'osoba ma komplet', 'osoby mają komplet', 'osób ma komplet')}</em></div>
      </div>
      <EndSeason data={data} />
      <SeasonBackup />
    </>
  )
}

interface Ended {
  closedName: string
  newName: string
  snapshotCount: number
}

function EndSeason({ data }: { data: SeasonData }) {
  const { busy, note, setNote, run } = useDo()
  const [stepUp, setStepUp] = useState<StepUpValue>(EMPTY_STEP_UP)
  const [round, setRound] = useState(0)
  const type = useCallback((value: StepUpValue) => {
    setStepUp(value)
    setNote(null)
  }, [setNote])

  const end = async () => {
    const { password, phrase } = stepUp
    const ended = await run('end', () => send<Ended>('/api/admin/season-reset', 'POST', { confirm: true, password, phrase }), (r) =>
      `${r.closedName} zakończony. Ruszył ${r.newName}, a w archiwum jest ${many(r.snapshotCount, 'gracz', 'graczy', 'graczy')} z poprzedniego.`)
    if (!ended) return
    setStepUp(EMPTY_STEP_UP)
    setRound(round + 1)
  }

  return (
    <form className="danger" onSubmit={(e) => { e.preventDefault(); if (stepUp.ready) void end() }}>
      <h3>Zakończ sezon i zresetuj</h3>
      <p>
        {data.next
          ? `${data.next.label} rusza sam ${longDay(data.next.startsAt, data.now)} i robi wtedy dokładnie to samo. Klikaj tylko, jeśli ma się zacząć już teraz.`
          : 'Następny sezon nie jest zaplanowany, więc ruszy nowy z kolejnym numerem i bez nagród w karnecie.'}
        {' '}Tego nie da się cofnąć. Reset zrobi dokładnie to:
      </p>
      <ul className="chk">
        <li>poziomy, XP, karnet i punkty sezonu wszystkich graczy wracają na start,</li>
        <li>ranking sezonu zamyka się i trafia do archiwum, z każdym, kto w nim grał,</li>
        <li>przedmioty sezonu znikają ze sklepu i dostają podpis „Zdobyto · {data.name}”, chyba że w Kosmetykach mają włączone „Zostaje po sezonie”,</li>
        <li>przedmioty, monety, klejnoty, znajomi, klasy, odebrane nagrody i statystyki całkowite zostają.</li>
      </ul>
      <div className="wp13-line">
        <StepUpField key={round} always phrase={STEP_UP_PHRASES.seasonReset} value={stepUp} onChange={type} errorId={note?.bad ? 'season-refused' : undefined} returnTo={tabHref('/admin', 'sezon')} />
        <button type="submit" className="b r" disabled={!stepUp.ready || busy !== null}>{busy ? 'Kończę…' : 'Zakończ sezon'}</button>
      </div>
      <Note id="season-refused" note={note} />
    </form>
  )
}
