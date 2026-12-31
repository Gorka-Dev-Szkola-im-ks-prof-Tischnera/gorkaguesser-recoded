'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import AdSlot from '@/components/ads/AdSlot'
import { AppDock, AppIsland } from '@/components/redesign/app/AppIsland'
import { AppPage } from '@/components/redesign/app/AppPage'
import { openWhy } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Screen } from '@/components/redesign/Screen'
import { Btn, BtnLink, Tape } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import type { MonthInfo } from '@/lib/apiTypes'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'
import type { LeaderboardPayload } from '@/app/(app)/leaderboard/leaderboardData'
import { FindSheet } from '../FindSheet'
import { count, day, lastDay } from '../words'
import { boardOf, columnOf, COLUMNS, type RankQuery } from './boards'
import { MeBar } from './MeBar'
import { LastWinner, MonthPrize } from './Month'
import { Podium } from './Podium'
import { BlankRows, RankRow } from './RankRow'
import { SeasonSheet, type SeasonChoice } from './SeasonSheet'
import { useRanking } from './useRanking'

/** Rows before the ad, when there is one: a list that starts with an ad reads as an ad. */
const BEFORE_AD = 7
const PAGE = 20

/**
 * /leaderboard: the season, the month from zero, and every season that is over. A phone has the podium over the list, a computer next to it
 * with a table that is sorted by its headings. Guests see all of it; only their own place needs an account.
 */
export function Ranking({ first, month, seasons }: { first: { at: string; data: LeaderboardPayload | null }; month: MonthInfo; seasons: SeasonChoice[] }) {
  const { phone } = useLayout()
  const router = useRouter()
  const player = usePlayer()
  const { query, board, waiting, failed, retry, go } = useRanking(first)
  const [sheet, setSheet] = useState<'season' | 'find' | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const seeking = useRef(false)
  const at = board?.at
  const seen = useRef(at)

  const showMe = () => document.querySelector('.p-rank [data-me]')?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  useEffect(() => {
    if (at === undefined || seen.current === at) return
    seen.current = at
    if (seeking.current) showMe()
    else top.current?.scrollIntoView({ block: 'nearest' })
    seeking.current = false
  }, [at])

  const pick = (next: RankQuery) => {
    sfx.play('tab')
    go(next)
  }
  const data = board?.data ?? null
  const findMe = () => {
    const rank = data?.callerEntry?.rank
    if (!rank) return
    const page = Math.ceil(rank / PAGE)
    if (page === query.page && !waiting) return showMe()
    seeking.current = true
    go({ ...query, page })
  }

  /* what the loaded board shows, which for a moment may still be the order before */
  const by = columnOf(board?.query ?? query)
  const columns = COLUMNS[query.kind]
  const users = data?.users ?? []
  const podium = board?.query.page === 1 ? users.slice(0, 3) : []
  const rows = users.slice(podium.length)
  const meId = data?.callerEntry?.id
  const isMonth = query.kind === 'month'
  const now = data?.month ?? month
  const live = seasons.find((s) => s.live)
  const season = query.kind === 'past' ? seasons.find((s) => s.id === query.season) : live
  const seasonName = season?.name ?? 'Sezon'
  const over = board?.query.kind === 'past' ? seasons.find((s) => s.id === board.query.season) : undefined
  const pages = data?.pages ?? 1
  const move = (page: number) => pick({ ...query, page })
  useKeys({
    ArrowLeft: query.page > 1 ? () => move(query.page - 1) : undefined,
    ArrowRight: query.page < pages ? () => move(query.page + 1) : undefined,
  }, !sheet)
  useKeys({ Escape: () => router.push('/home') }, !phone)

  const period = (style?: CSSProperties) => (
    <div className="seg two rper" role="group" aria-label="Okres" style={style}>
      <button type="button" className={isMonth ? '' : 'on'} aria-pressed={!isMonth} onClick={() => pick(boardOf('season'))}>Sezon</button>
      <button type="button" className={isMonth ? 'on' : ''} aria-pressed={isMonth} onClick={() => pick(boardOf('month'))}>{now.name}{now.prize && <span aria-hidden className="ic j-gcoin" />}</button>
    </div>
  )
  const meBar = <MeBar data={data} failed={failed} kind={query.kind} by={by} onFind={findMe} />
  const prize = isMonth && now.prize && <MonthPrize month={now} />
  const stage = podium.length > 0 && <Podium key={board?.at} top={podium} by={by} meId={meId} />
  const row = (entry: (typeof rows)[number], k: number) => <RankRow key={entry.id} entry={entry} columns={columns} by={by} me={entry.id === meId} phone={phone} order={k} />
  const list = failed ? (
    <div className="empty" role="alert">
      <b>Ranking się nie wczytał</b>
      <p>Sprawdź internet i spróbuj jeszcze raz.</p>
      <Btn tone="y" onClick={retry}>Spróbuj ponownie</Btn>
      {query.kind !== 'season' && <button type="button" className="lnk lt" onClick={() => pick(boardOf('season'))}>Pokaż ten sezon</button>}
    </div>
  ) : !data ? (
    <BlankRows from={query.page > 1 ? (query.page - 1) * PAGE + 1 : 4} />
  ) : users.length === 0 ? (
    <div className="empty">
      <b>Tablica czeka</b>
      <p>{isMonth ? 'W tym miesiącu nikt jeszcze nie zagrał.' : 'W tym sezonie nikt jeszcze nie zagrał.'} Pierwsza gra i jesteś na szczycie.</p>
      <BtnLink tone="y" href="/home">Zagraj</BtnLink>
    </div>
  ) : (
    <div key={board?.at} className={waiting ? 'wp9-old' : undefined} aria-busy={waiting}>
      {isMonth && now.last && query.page === 1 && <LastWinner last={now.last} />}
      {over?.endsAt && query.page === 1 && <p className="hint">Sezon trwał od {day(over.startsAt)} do {lastDay(over.endsAt)}</p>}
      {rows.length > 0 && <ol className="rlist ra wp9-ol" start={rows[0].rank}>{rows.slice(0, BEFORE_AD).map(row)}</ol>}
      <AdSlot placement="leaderboard" hasContent={rows.length > 0} className="gad" />
      {rows.length > BEFORE_AD && <ol className="rlist ra wp9-ol wp9-more" start={rows[BEFORE_AD].rank}>{rows.slice(BEFORE_AD).map((entry, k) => row(entry, k + BEFORE_AD))}</ol>}
      <nav className="wp9-pager" aria-label="Strony rankingu">
        {pages > 1 && <Btn tone="c" small off={query.page === 1} onClick={() => query.page > 1 && move(query.page - 1)}>Wstecz</Btn>}
        <span role="status">{pages > 1 && <b>{query.page} z {pages}</b>}<small>{count(data.total, 'osoba', 'osoby', 'osób')}</small></span>
        {pages > 1 && <Btn tone="c" small off={query.page >= pages} onClick={() => query.page < pages && move(query.page + 1)}>Dalej</Btn>}
      </nav>
    </div>
  )

  const overlay = sheet === 'find' ? (
    <FindSheet onClose={() => setSheet(null)} />
  ) : sheet === 'season' && (
    <SeasonSheet
      seasons={seasons}
      value={query.kind === 'past' ? query.season : null}
      onClose={() => setSheet(null)}
      onPick={(s) => {
        setSheet(null)
        pick(s.live ? boardOf('season') : boardOf('past', s.id))
      }}
    />
  )
  const places = podium.length || !rows.length ? 'Miejsca od 4' : `Miejsca od ${rows[0].rank} do ${rows[rows.length - 1].rank}`

  if (phone)
    return (
      <AppPage name="Ranking" title="RANKING" icon="ic-trophy" look="rank" active="rank" max={[64, 98]} tape={isMonth ? `${now.name} ${now.year} od zera` : season?.label ?? 'Sezon'} overlay={overlay}>
        <div className="stick">
          {period()}
          <div className="chips">
            <div role="group" aria-label="Sortuj według" style={{ display: 'contents' }}>
              {columns.filter((c) => !c.fixed).map((c) => (
                <span key={c.id} className={`chw ${c.id === query.sort ? 'on' : ''}`}><button type="button" className="chip" aria-pressed={c.id === query.sort} onClick={() => pick({ ...query, sort: c.id, page: 1 })}>{c.name}</button></span>
              ))}
            </div>
            <span className="chw wp9-lime">{player ? <Link className="chip" href="/klasy">Klasy ›</Link> : <button type="button" className="chip" onClick={() => openWhy('class')}>Klasy ›</button>}</span>
            <span className="chw"><button type="button" className="chip" onClick={() => setSheet('find')}><span aria-hidden className="ic wp9-find" />Szukaj</button></span>
          </div>
          <div className="rww" style={{ margin: '0 14px', paddingBottom: 10 }}>{meBar}</div>
        </div>
        <div ref={top} />
        <section aria-label="Podium">
          {prize}
          {!isMonth && (
            <div className="sec" style={{ alignItems: 'center', paddingBottom: 0 }}>
              <Tape>{query.page > 1 ? `Strona ${query.page}` : 'Top 20'}</Tape>
              {seasons.length > 1 && <Btn tone="k" small aria-label={`Zmień sezon. Teraz: ${season?.label ?? ''}`} onClick={() => setSheet('season')}>Zmień sezon</Btn>}
              <Link className="lnk lt" href="/sezony">Wszystkie sezony</Link>
            </div>
          )}
          {stage}
        </section>
        <section aria-label={places} style={{ paddingTop: 18 }}>{list}</section>
      </AppPage>
    )

  return (
    <Screen cls="p-rank" tint="rank" overlay={overlay}>
      <AppIsland />
      <AppDock active="rank" />
      <main id="tresc" tabIndex={-1} style={{ position: 'absolute', left: 'max(168px, calc(50% - 506px))', right: 'max(34px, calc(50% - 640px))', top: 98, bottom: 20 }}>
        <div aria-hidden className="hero hin-a" style={{ position: 'absolute', left: 4, top: -6, width: 100, height: 100, zIndex: 3 }}><span className="ic ic-trophy" /></div>
        <h1 aria-label="Ranking" style={{ position: 'absolute', left: 104, top: -4, rotate: '-4deg', zIndex: 3 }}><WordArt text="RANKING" max={98} width={400} delay={60} /></h1>
        {period({ position: 'absolute', left: 512, top: 26, width: 250, rotate: '1deg', zIndex: 3 })}
        {!isMonth && (seasons.length > 1
          ? <Btn tone="k" small wrap={{ position: 'absolute', left: 778, top: 28, rotate: '-1deg', zIndex: 3 }} onClick={() => setSheet('season')}>{seasonName} · zmień<span className="sr-only"> sezon</span></Btn>
          : <BtnLink tone="k" small wrap={{ position: 'absolute', left: 778, top: 28, rotate: '-1deg', zIndex: 3 }} href="/sezony">{seasonName} · sezony</BtnLink>)}
        {player
          ? <BtnLink tone="l" small wrap={{ position: 'absolute', right: 14, top: 26, rotate: '-2deg', zIndex: 3 }} href="/klasy">Ranking klas</BtnLink>
          : <Btn tone="l" small wrap={{ position: 'absolute', right: 14, top: 26, rotate: '-2deg', zIndex: 3 }} onClick={() => openWhy('class')}>Ranking klas</Btn>}
        <div className="pane" style={{ position: 'absolute', left: 0, right: 0, top: 72, bottom: 0 }}>
          <i className="pe" /><i className="pd" />
          <div className="pin" style={{ position: 'absolute', inset: '44px 0 0 0', display: 'flex', gap: 4 }}>
            <div style={{ flex: 'none', width: 400, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, padding: '0 0 26px 6px' }}>
              {(prize || stage) && <section aria-label="Podium" className="wp9-stage">{prize}{stage}</section>}
              <div className="rww" style={{ margin: '0 12px 0 8px' }}>{meBar}</div>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', paddingTop: 4 }}>
              <div className="thead">
                <span className="hd">#</span><span />
                <button type="button" className="wp9-seek" onClick={() => setSheet('find')}><span aria-hidden className="ic wp9-find" />Szukaj gracza</button>
                {columns.map((c) => c.fixed
                  ? <span key={c.id} className="hd wp9-hd">{c.name}</span>
                  : <button key={c.id} type="button" className={c.id === query.sort ? 'on' : ''} aria-pressed={c.id === query.sort} aria-label={`Sortuj: ${c.name}`} onClick={() => pick({ ...query, sort: c.id, page: 1 })}>{c.name}</button>)}
              </div>
              <div className="dscroll" style={{ flex: 1, minHeight: 0, padding: '4px 0 26px' }}>
                <div ref={top} />
                <section aria-label={places}>{list}</section>
              </div>
            </div>
          </div>
        </div>
      </main>
    </Screen>
  )
}
