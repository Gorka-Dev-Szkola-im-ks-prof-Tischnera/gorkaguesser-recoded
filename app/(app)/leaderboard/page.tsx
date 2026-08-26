'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Trophy, ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import { getProfileTheme } from '@/lib/profileThemes'
import { getFontFamily } from '@/lib/shopFonts'

type SortField = 'level' | 'totalScore' | 'coins' | 'gamesPlayed'

interface Entry {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  frameEffect: string | null
  level: number
  totalScore: number
  coins: number
  gamesPlayed: number
  wins?: number
  rank: number
  isAdmin: boolean
  isModerator: boolean
  themeName?: string | null
  fontName?: string | null
  titleName?: string | null
  titleIcon?: string | null
  titleEffect?: string | null
}

interface SeasonMeta {
  id: number
  number: number
  startedAt: string
  endedAt: string | null
}

interface LeaderboardData {
  users: Entry[]
  total: number
  page: number
  pages: number
  sort: SortField
  callerRank: number | null
  callerEntry: Entry | null
  season: { id: number; number: number; startedAt: string; endedAt: string } | null
}

const SORT_CONFIG: { key: SortField; label: string; getValue: (e: Entry) => string }[] = [
  { key: 'level', label: 'Poziom', getValue: (e) => `Poziom ${e.level}` },
  { key: 'totalScore', label: 'Wynik', getValue: (e) => e.totalScore.toLocaleString() },
  { key: 'coins', label: 'Monety', getValue: (e) => e.coins.toLocaleString() },
  { key: 'gamesPlayed', label: 'Gry', getValue: (e) => `${e.gamesPlayed} gier` },
]

const PODIUM = [
  { ring: 'ring-amber-400', bg: 'from-amber-500/15 to-slate-900', border: 'border-amber-500/30', text: 'text-amber-400', medal: '🥇', pt: 'sm:pt-14' },
  { ring: 'ring-slate-400',  bg: 'from-slate-500/10 to-slate-900', border: 'border-slate-700/40',  text: 'text-slate-400',  medal: '🥈', pt: 'sm:pt-7' },
  { ring: 'ring-amber-700', bg: 'from-amber-800/15 to-slate-900', border: 'border-amber-700/30', text: 'text-amber-700', medal: '🥉', pt: 'sm:pt-0' },
]

function formatDate(iso: string) {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

function Avatar({ user, size = 36 }: { user: Entry; size?: number }) {
  return <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size={size} frameEffect={user.frameEffect} />
}

function usernameStyle(user: Entry): React.CSSProperties {
  const theme = getProfileTheme(user.themeName)
  const fontFamily = getFontFamily(user.fontName)
  const style: React.CSSProperties = {}
  if (user.themeName) style.color = theme.xpColor
  if (fontFamily) style.fontFamily = fontFamily
  return style
}

export default function LeaderboardPage() {
  const [data, setData] = useState<LeaderboardData | null>(null)
  const [sort, setSort] = useState<SortField>('level')
  const [page, setPage] = useState(1)
  const [seasons, setSeasons] = useState<SeasonMeta[]>([])
  const [selectedSeasonId, setSelectedSeasonId] = useState<'current' | number>('current')

  // Load past seasons once
  useEffect(() => {
    fetch('/api/seasons').then((r) => r.json()).then(setSeasons)
  }, [])

  // Load leaderboard data whenever sort/page/season changes
  useEffect(() => {
    setData(null)
    const seasonParam = selectedSeasonId === 'current' ? '' : `&season=${selectedSeasonId}`
    fetch(`/api/leaderboard?sort=${sort}&page=${page}${seasonParam}`)
      .then((r) => r.json())
      .then(setData)
  }, [sort, page, selectedSeasonId])

  const isHistorical = selectedSeasonId !== 'current'
  const sortConf = SORT_CONFIG.find((s) => s.key === sort)!
  const top3 = data?.users.slice(0, 3) ?? []
  const showPodium = page === 1 && top3.length === 3
  const listUsers = showPodium ? (data?.users.slice(3) ?? []) : (data?.users ?? [])
  const pastSeasons = seasons.filter((s) => s.endedAt !== null)

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 -rotate-2 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] shadow-[2px_2px_0_var(--gg-shadow)]">
          <Trophy className="h-5 w-5 text-[#141118]" />
        </div>
        <div>
          <h1 className="font-display text-3xl uppercase tracking-[1px]" style={{ textShadow: '3px 3px 0 var(--gg-numshadow)' }}>Tablica wyników</h1>
          <p className="gg-meta mt-1">{data ? `${data.total} ${isHistorical ? 'wpisów' : 'graczy'}` : 'Ładowanie…'}</p>
        </div>
      </div>

      {/* Season selector — only visible when ≥1 past season exists */}
      {pastSeasons.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => { setSelectedSeasonId('current'); setPage(1) }}
            className={`flex-shrink-0 border-2 border-[var(--gg-edge)] px-4 py-1.5 font-ui text-sm font-bold uppercase tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform hover:-translate-y-0.5 ${
              selectedSeasonId === 'current'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
            }`}
          >
            Aktualny sezon
          </button>
          {pastSeasons.map((s) => (
            <button
              key={s.id}
              onClick={() => { setSelectedSeasonId(s.id); setPage(1) }}
              className={`flex-shrink-0 border-2 border-[var(--gg-edge)] px-4 py-1.5 font-ui text-sm font-bold uppercase tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform hover:-translate-y-0.5 ${
                selectedSeasonId === s.id
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
              }`}
            >
              Sezon {s.number}
            </button>
          ))}
        </div>
      )}

      {/* Date range banner for historical season */}
      {isHistorical && data?.season && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/60 border-2 border-[var(--gg-edge)] text-xs text-slate-400">
          <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <span>
            Sezon {data.season.number} · {formatDate(data.season.startedAt)} – {formatDate(data.season.endedAt)}
          </span>
        </div>
      )}

      {/* Sort pills — hidden for historical view */}
      {!isHistorical && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SORT_CONFIG.map((s) => (
            <button
              key={s.key}
              onClick={() => { setSort(s.key); setPage(1) }}
              className={`flex-shrink-0 border-2 border-[var(--gg-edge)] px-4 py-1.5 font-ui text-sm font-bold uppercase tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform hover:-translate-y-0.5 ${
                sort === s.key
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Skeleton */}
      {!data && (
        <div className="space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-[4px] border-2 border-[var(--gg-edge)] bg-[var(--gg-card)]" />
          ))}
        </div>
      )}

      {data && (
        <>
          {/* Podium (page 1) — visible on all screens */}
          {showPodium && (
            <div className="grid grid-cols-3 gap-2 sm:gap-3 sm:items-end">
              {([top3[1], top3[0], top3[2]] as Entry[]).map((user, podiumIdx) => {
                if (!user) return <div key={podiumIdx} />
                const origIdx = [1, 0, 2][podiumIdx]
                const c = PODIUM[origIdx]
                return (
                  <div
                    key={user.id}
                    className={`relative bg-gradient-to-b ${c.bg} border ${c.border} rounded-[4px] p-2 sm:p-4 flex flex-col items-center gap-1 sm:gap-2 overflow-hidden shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${c.pt}`}
                  >
                    {user.themeName && (() => {
                      const theme = getProfileTheme(user.themeName)
                      return (
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{ ...theme.backgroundStyle, opacity: 0.4, zIndex: 0 }}
                        />
                      )
                    })()}
                    <span className="relative text-2xl sm:text-4xl">{c.medal}</span>
                    <div className={`relative rounded-full overflow-visible ${user.frameEffect ? '' : `ring-2 ${c.ring} ring-offset-2 ring-offset-slate-950`}`}>
                      <Avatar user={user} size={40} />
                    </div>
                    <Link href={`/profile/${user.username}`} className="relative font-bold text-xs sm:text-sm truncate max-w-full px-1 transition-colors hover:opacity-80" style={usernameStyle(user)}>{user.displayName || user.username}</Link>
                    {user.titleName && (
                      <div className="relative">
                        <TitleBadge name={user.titleName} icon={user.titleIcon} effect={user.titleEffect} size="sm" />
                      </div>
                    )}
                    {(user.isAdmin || user.isModerator) && (
                      <div className="relative flex gap-1 flex-wrap justify-center">
                        {user.isAdmin && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none tracking-[1px] text-white">ADMIN</span>}
                        {user.isModerator && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none tracking-[1px] text-[#141118]">MOD</span>}
                      </div>
                    )}
                    <p className={`relative text-xs font-semibold ${c.text}`}>{sortConf.getValue(user)}</p>
                  </div>
                )
              })}
            </div>
          )}

          {/* Rankings list */}
          {listUsers.length > 0 && (
            <div className="gg-surface overflow-hidden">
              {listUsers.map((user, i) => {
                const isMe = data.callerEntry?.id === user.id
                return (
                  <div
                    key={user.id}
                    className={`relative grid items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3 border-b-2 border-dashed border-[var(--gg-rule)] last:border-0 transition-colors ${
                      isMe
                        ? 'bg-indigo-500/10 border-l-2 border-l-indigo-500'
                        : i % 2 === 1 ? 'bg-slate-800/20' : ''
                    }`}
                    style={{ gridTemplateColumns: '32px 32px 1fr auto' }}
                  >
                    {/* Theme row background — full pattern fades from right (visible) to transparent left */}
                    {user.themeName && (() => {
                      const theme = getProfileTheme(user.themeName)
                      return (
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            ...theme.backgroundStyle,
                            WebkitMaskImage: 'linear-gradient(to left, #fff 0%, transparent 65%)',
                            maskImage: 'linear-gradient(to left, #fff 0%, transparent 65%)',
                            opacity: 0.85,
                            zIndex: 0,
                          }}
                        />
                      )
                    })()}
                    <span className={`relative text-center font-num text-base ${user.rank <= 3 ? 'text-[var(--gg-yellow)]' : 'text-slate-500'}`}>
                      #{user.rank}
                    </span>
                    <div className="relative"><Avatar user={user} size={32} /></div>
                    <div className="relative min-w-0">
                      <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                        <Link href={`/profile/${user.username}`} className="font-semibold truncate text-sm transition-colors hover:opacity-80" style={usernameStyle(user)}>{user.displayName || user.username}</Link>
                        {user.titleName && <TitleBadge name={user.titleName} icon={user.titleIcon} effect={user.titleEffect} size="sm" />}
                        {user.isAdmin && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none tracking-[1px] text-white">ADMIN</span>}
                        {user.isModerator && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none tracking-[1px] text-[#141118]">MOD</span>}
                      </div>
                      <p className="text-xs text-slate-500">Lv. {user.level}</p>
                    </div>
                    <span className="relative whitespace-nowrap text-right font-num text-base text-slate-200">
                      {sortConf.getValue(user)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          {/* My rank if not in view — hidden for historical */}
          {!isHistorical && data.callerRank && !data.users.find((u) => u.id === data.callerEntry?.id) && data.callerEntry && (
            <div className="flex items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] px-4 py-3 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
              <span className="w-10 font-num text-base text-white">#{data.callerRank}</span>
              <Avatar user={data.callerEntry} size={32} />
              <span className="text-slate-300 text-sm flex-1 truncate">{data.callerEntry.displayName || data.callerEntry.username}</span>
              <span className="text-sm font-bold text-slate-200 whitespace-nowrap">{sortConf.getValue(data.callerEntry)}</span>
            </div>
          )}

          {/* Pagination */}
          {data.pages > 1 && (
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
                className="flex h-9 w-9 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-slate-400 text-sm font-medium tabular-nums">{page} / {data.pages}</span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page >= data.pages}
                className="flex h-9 w-9 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
