'use client'

import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { formatDistance } from '@/lib/scoreUtils'
import { Days, type DayCount } from './Days'
import { Failed, Loading, Table } from './parts'
import { useGet } from './useGet'
import { coins, count, many, span } from './words'

/** GET /api/admin/stats */
interface Stats {
  totalUsers: number
  totalGames: number
  totalPanoramas: number
  totalPlaytimeMs: number
  avgPlaytimeMsPerPlayer: number
  totalCoinsInCirculation: number
  totalGemsInCirculation: number
  totalCoinsEarnedAllTime: number
  totalInventoryItems: number
  totalAdRewards: number
  totalQuestCompletions: number
  totalQuestClaims: number
  totalVersusGames: number
  activeToday: number
  activeLast7Days: number
  activeLast30Days: number
  bannedUsers: number
  totalRoundsPlayed: number
  avgScorePerRound: number
  avgDistancePerRound: number
  registrationsPerDay: DayCount[]
  gamesPerDay: DayCount[]
  dauPerDay: DayCount[]
  coinsPerDay: { date: string; coins: number }[]
  hardestPanoramas: { panoramaId: number; name: string; floor: number; building: string; avgScore: number; avgDistance: number | null; wrongFloorRate: number; guesses: number }[]
}

/** Statystyki: everything the game has counted. Slow to count, so the tab asks for it only when it is open. */
export function StatsTab({ now }: { now: string }) {
  const { data: s, error, reload } = useGet<Stats>('/api/admin/stats')
  if (error) return <Failed text={error} onRetry={reload} />
  if (!s) return <Loading what="Liczę…" />

  const figures: [string, string][] = [
    ['Konta', count(s.totalUsers)],
    ['Rozegrane gry', count(s.totalGames)],
    ['Rozegrane rundy', count(s.totalRoundsPlayed)],
    ['Gry Versus', count(s.totalVersusGames)],
    ['Czas gry wszystkich', span(s.totalPlaytimeMs)],
    ['Czas gry na osobę', span(s.avgPlaytimeMsPerPlayer)],
    ['Średni wynik rundy', count(s.avgScorePerRound)],
    ['Średnia pomyłka', formatDistance(s.avgDistancePerRound)],
    ['Monety u graczy', count(s.totalCoinsInCirculation)],
    ['Klejnoty u graczy', count(s.totalGemsInCirculation)],
    ['Monety zarobione w grach', count(s.totalCoinsEarnedAllTime)],
    ['Przedmioty u graczy', count(s.totalInventoryItems)],
    ['Zrobione zadania', count(s.totalQuestCompletions)],
    ['Odebrane nagrody za zadania', count(s.totalQuestClaims)],
    ['Nagrody za reklamy', count(s.totalAdRewards)],
    ['Lokalizacje w grze', count(s.totalPanoramas)],
  ]
  const accounts: [string, number][] = [['Aktywne dziś', s.activeToday], ['Aktywne w 7 dni', s.activeLast7Days], ['Aktywne w 30 dni', s.activeLast30Days], ['Zbanowane', s.bannedUsers]]

  return (
    <>
      <div className="cards wp13-figures">{figures.map(([name, value]) => <div key={name} className="card"><small>{name}</small><b>{value}</b></div>)}</div>
      <div className="two wp13-halves">
        <Days name="Gry dziennie" rows={s.gamesPerDay} now={now} total={(n) => many(n, 'gra', 'gry', 'gier')} />
        <Days name="Nowe konta" rows={s.registrationsPerDay} now={now} total={(n) => many(n, 'konto', 'konta', 'kont')} />
        <Days name="Monety zarobione w grach" rows={s.coinsPerDay.map((d) => ({ date: d.date, count: d.coins }))} now={now} total={coins} />
        <Days name="Kiedy kto był ostatnio" note="Każde konto liczy się raz, w dniu ostatniej wizyty." rows={s.dauPerDay} now={now} />
      </div>
      <section className="card wp13-below">
        <h2 className="h2">Konta</h2>
        {accounts.map(([name, n]) => <div key={name} className="wp13-share"><span>{name}</span><i><i style={{ width: `${s.totalUsers ? (n / s.totalUsers) * 100 : 0}%` }} /></i><b>{count(n)}</b></div>)}
      </section>
      <h2 className="h2 wp13-below">Najtrudniejsze lokalizacje</h2>
      <Table cols="2fr 1fr .8fr .8fr .8fr" head={['Miejsce', <span key="score" className="num">Średni wynik</span>, <span key="far" className="num">Pomyłka</span>, <span key="floor" className="num">Złe piętro</span>, <span key="n" className="num">Rundy</span>]} empty={!s.hardestPanoramas.length && 'Za mało rozegranych rund. Miejsce liczy się od trzech.'}>
        {s.hardestPanoramas.map((p) => (
          <div key={p.panoramaId} className="tr">
            <span><b>{p.name}</b><span className="by">{floorLabel(p.building as Building, p.floor as Floor)}</span></span>
            <span className="num" data-l="Średni wynik">{count(p.avgScore)}</span>
            <span className="num" data-l="Pomyłka">{p.avgDistance === null ? 'brak' : formatDistance(p.avgDistance)}</span>
            <span className="num" data-l="Złe piętro">{Math.round(p.wrongFloorRate * 100)}%</span>
            <span className="num" data-l="Rundy">{count(p.guesses)}</span>
          </div>
        ))}
      </Table>
    </>
  )
}
