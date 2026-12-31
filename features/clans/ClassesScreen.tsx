'use client'

import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { money } from '@/components/redesign/Island'
import { Btn, BtnLink, Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { Emblem, fitsEmblem } from './Emblem'
import { Givers } from './Givers'
import { Peek } from './Peek'
import { Rewards } from './Rewards'
import type { ClassRow } from './types'
import { useClass, useClasses, type Classes } from './useClasses'
import { people, placeText, pts } from './words'

/** The player's class: its points and place, how far the next reward is, and what they have given it. */
function MyClass({ row, classes }: { row: ClassRow; classes: Classes }) {
  const { mine, rules, clans } = classes
  const next = rules.tierPoints[row.tier]
  const from = row.tier ? rules.tierPoints[row.tier - 1] : 0
  return (
    <div className="card2 klme">
      <div className="klhead">
        <Emblem name={row.name} color={row.color} />
        <div className="gg-grow"><small>{fitsEmblem(row.name) ? 'Twoja klasa' : row.name} · {people(row.members)}</small><b className="klbig">{money(row.points)}<i>pkt</i></b><small>{placeText(row, clans)}</small></div>
      </div>
      <div>
        <div className="pbar"><i style={{ width: `${next ? Math.max(1, ((row.points - from) / (next - from)) * 100) : 100}%` }} /></div>
        <small className="gnote wp9-next">{next ? `Nagroda ${row.tier} z 10 · do następnej ${pts(next - row.points)}` : 'Cały karnet odblokowany'}</small>
      </div>
      <div className="klmy"><div><b>{pts(mine?.myPoints ?? 0)}</b><small>Twój wkład w sezonie</small></div><div><b>{pts(mine?.todayPoints ?? 0)}</b><small>dziś, limit {money(rules.dailyCap)}</small></div></div>
      <BtnLink small wrap={{ alignSelf: 'flex-start' }} href="/game">Graj dla {row.name}</BtnLink>
    </div>
  )
}

const HOW = [
  ['ic-pin', 'Solo', '1 pkt za każde 10 pkt wyniku, do 250 za grę'],
  ['ic-fist', 'Versus', 'tak samo + 40 za wygraną z ludźmi'],
  ['ic-puzzle', 'Puzzle dnia', '60 pkt za ułożenie'],
  ['i-robot', 'Mecz z botem', '30 za wygraną, 10 za resztę'],
] as const

/** /klasy: the player's class with the rewards it opens together, and every class of the school. A look into one of them has its own address. */
export function ClassesScreen() {
  const { phone } = useLayout()
  const { data, failed, load } = useClasses()
  const list = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const mine = data?.clans.find((c) => c.id === data.mine?.clanId)
  // without a class of their own the leader's rewards show what is to be won
  const inside = useClass(mine?.slug ?? data?.clans[0]?.slug ?? null)
  const { detail } = inside
  const looked = data?.clans.find((c) => pathname === `/klasy/${encodeURIComponent(c.slug)}`)

  const peek = looked && data && (
    <Peek
      row={looked} classes={data} onClose={() => window.history.back()}
      onTurn={(to) => window.history.replaceState(null, '', `/klasy/${encodeURIComponent(to.slug)}`)}
      onJoined={async () => {
        window.history.back()
        await load()
      }}
    />
  )
  const most = Math.max(1, data?.clans[0]?.points ?? 1)
  return (
    <AppPage name="Klasy" title="KLASY" icon="ic-fist" look="friends" max={[66, 96]} tape="Cała klasa gra na jedno konto" overlay={peek}>
      {!data && (failed ? (
        <div className="empty" role="alert"><b>Klasy się nie wczytały</b><p>Sprawdź internet i spróbuj jeszcze raz.</p><Btn tone="y" onClick={() => void load()}>Spróbuj ponownie</Btn></div>
      ) : (
        <div className="empty" role="status"><span aria-hidden className="gspin" /><p>Liczę punkty klas…</p></div>
      ))}
      {data && (
        <div className="wp9-classes">
          <div>
            <section aria-label="Twoja klasa">
              <div className="rww wp9-card">
                {mine ? <MyClass row={mine} classes={data} /> : (
                  <div className="card2">
                    <h2>Nie należysz jeszcze do żadnej klasy</h2>
                    <p>{phone ? 'Wybierz swoją z listy.' : 'Wybierz swoją z listy obok.'} Twoje gry zaczną się liczyć od razu.</p>
                    {phone && data.clans.length > 0 && <Btn wrap={{ alignSelf: 'flex-start' }} onClick={() => {
                      list.current?.scrollIntoView({ block: 'start' })
                      list.current?.querySelector('button')?.focus({ preventScroll: true })
                    }}>Wybierz klasę</Btn>}
                  </div>
                )}
              </div>
            </section>
            {detail && detail.rewards.length > 0 && (
              <section aria-label="Nagrody klasy">
                <Section name="10 nagród, wspólnie" note={mine ? `${detail.tier} z 10 odblokowane` : `tak wygląda karnet ${detail.clan.name}`} />
                <Rewards rewards={detail.rewards} points={mine ? detail.total : null} member={!!mine} onClaimed={inside.reload} />
                <p className="hint">{mine && !detail.me.eligible ? `Nagrody odbierzesz, kiedy dasz klasie co najmniej ${pts(detail.me.minContribution)} w tym sezonie. Masz ${money(detail.me.myPoints)}.` : `Nagrody odbiera każdy, kto dał klasie co najmniej ${pts(data.rules.minContribution)} w tym sezonie.${mine ? '' : ' Każda klasa ma inny karnet.'}`}</p>
              </section>
            )}
            {inside.failed && <div className="empty" role="alert"><b>Nagrody się nie wczytały</b><Btn tone="y" small onClick={() => void inside.reload()}>Spróbuj ponownie</Btn></div>}
          </div>
          <div>
            {mine && detail && (
              <section aria-label="Kto najwięcej dał klasie">
                <Section name="Kto najwięcej dał klasie" note={`${mine.name} · sezon`} />
                {detail.top.length ? <Givers people={detail.top} /> : <div className="empty"><b>Nikt jeszcze nie zagrał</b><p>Pierwsza gra dla {mine.name} ustawia ranking.</p></div>}
              </section>
            )}
            <section aria-label="Ranking klas" ref={list}>
              <Section name="Wszystkie klasy" note="kliknij, żeby podejrzeć" />
              <div className="klrows">
                {data.clans.map((c) => (
                  <button key={c.id} type="button" className={`pzrow klc ${c === mine ? 'me' : ''}`} data-sfx="open" onClick={() => window.history.pushState(null, '', `/klasy/${encodeURIComponent(c.slug)}`)}>
                    <i><span className="sr-only">Miejsce </span>{c.rank}</i><Emblem name={c.name} color={c.color} small />
                    <span className="gg-grow"><b>{fitsEmblem(c.name) ? '' : `${c.name} · `}{people(c.members)}</b><span className="klbar"><u style={{ width: `${Math.max(1, (c.points / most) * 100)}%` }} /></span></span>
                    <em>{money(c.points)}<span className="sr-only"> punktów</span></em><u className="klgo" aria-hidden>›</u>
                  </button>
                ))}
              </div>
              {!data.clans.length && <div className="empty"><b>Nie ma jeszcze żadnych klas</b><p>Administrator musi je najpierw dodać.</p></div>}
            </section>
            <section aria-label="Jak klasa zbiera punkty">
              <Section name="Skąd są punkty" note="liczy się każda gra" />
              <div className="klhow">{HOW.map(([icon, name, how]) => <div key={name}><span aria-hidden className={`ic ${icon}`} /><b>{name}</b><small>{how}</small></div>)}</div>
              <p className="hint wp9-end">Maksymalnie {pts(data.rules.dailyCap)} dziennie od jednej osoby. Sezon zeruje punkty wszystkich klas.</p>
            </section>
          </div>
        </div>
      )}
    </AppPage>
  )
}
