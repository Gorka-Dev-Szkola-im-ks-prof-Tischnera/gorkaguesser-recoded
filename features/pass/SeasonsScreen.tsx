'use client'

import { useState } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { GorkaButton } from '@/components/redesign/app/GorkaButton'
import { usePlayer } from '@/components/redesign/app/player'
import { BtnLink, Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import type { SeasonCard } from '@/lib/apiTypes'
import { plural } from '@/lib/mapCoverage'
import { SeasonEverywhere } from './SeasonEverywhere'
import { SeasonItems } from './SeasonItems'
import { SeasonReset } from './SeasonReset'
import { dayOf, daysLeftText, lastDayOf } from './words'

/** /sezony: what a player did in each season, what the end of one takes and what stays, and the things that will not be sold again. */
export function SeasonsScreen({ seasons, things }: { seasons: SeasonCard[]; /** how many things lie in the backpack */ things: number }) {
  const { phone } = useLayout()
  const [picked, setPicked] = useState(0)
  const season = seasons[picked] ?? seasons[0]

  // With one season there is nothing to pick.
  const chips = seasons.length > 1 && (
    <div className="chips" role="group" aria-label="Sezon">
      {seasons.map((s, k) => (
        <span key={s.id} className={`chw ${s.id === season.id ? 'on' : ''}`}>
          <button type="button" className="chip" aria-pressed={s.id === season.id} onClick={() => setPicked(k)}>{s.name}<i>{s.live ? 'trwa' : 'zakończony'}</i></button>
        </span>
      ))}
    </div>
  )

  return (
    <AppPage name="Sezony" title="SEZONY" icon="ic-star" tape="Poziomy od nowa, rzeczy zostają" look="pass" max={[66, 96]}>
      {phone && chips ? <div className="stick">{chips}</div> : chips}
      <div className="wp5-two">
        <div>
          {season && <MySeason season={season} />}
          <SeasonReset live={seasons.find((s) => s.live) ?? null} things={things} />
        </div>
        <div>
          {season && <SeasonItems key={season.id} season={season} />}
          <SeasonEverywhere season={season ?? null} />
        </div>
      </div>
    </AppPage>
  )
}

function MySeason({ season: s }: { season: SeasonCard }) {
  const player = usePlayer()
  const when = s.live
    ? daysLeftText(s.daysLeft) ?? `Od ${dayOf(s.startsAt)}`
    : `${dayOf(s.startsAt)} do ${s.endsAt ? lastDayOf(s.endsAt) : 'dziś'}`
  const place = s.mine?.rank
  return (
    <section aria-label={player ? 'Twój sezon' : s.label}>
      <Section name={player ? `Twój sezon: ${s.name}` : s.label} note={when} />
      <div className="wp5-card rww">
        <div className="card2 szn">
          {s.mine ? (
            <div className={`sznrow ${s.mine.passLevel ? '' : 'wp5-three'}`}>
              <div className="sznn"><b>{s.mine.level}</b><small>poziom</small></div>
              {/* 0: the archive of an old season did not write it down */}
              {s.mine.passLevel > 0 && <div className="sznn"><b>{s.mine.passLevel}/{s.trackLength}</b><small>karnet</small></div>}
              <div className="sznn"><b>{place ? `#${place}` : 'brak'}</b><small>w rankingu</small></div>
              <div className="sznn"><b>{s.mine.items}</b><small>{plural(s.mine.items, 'przedmiot', 'przedmioty', 'przedmiotów')}</small></div>
            </div>
          ) : (
            <p>{player ? (s.live ? 'W tym sezonie jeszcze nie grasz. Pierwsza gra wpisuje Cię do rankingu.' : 'W tym sezonie Cię nie było.') : `W rankingu ${plural(s.players, 'jest', 'są', 'jest')} ${s.players} ${plural(s.players, 'osoba', 'osoby', 'osób')}. Po zalogowaniu zobaczysz tu swój poziom, karnet i miejsce.`}</p>
          )}
          {!player && <GorkaButton returnTo="/sezony" />}
          <div className="cta">
            <BtnLink tone="y" small href={s.live ? '/leaderboard' : `/leaderboard?season=${s.id}`}>Ranking sezonu</BtnLink>
            {s.live && player && <BtnLink tone="c" small href="/level-rewards">Karnet sezonu</BtnLink>}
          </div>
          <small className="gnote">{s.live ? 'Ranking i karnet liczą się do końca sezonu.' : 'Sezon zamknięty: ranking jest ostateczny.'}</small>
        </div>
      </div>
    </section>
  )
}
