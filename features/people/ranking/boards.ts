import type { LeaderboardEntry, LeaderboardPayload } from '@/app/(app)/leaderboard/leaderboardData'

/** A column of the table and, when the server can order by it, a way to sort. */
export interface Column {
  /** what the server calls it: `sort=` */
  id: LeaderboardPayload['sort']
  name: string
  /** what is missing to the next place: one, two, five of them */
  unit: readonly [string, string, string]
  value: (e: LeaderboardEntry) => number
  /** shown, but the archive of a season is not ordered by it */
  fixed?: boolean
}

const POINTS = ['pkt', 'pkt', 'pkt'] as const
const GAMES = ['gry', 'gier', 'gier'] as const
const WINS = ['wygranej', 'wygranych', 'wygranych'] as const

const level: Column = { id: 'level', name: 'Poziom', unit: ['poziomu', 'poziomów', 'poziomów'], value: (e) => e.level }
const score: Column = { id: 'totalScore', name: 'Wynik', unit: POINTS, value: (e) => e.totalScore }
const coins: Column = { id: 'coins', name: 'Monety', unit: ['monety', 'monet', 'monet'], value: (e) => e.coins }
const games: Column = { id: 'gamesPlayed', name: 'Gry', unit: GAMES, value: (e) => e.gamesPlayed }
const wins: Column = { id: 'wins', name: 'Wygrane', unit: WINS, value: (e) => e.wins }

/** The running season, the running month from zero, and the archive of a season that is over. */
export type BoardKind = 'season' | 'month' | 'past'
export const COLUMNS: Record<BoardKind, Column[]> = {
  season: [level, score, coins, games],
  month: [
    { ...score, id: 'points', name: 'Punkty' },
    { ...games, id: 'games' },
    { id: 'average', name: 'Średnia', unit: POINTS, value: (e) => (e.gamesPlayed ? Math.round(e.totalScore / e.gamesPlayed) : 0) },
    wins,
  ],
  past: [level, score, games, { ...wins, fixed: true }],
}
/** The final places of a finished season are by points. */
const FIRST: Record<BoardKind, Column['id']> = { season: 'level', month: 'points', past: 'totalScore' }

/** Which board, in which order, which page of it. The address holds it: /leaderboard?okres=miesiac&sort=wins&page=2 */
export interface RankQuery {
  kind: BoardKind
  /** id of the finished season, for `past` */
  season: number | null
  sort: Column['id']
  page: number
}

export function readQuery(params: { get(name: string): string | null }): RankQuery {
  const season = Number(params.get('season'))
  const kind: BoardKind = params.get('okres') === 'miesiac' ? 'month' : Number.isInteger(season) && season > 0 ? 'past' : 'season'
  const sort = COLUMNS[kind].find((c) => c.id === params.get('sort') && !c.fixed)?.id ?? FIRST[kind]
  const page = Number(params.get('page'))
  return { kind, season: kind === 'past' ? season : null, sort, page: Number.isInteger(page) && page > 1 ? page : 1 }
}

/** The address of a board: '' for the first page of the running season. */
export function toAddress({ kind, season, sort, page }: RankQuery): string {
  const p = new URLSearchParams()
  if (kind === 'month') p.set('okres', 'miesiac')
  if (season) p.set('season', String(season))
  if (sort !== FIRST[kind]) p.set('sort', sort)
  if (page > 1) p.set('page', String(page))
  const s = p.toString()
  return s && `?${s}`
}

export function toRequest({ kind, season, sort, page }: RankQuery): string {
  const p = new URLSearchParams({ sort, page: String(page) })
  if (kind === 'month') p.set('board', 'month')
  if (season) p.set('season', String(season))
  return `/api/leaderboard?${p}`
}

/** The first page of another board. */
export const boardOf = (kind: BoardKind, season: number | null = null): RankQuery => ({ kind, season, sort: FIRST[kind], page: 1 })

export const columnOf = (q: Pick<RankQuery, 'kind' | 'sort'>): Column => COLUMNS[q.kind].find((c) => c.id === q.sort) ?? COLUMNS[q.kind][0]
