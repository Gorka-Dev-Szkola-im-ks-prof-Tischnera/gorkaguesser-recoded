'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName, PlayerTag } from '@/components/player'
import { getProfileTheme } from '@/lib/profileThemes'
import { ggIcon } from '@/lib/ggAssets'
import AdSlot from '@/components/ads/AdSlot'
import {
  GGButton,
  GGHeading,
  GGMeta,
  GGNum,
  GGRankMedal,
  GGSkeleton,
  GGSticker,
  GGSurface,
  ggTabClass,
  ggStagger,
} from '@/components/gg'
import type { LeaderboardEntry, LeaderboardPayload, LeaderboardSort } from './leaderboardData'

/* eslint-disable @next/next/no-img-element -- design art from /public at a
   fixed size; the optimiser adds a request per icon for no benefit. */

type Entry = LeaderboardEntry

interface SeasonMeta {
  id: number
  number: number
  /** From /api/seasons: "Sezon 2026/2027", "Sezon „Plan lekcji”". */
  label?: string
  startedAt: string
  endedAt: string | null
}

const SORT_CONFIG: { key: LeaderboardSort; label: string; getValue: (e: Entry) => string }[] = [
  { key: 'level', label: 'Poziom', getValue: (e) => `LVL ${e.level}` },
  { key: 'totalScore', label: 'Wynik', getValue: (e) => e.totalScore.toLocaleString('pl-PL') },
  { key: 'coins', label: 'Monety', getValue: (e) => e.coins.toLocaleString('pl-PL') },
  { key: 'gamesPlayed', label: 'Gry', getValue: (e) => `${e.gamesPlayed} GIER` },
]

/* The three plinths, straight from the design: silver, gold, bronze blocks
   with a moulded inset and the place number cut into the front. */
const PODIUM = [
  {
    height: 'h-[120px]',
    bg: '#FFD02E',
    numClass: 'text-[42px]',
    shadow:
      'inset -6px -8px 12px rgb(150 100 0 / 0.45), inset 6px 8px 12px rgb(255 255 255 / 0.65), 0 0 22px rgb(255 208 46 / 0.55), 0 0 0 3px var(--gg-halo)',
    valueClass: 'text-[var(--gg-yellow)]',
  },
  {
    height: 'h-[86px]',
    bg: '#D9DEE8',
    numClass: 'text-[32px]',
    shadow:
      'inset -6px -8px 12px rgb(70 80 105 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.7), 0 0 0 3px var(--gg-halo)',
    valueClass: 'text-[var(--gg-muted)]',
  },
  {
    height: 'h-[64px]',
    bg: '#D69A5B',
    numClass: 'text-[28px]',
    shadow:
      'inset -6px -8px 12px rgb(90 50 10 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.55), 0 0 0 3px var(--gg-halo)',
    valueClass: 'text-[var(--gg-muted)]',
  },
]

/* Podium medal art, by finishing place: gold takes the Master shield, silver
   the Diamond, bronze the Platinum. */
const MEDAL_TIER = [6, 5, 4]

const STAFF_CHIP = 'border-2 border-[var(--gg-edge)] px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none tracking-[1px]'

function formatDate(iso: string) {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

function Avatar({ user, size = 36 }: { user: Entry; size?: number }) {
  return <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size={size} frameEffect={user.frameEffect} />
}

/* The theme's name colour, for a player with no nickname style: before name
   styles existed the theme was the only colour a name had here. A nickname
   style replaces it (its class wins over the inline colour's fallback). */
function themeNameColour(user: Entry): React.CSSProperties | undefined {
  if (!user.themeName || user.cosmetics?.nameEffect) return undefined
  const theme = getProfileTheme(user.themeName)
  return { color: theme.nameColor ?? theme.xpColor }
}

/** The name as the player styled it: nickname style, font, theme colour. */
function RowName({ user, className }: { user: Entry; className?: string }) {
  return (
    <PlayerName
      name={user.displayName || user.username}
      nameEffect={user.cosmetics?.nameEffect}
      fontName={user.cosmetics?.fontName ?? user.fontName}
      className={className}
      style={themeNameColour(user)}
    />
  )
}

function rowTag(user: Entry) {
  return user.cosmetics?.title ?? (user.titleName ? { name: user.titleName, icon: user.titleIcon ?? null, effect: user.titleEffect ?? null } : null)
}

interface Query {
  sort: LeaderboardSort
  page: number
  season: 'current' | number
}

/**
 * The interactive ranking.
 *
 * The first page of the default board (level, current season) arrives as
 * `initialData`, rendered on the server, so the HTML already holds the top 20
 * with links to every profile. Nothing is fetched on mount; a sort, page or
 * season switch fetches from /api/leaderboard, from the event handler rather
 * than an effect, and a late answer to an older click is dropped.
 */
export default function LeaderboardBoard({
  initialData,
  signedIn,
}: {
  initialData: LeaderboardPayload | null
  signedIn: boolean
}) {
  const isGuest = !signedIn
  const [query, setQuery] = useState<Query>({ sort: 'level', page: 1, season: 'current' })
  const [data, setData] = useState<LeaderboardPayload | null>(initialData)
  const [failed, setFailed] = useState(initialData === null)
  const [seasons, setSeasons] = useState<SeasonMeta[]>([])
  const requestId = useRef(0)

  // Past seasons, once. A logged-out visitor may get an auth redirect here
  // instead of JSON: never let that reject and take the page down with it.
  useEffect(() => {
    let alive = true
    fetch('/api/seasons')
      .then((r) => (r.ok ? r.json() : []))
      .then((j) => { if (alive) setSeasons(Array.isArray(j) ? j : []) })
      .catch(() => { if (alive) setSeasons([]) })
    return () => { alive = false }
  }, [])

  function load(next: Query) {
    const id = ++requestId.current
    setQuery(next)
    setData(null)
    setFailed(false)
    const seasonParam = next.season === 'current' ? '' : `&season=${next.season}`
    fetch(`/api/leaderboard?sort=${next.sort}&page=${next.page}${seasonParam}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (id !== requestId.current) return
        if (j && Array.isArray(j.users)) setData(j as LeaderboardPayload)
        else setFailed(true)
      })
      .catch(() => { if (id === requestId.current) setFailed(true) })
  }

  const { sort, page } = query
  const isHistorical = query.season !== 'current'
  const sortConf = SORT_CONFIG.find((s) => s.key === sort)!
  const top3 = data?.users.slice(0, 3) ?? []
  const showPodium = page === 1 && top3.length === 3
  const listUsers = showPodium ? (data?.users.slice(3) ?? []) : (data?.users ?? [])
  const pastSeasons = seasons.filter((s) => s.endedAt !== null)

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-9">

      {/* ── HEADER ─────────────────────────────────────────────────────── */}
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <div>
          <GGHeading level={1} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-yellow)' }}>
            Ranking
          </GGHeading>
          <GGMeta className="mt-1.5 text-[11px]">
            {data ? `${data.total} ${isHistorical ? 'wpisów' : 'graczy'}` : failed ? 'BRAK POŁĄCZENIA' : 'ŁADOWANIE…'}
          </GGMeta>
        </div>
        <span className="flex-1" />
        <GGSticker art="star" rotate={12} float={3.6} className="hidden w-12 sm:block" />
      </div>

      {/* ── SEASON SELECTOR: only when at least one past season exists ──── */}
      {pastSeasons.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => load({ sort: 'level', page: 1, season: 'current' })}
            className={`${ggTabClass(query.season === 'current', 'lime', 'sm')} min-h-11 flex-shrink-0`}
          >
            Aktualny sezon
          </button>
          {pastSeasons.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => load({ sort: 'level', page: 1, season: s.id })}
              className={`${ggTabClass(query.season === s.id, 'lime', 'sm')} min-h-11 flex-shrink-0`}
            >
              {s.label ?? `Sezon ${s.number}`}
            </button>
          ))}
        </div>
      )}

      {/* ── DATE RANGE for a historical season ─────────────────────────── */}
      {isHistorical && data?.season && (
        <div className="mb-4 flex -rotate-[0.4deg] items-center gap-2.5 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-3.5 py-2.5">
          <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-[18px] flex-none" />
          <GGMeta className="inline text-[11px]">
            {(data.season.label ?? `Sezon ${data.season.number}`).toUpperCase()} · {formatDate(data.season.startedAt)} – {formatDate(data.season.endedAt)}
          </GGMeta>
        </div>
      )}

      {/* ── SORT PILLS: hidden for the historical view ─────────────────── */}
      {!isHistorical && (
        <div className="mb-7 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Sortuj ranking">
          {SORT_CONFIG.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={sort === s.key}
              onClick={() => load({ sort: s.key, page: 1, season: 'current' })}
              className={`${ggTabClass(sort === s.key, 'yellow', 'sm')} min-h-11 flex-shrink-0`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* ── SKELETON ───────────────────────────────────────────────────── */}
      {!data && !failed && (
        <div className="flex flex-col gap-2.5" aria-busy="true">
          {Array.from({ length: 10 }).map((_, i) => (
            <GGSkeleton key={i} height={56} />
          ))}
        </div>
      )}

      {/* ── LOAD FAILED: never leave a guest staring at a spinner ───────── */}
      {failed && (
        <GGSurface variant="sketch" className="flex flex-col items-center gap-3 px-5 py-14 text-center">
          <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-16 opacity-70" />
          <span className="font-hand text-[26px] text-[var(--gg-muted)]">tablica się nie wczytała</span>
          <GGMeta className="text-[11px]">SPRAWDŹ POŁĄCZENIE I SPRÓBUJ PONOWNIE</GGMeta>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
            <GGButton onClick={() => load(query)} size="sm" className="min-h-11 text-sm">
              Spróbuj ponownie
            </GGButton>
            {isGuest && (
              <GGButton as={Link} href="/login?callbackUrl=%2Fleaderboard" variant="quiet" size="sm" className="min-h-11 text-sm">
                Zaloguj się
              </GGButton>
            )}
          </div>
        </GGSurface>
      )}

      {data && (
        <>
          {/* ── PODIUM (page 1) ──────────────────────────────────────────── */}
          {showPodium && (
            <div className="mb-8 grid grid-cols-3 items-end gap-2 sm:gap-4">
              {([top3[1], top3[0], top3[2]] as Entry[]).map((user, podiumIdx) => {
                if (!user) return <div key={podiumIdx} />
                const origIdx = [1, 0, 2][podiumIdx]
                const c = PODIUM[origIdx]
                const theme = user.themeName ? getProfileTheme(user.themeName) : null
                return (
                  <div key={user.id} className="flex flex-col items-center gap-2">
                    {origIdx === 0 && (
                      <img
                        src={ggIcon('fun', 'trophy')}
                        alt=""
                        aria-hidden
                        draggable={false}
                        className="w-12 sm:w-16"
                        style={{ animation: 'ggfloat 3s ease-in-out infinite', filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}
                      />
                    )}

                    <div className="relative">
                      <Avatar user={user} size={origIdx === 0 ? 88 : 70} />
                      {origIdx === 0 && (
                        <GGSticker art="butterfly" rotate={14} className="absolute -right-5 -top-4 w-12" />
                      )}
                    </div>

                    <Link
                      href={`/profile/${user.username}`}
                      className="flex min-h-11 w-full min-w-0 max-w-full items-center justify-center px-1 text-center font-ui text-xs font-bold text-[var(--gg-ink)] no-underline transition-opacity hover:opacity-80 sm:text-sm"
                    >
                      <span className="sr-only">Miejsce {user.rank}: </span>
                      <RowName user={user} />
                    </Link>

                    <PlayerTag title={rowTag(user)} className="justify-center" />

                    {(user.isAdmin || user.isModerator) && (
                      <div className="flex flex-wrap justify-center gap-1">
                        {user.isAdmin && <span className={`${STAFF_CHIP} bg-[var(--gg-pink)] text-[#141118]`}>ADMIN</span>}
                        {user.isModerator && <span className={`${STAFF_CHIP} bg-[var(--gg-cyan)] text-[#141118]`}>MOD</span>}
                      </div>
                    )}

                    <GGNum className={`text-[15px] sm:text-[17px] ${c.valueClass}`}>{sortConf.getValue(user)}</GGNum>

                    {/* The plinth, with its die-cut rank medal slapped on the corner */}
                    <div className="relative w-full" aria-hidden>
                      <GGRankMedal
                        tier={MEDAL_TIER[origIdx]}
                        size={origIdx === 0 ? 64 : 48}
                        className={`absolute left-0 top-1/2 z-10 h-auto -translate-x-1/3 -translate-y-1/2 ${
                          origIdx === 0 ? '-rotate-[9deg] w-11 sm:w-16' : 'rotate-[7deg] w-9 sm:w-12'
                        }`}
                      />
                      <div
                        className={`relative flex w-full items-center justify-center overflow-hidden rounded-t-[14px] border-[3px] border-[var(--gg-edge)] ${c.height}`}
                        style={{ background: c.bg, boxShadow: c.shadow }}
                      >
                        {theme && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 opacity-30"
                            style={theme.backgroundStyle}
                          />
                        )}
                        <GGNum className={`relative text-[#141118] ${c.numClass}`}>{user.rank}</GGNum>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* ── AD ───────────────────────────────────────────────────────────
              Between the podium and the rows, on a public, crawlable page whose
              content is a populated ranking table. `hasContent` is gated on the
              rows actually being there, so the empty state, the loading
              skeleton and an out-of-range page never carry a unit. AdSlot
              renders nothing unless NEXT_PUBLIC_ADSENSE_SLOT_LEADERBOARD is set. */}
          <AdSlot placement="leaderboard" hasContent={listUsers.length > 0} className="my-4 w-full" />

          {/* ── RANKING ROWS ─────────────────────────────────────────────── */}
          {listUsers.length > 0 && (
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0" start={listUsers[0].rank}>
              {listUsers.map((user, i) => {
                const isMe = data.callerEntry?.id === user.id
                const theme = user.themeName ? getProfileTheme(user.themeName) : null
                return (
                  <li key={user.id}>
                    <GGSurface
                      className={`gg-stagger flex items-center gap-3 overflow-hidden px-3 py-2.5 sm:px-4 ${
                        isMe
                          ? 'border-[var(--gg-pink)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]'
                          : 'shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]'
                      } ${i % 2 ? 'rotate-[0.3deg]' : '-rotate-[0.3deg]'}`}
                      style={{
                        ...ggStagger(i),
                        ...(isMe
                          ? { background: 'linear-gradient(90deg, rgb(123 47 242 / 0.25), rgb(255 61 154 / 0.18)), var(--gg-card)' }
                          : {}),
                      }}
                    >
                      {/* Theme row wash: the full pattern fades from right to left */}
                      {theme && (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-0"
                          style={{
                            ...theme.backgroundStyle,
                            WebkitMaskImage: 'linear-gradient(to left, #fff 0%, transparent 65%)',
                            maskImage: 'linear-gradient(to left, #fff 0%, transparent 65%)',
                            opacity: 0.85,
                          }}
                        />
                      )}

                      {/* Ranks 1 to 3 only reach the rows when there is no
                          podium (fewer than three players); the edge outline
                          keeps their yellow legible on a light row. */}
                      <GGNum className={`relative w-9 flex-none text-center text-base ${user.rank <= 3 ? 'text-[var(--gg-yellow)] [text-shadow:1px_0_0_var(--gg-edge),-1px_0_0_var(--gg-edge),0_1px_0_var(--gg-edge),0_-1px_0_var(--gg-edge),1px_1px_0_var(--gg-edge)]' : 'text-[var(--gg-meta)]'}`}>
                        {user.rank}
                      </GGNum>

                      <span className="relative flex-none"><Avatar user={user} size={46} /></span>

                      <span className="relative flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                        <Link
                          href={`/profile/${user.username}`}
                          className="flex min-h-11 min-w-0 max-w-full items-center font-ui text-sm font-bold text-[var(--gg-ink)] no-underline transition-opacity hover:opacity-80 sm:text-[15px]"
                        >
                          <RowName user={user} />
                        </Link>
                        {isMe && <span className="font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-pink)]">(TY)</span>}
                        <PlayerTag title={rowTag(user)} />
                        {user.isAdmin && <span className={`${STAFF_CHIP} bg-[var(--gg-pink)] text-[#141118]`}>ADMIN</span>}
                        {user.isModerator && <span className={`${STAFF_CHIP} bg-[var(--gg-cyan)] text-[#141118]`}>MOD</span>}
                      </span>

                      {/* The meta says what the value column does not: sorted by
                          level the value already reads "LVL n", by games "n GIER". */}
                      <GGMeta className="relative flex-none text-[11px]">
                        {sort === 'level' ? (
                          <span className="hidden sm:inline">{user.gamesPlayed} GIER</span>
                        ) : sort === 'gamesPlayed' ? (
                          <>LVL {user.level}</>
                        ) : (
                          <>
                            LVL {user.level}
                            <span className="hidden sm:inline"> · {user.gamesPlayed} GIER</span>
                          </>
                        )}
                      </GGMeta>

                      <GGNum className="relative min-w-[76px] flex-none text-right text-[17px] text-[var(--gg-link)] dark:text-[#B18FE0]">
                        {sortConf.getValue(user)}
                      </GGNum>
                    </GGSurface>
                  </li>
                )
              })}
            </ol>
          )}

          {/* ── PAGINATION ───────────────────────────────────────────────── */}
          {data.pages > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-3.5" aria-label="Strony rankingu">
              <button
                type="button"
                onClick={() => load({ ...query, page: page - 1 })}
                disabled={page <= 1}
                aria-label="Poprzednia strona"
                className="flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:-translate-x-0.5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <img
                  src={ggIcon('ui', 'arrow-left')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="w-[38px]"
                  style={{ filter: 'var(--gg-inkart) drop-shadow(2px 3px 0 var(--gg-shadow))' }}
                />
              </button>
              <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
                STRONA {page} / {data.pages}
              </span>
              <button
                type="button"
                onClick={() => load({ ...query, page: page + 1 })}
                disabled={page >= data.pages}
                aria-label="Następna strona"
                className="flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:translate-x-0.5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <img
                  src={ggIcon('ui', 'arrow-right')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="w-[38px]"
                  style={{ filter: 'var(--gg-inkart) drop-shadow(2px 3px 0 var(--gg-shadow))' }}
                />
              </button>
            </nav>
          )}

          {/* ── EMPTY BOARD ──────────────────────────────────────────────── */}
          {data.users.length === 0 && (
            <GGSurface variant="sketch" className="flex flex-col items-center gap-2.5 px-5 py-16">
              <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-24 opacity-60" />
              <span className="font-hand text-[26px] text-[var(--gg-muted)]">tablica czeka</span>
              <GGMeta className="text-[11px]">NIKT JESZCZE NIE ZAGRAŁ W TYM SEZONIE</GGMeta>
            </GGSurface>
          )}

          {/* ── YOUR ROW: sticky, when you are off this page ─────────────── */}
          {/* The three sticky bars sit at --gg-main-pb, so they ride just
              above the dock. Gorek's peek tab sits higher up at the screen
              edge (components/shell/shell.css), clear of them. */}
          {!isHistorical && data.callerRank && data.callerEntry && !data.users.some((u) => u.id === data.callerEntry?.id) && (
            <div className="sticky bottom-[calc(var(--gg-main-pb)+0.25rem)] z-10 mt-5 flex -rotate-[0.3deg] items-center gap-3 border-[3px] border-[var(--gg-pink)] bg-[var(--gg-deep)] px-4 py-3 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_rgb(0_0_0_/_0.5)]">
              <GGNum className="flex-none text-[15px] text-[var(--gg-pink)]">{data.callerRank}</GGNum>
              <Avatar user={data.callerEntry} size={40} />
              <span className="flex min-w-0 flex-1 items-center gap-1.5 font-ui text-sm font-bold text-white">
                <PlayerName
                  name={data.callerEntry.displayName || data.callerEntry.username}
                  nameEffect={data.callerEntry.cosmetics?.nameEffect}
                  fontName={data.callerEntry.cosmetics?.fontName ?? data.callerEntry.fontName}
                />
                <span className="flex-none font-mono text-[11px] font-bold tracking-[1px] text-[#9587AE]">(TY)</span>
              </span>
              <span className="hidden font-mono text-[11px] font-bold tracking-[2px] text-[#9587AE] sm:inline">
                {data.callerEntry.gamesPlayed} GIER
              </span>
              <GGNum className="flex-none text-[17px] text-[var(--gg-yellow)]">{sortConf.getValue(data.callerEntry)}</GGNum>
            </div>
          )}

          {/* ── GUEST CTA: takes the slot where your own row would sit ────── */}
          {isGuest && (
            <div className="sticky bottom-[calc(var(--gg-main-pb)+0.25rem)] z-10 mt-5 flex rotate-[0.3deg] flex-wrap items-center gap-3 border-[3px] border-[var(--gg-lime)] bg-[var(--gg-deep)] px-4 py-3 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_rgb(0_0_0_/_0.5)]">
              <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-9 flex-none" />
              <span className="min-w-0 flex-1 font-ui text-sm font-bold text-white">
                Przeglądasz ranking jako gość
                <span className="mt-0.5 block font-mono text-[11px] font-bold tracking-[1px] text-[#9587AE]">
                  ZAŁÓŻ KONTO, ŻEBY WBIĆ NA LISTĘ
                </span>
              </span>
              <GGButton as={Link} href="/login?callbackUrl=%2Fleaderboard" size="sm" className="min-h-11 flex-none text-sm">
                Zaloguj się
              </GGButton>
            </div>
          )}

          {/* ── NOT RANKED YET: the board only lists this season's players ───── */}
          {!isHistorical && signedIn && data.users.length > 0 && data.callerRank === null && (
            <div className="sticky bottom-[calc(var(--gg-main-pb)+0.25rem)] z-10 mt-5 flex rotate-[0.3deg] flex-wrap items-center gap-3 border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-deep)] px-4 py-3 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_rgb(0_0_0_/_0.5)]">
              <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-9 flex-none" />
              <span className="min-w-0 flex-1 font-ui text-sm font-bold text-white">
                Nie ma Cię jeszcze w tym sezonie
                <span className="mt-0.5 block font-mono text-[11px] font-bold tracking-[1px] text-[#9587AE]">
                  ZAGRAJ JEDNĄ GRĘ, ŻEBY WEJŚĆ NA LISTĘ
                </span>
              </span>
              <GGButton as={Link} href="/game" size="sm" className="min-h-11 flex-none text-sm">
                Gram
              </GGButton>
            </div>
          )}
        </>
      )}
    </div>
  )
}
