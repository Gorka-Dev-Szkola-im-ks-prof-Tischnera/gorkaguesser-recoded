'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { PuzzleData, PuzzleDay } from '@/features/admin/load/puzzle'
import { Ask, Note, Pill, Table } from '@/features/admin/parts'
import { send, type Answer } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { longDay } from '@/features/admin/when'
import { count } from '@/features/admin/words'

/** Days that "tydzień do przodu" adds to today. */
const WEEK = 7
/** Noon is the same day in Warsaw and in UTC. */
const noon = (date: string) => `${date}T12:00:00Z`

/**
 * The generator picks the photo from the date and cuts the most varied square out of it. Now and then that is still a piece of plain wall, and
 * a night can be missed, so somebody has to be able to cut a day again, or a week ahead, without a shell.
 */
export function PuzzleDays({ data }: { data: PuzzleData }) {
  const { today, days } = data
  const { busy, note, run } = useDo()
  const [log, setLog] = useState('')
  const [asking, setAsking] = useState<string | null>(null)
  const now = days.find((d) => d.date === today && d.ready)
  const name = (date: string) => longDay(noon(date), noon(today))

  const cut = (what: string, body: { date: string; ahead?: number; force?: boolean }) => run(what, async (): Promise<Answer<{ output: string }>> => {
    setLog('')
    const answer = await send<{ output: string }>('/api/admin/puzzle', 'POST', body)
    if (answer.ok) {
      setLog(answer.data.output)
      return answer
    }
    // The generator's own words come with the refusal.
    const { output } = (answer.said ?? {}) as { output?: string }
    setLog(output ?? '')
    return output ? { ...answer, error: 'Generator nie dał rady. Powód jest w dzienniku niżej.' } : answer
  }, 'Gotowe.')
  const again = async (day: PuzzleDay) => {
    await cut(day.date, { date: day.date, force: true })
    setAsking(null)
  }

  return (
    <>
      <section className="panel" aria-label="Dziś">
        <h3>{now ? `Na dziś: ${now.place}, ${now.floor}` : 'Na dziś nie ma jeszcze puzzli'}</h3>
        <p>{now ? `Podejścia: ${count(now.attempts)}.` : 'Wygeneruj je, zanim ktoś wejdzie na stronę z puzzlami.'}</p>
        <div className="row2 wp13-gap">
          {(!now || now.old) && <button type="button" className="b" disabled={busy !== null} onClick={() => void cut('today', { date: today })}>{busy === 'today' ? 'Generuję…' : 'Wygeneruj na dziś'}</button>}
          <button type="button" className="b g" disabled={busy !== null} onClick={() => void cut('week', { date: today, ahead: WEEK })}>{busy === 'week' ? 'Generuję…' : 'Zbuduj tydzień do przodu'}</button>
        </div>
        <Note note={note} />
        {log && <details className="grp" open><summary>Dziennik generatora</summary><pre className="wp13-log" tabIndex={0}>{log}</pre></details>}
      </section>

      <h2 className="h2 wp13-below">Ostatnie dni</h2>
      <Table cols="1.1fr 2fr .7fr 110px" head={['Dzień', 'Zdjęcie', <span key="n" className="num">Podejścia</span>, '']} empty={!days.length && 'Nic jeszcze nie wygenerowano.'}>
        {days.map((d) => (
          <div key={d.date} className={`tr ${d.date === today ? 'sel' : ''}`}>
            <span><b>{name(d.date)}</b>{d.date === today && <> <Pill tone="w2">dziś</Pill></>}</span>
            <span>{d.place}, {d.floor}{d.old && <> <Pill>stary krój</Pill></>}</span>
            <span className="num" data-l="Podejścia">{count(d.attempts)}</span>
            <span className="row2"><button type="button" className="b g s" aria-label={`Wygeneruj jeszcze raz: ${name(d.date)}`} aria-expanded={asking === d.date} disabled={busy !== null} onClick={() => setAsking(asking === d.date ? null : d.date)}>Jeszcze raz</button></span>
            {asking === d.date && (
              <Ask
                text={`Wygenerować puzzle na ${name(d.date)} jeszcze raz? ${d.attempts ? `Podejścia zostają (${count(d.attempts)}) i kto już rozwiązał, zachowuje wynik. Kto właśnie układa, może stracić ułożone kawałki.` : 'Nikt ich jeszcze nie układał.'}`}
                yes={busy === d.date ? 'Generuję…' : 'Wygeneruj jeszcze raz'}
                busy={busy !== null}
                onYes={() => void again(d)}
                onNo={() => setAsking(null)}
              />
            )}
          </div>
        ))}
      </Table>
      <p className="wp13-lead wp13-below">
        Zdjęcie wynika z daty i z listy aktywnych panoram z pinezką, więc „Jeszcze raz” da to samo, dopóki ta lista się nie zmieni. Gdy zdjęcie się nie
        nadaje, schowaj je w <Link href="/admin?tab=lokalizacje">Lokalizacjach</Link> i dopiero wtedy wygeneruj dzień jeszcze raz.
        {days.some((d) => d.old) && ' „Stary krój” to dzień wycięty starszą wersją generatora: nocny przebieg odbuduje go sam, o ile nikt go jeszcze nie grał.'}
      </p>
    </>
  )
}
