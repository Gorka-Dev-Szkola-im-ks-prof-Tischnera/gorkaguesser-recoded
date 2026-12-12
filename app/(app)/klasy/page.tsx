'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGEmptyState, GGGrain, GGHeading, GGMeta, GGNum } from '@/components/gg'
import JoinClanModal, { type JoinTarget } from '@/features/clans/JoinClanModal'

interface ClanRow {
  id: number
  slug: string
  name: string
  color: string
  motto: string
  points: number
  members: number
  tier: number
  rank: number
}

interface ClansResponse {
  season: number
  /** "Sezon „Plan lekcji”", from the Season table. */
  seasonLabel: string
  rules: { dailyCap: number; minContribution: number; switchCooldownDays: number; tierPoints: number[] }
  mine: {
    clanId: number
    slug: string
    name: string
    color: string
    joinedAt: string
    switchOpensAt: string
    canSwitch: boolean
    myPoints: number
    todayPoints: number
  } | null
  clans: ClanRow[]
}

const nf = (n: number) => n.toLocaleString('pl-PL')

const BANNER_COLORS: [string, string, string] = ['#7B2FF2', '#22C9E0', '#FF3D9A']

/** Ten pips, one per pass tier. */
function TierPips({ tier, color }: { tier: number; color: string }) {
  return (
    <span className="flex gap-[3px]" aria-label={`${tier} z 10 nagród odblokowanych`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className="h-3 w-2.5 border-2 border-[var(--gg-edge)]"
          style={{ background: i < tier ? color : 'var(--gg-track)' }}
        />
      ))}
    </span>
  )
}

export default function ClassesPage() {
  const [data, setData] = useState<ClansResponse | null>(null)
  const [error, setError] = useState(false)
  const [joining, setJoining] = useState<JoinTarget | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/clans')
    if (!res.ok) {
      setError(true)
      return
    }
    setData(await res.json())
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch, same shape as features/profile/FriendsPanel.tsx
    load()
  }, [load])

  /* The banner is the first child in every branch below, so it mounts once
     and stays mounted while the data loads. GGGrain must not mount on a
     node React is about to throw away: its cleanup loses the WebGL context,
     and in development the remount would come back to a dead canvas. */
  const banner = (
    <>
      {/* ── Banner ───────────────────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1180px] px-4 pt-8">
        <div className="relative -rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
          <GGGrain colors={BANNER_COLORS} back="#140B20" softness={0.85} intensity={0.55} grain={0.6} className="absolute inset-0" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('blobCool')}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute right-[4%] top-[12%] hidden w-[130px] select-none sm:block"
            style={{ ['--r' as string]: '-8deg', transform: 'rotate(-8deg)', filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.35))', animation: 'ggfloat 3.8s ease-in-out infinite' }}
          />
          <div className="relative flex flex-col gap-3 p-7 sm:pr-[180px]">
            <span className="inline-block w-fit -rotate-2 border-2 border-[#141118] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              {data ? `${data.seasonLabel} · ${data.clans.length} ${data.clans.length === 1 ? 'klasa' : 'klas'}` : 'Klasy szkolne'}
            </span>
            <h1 className="m-0 font-display text-[clamp(1.9rem,4vw,2.8rem)] uppercase leading-none tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
              Klasy
            </h1>
            <p className="m-0 max-w-[560px] font-ui text-[15px] leading-relaxed text-[#F1E7FF]">
              Zapisz się do swojej klasy i graj dla niej. Każda gra dorzuca punkty, a cała klasa razem
              odblokowuje 10 nagród swojego karnetu. Każda klasa ma inny karnet.
            </p>
          </div>
        </div>
      </div>
    </>
  )

  if (error || !data) {
    return (
      <div className="flex flex-col pb-16">
        {banner}
        <div className="mx-auto w-full max-w-xl px-4 py-16">
          {error ? (
            <GGEmptyState title="Nie udało się wczytać klas" hint="Odśwież stronę za chwilę." />
          ) : (
            <div className="flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" /></div>
          )}
        </div>
      </div>
    )
  }

  const mine = data.mine
  const myClan = mine ? data.clans.find((c) => c.id === mine.clanId) : undefined
  const nextTierPoints = myClan ? data.rules.tierPoints[myClan.tier] ?? null : null
  const prevTierPoints = myClan && myClan.tier > 0 ? data.rules.tierPoints[myClan.tier - 1] : 0
  const tierPct = myClan && nextTierPoints
    ? Math.min(100, ((myClan.points - prevTierPoints) / (nextTierPoints - prevTierPoints)) * 100)
    : 100
  const canSwitch = mine ? mine.canSwitch : true

  return (
    <div className="flex flex-col pb-16">
      {banner}
      <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-8 px-4 pt-8">
        {/* ── My class ───────────────────────────────────────────────── */}
        {mine && myClan ? (
          <div className="grid -rotate-[0.2deg] gap-5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-5 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)] md:grid-cols-[auto_1fr_auto] md:items-center">
            <Link
              href={`/klasy/${mine.slug}`}
              className="flex h-20 w-20 flex-none -rotate-3 items-center justify-center border-[3px] border-[var(--gg-edge)] font-display text-2xl text-white no-underline shadow-[4px_4px_0_var(--gg-shadow)]"
              style={{ background: mine.color, textShadow: '2px 2px 0 rgb(0 0 0 / 0.35)' }}
            >
              {mine.name}
            </Link>
            <div className="min-w-0">
              <GGMeta>Twoja klasa · miejsce #{myClan.rank}</GGMeta>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                <GGNum className="text-3xl text-[var(--gg-ink)]">{nf(myClan.points)}</GGNum>
                <span className="font-ui text-sm text-[var(--gg-muted)]">
                  pkt klasy · {myClan.tier}/10 nagród
                </span>
              </div>
              <div className="gg-track mt-2" style={{ height: 14 }}>
                <span className="gg-track-fill" style={{ width: `calc(${Math.max(tierPct, 2)}% - 6px)` }} />
              </div>
              <span className="mt-1.5 block font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                {nextTierPoints ? `do nagrody ${myClan.tier + 1}: ${nf(nextTierPoints - myClan.points)} pkt` : 'cały karnet odblokowany'}
                {' · '}Ty: {nf(mine.myPoints)} pkt · dziś {nf(mine.todayPoints)}/{nf(data.rules.dailyCap)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5 md:flex-col">
              <Link
                href={`/klasy/${mine.slug}`}
                className="-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 text-center font-display text-sm uppercase tracking-[1px] text-white no-underline shadow-[3px_4px_0_var(--gg-shadow)]"
              >
                Karnet klasy →
              </Link>
              <Link
                href="/game"
                className="gg-chrome px-4 py-2.5 text-center font-display text-sm uppercase tracking-[1px] no-underline"
              >
                Graj dla {mine.name}
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 border-[3px] border-dashed border-[var(--gg-sketch)] p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('object', 'backpack')} alt="" aria-hidden draggable={false} className="w-14 -rotate-6" />
            <div className="min-w-[220px] flex-1">
              <span className="block font-ui text-[16px] font-bold text-[var(--gg-ink)]">Nie należysz jeszcze do żadnej klasy</span>
              <span className="font-ui text-sm text-[var(--gg-muted)]">Wybierz swoją z listy poniżej. Twoje gry zaczną się liczyć od razu.</span>
            </div>
          </div>
        )}

        {/* ── All classes ────────────────────────────────────────────── */}
        <section>
          <div className="mb-4 flex items-center gap-3">
            <GGHeading level={2} className="m-0 text-2xl">Wszystkie klasy</GGHeading>
            <GGMeta className="inline">ranking sezonu</GGMeta>
            <span className="gg-rule min-w-10 flex-1" />
          </div>

          {data.clans.length === 0 ? (
            <GGEmptyState title="Nie ma jeszcze żadnych klas" hint="Administrator musi je najpierw dodać." />
          ) : (
            <div className="flex flex-col gap-2.5">
              {data.clans.map((c, i) => {
                const isMine = mine?.clanId === c.id
                return (
                  <div
                    key={c.id}
                    className={cn(
                      'flex flex-wrap items-center gap-4 border-[3px] border-[var(--gg-edge)] px-4 py-3 shadow-[3px_4px_0_var(--gg-shadow)] sm:flex-nowrap',
                      i % 2 ? 'rotate-[0.2deg]' : '-rotate-[0.2deg]',
                      isMine ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]',
                    )}
                  >
                    <GGNum className="w-9 flex-none text-lg">#{c.rank}</GGNum>
                    <Link
                      href={`/klasy/${c.slug}`}
                      className="flex h-12 w-14 flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] font-display text-lg text-white no-underline"
                      style={{ background: c.color, textShadow: '2px 2px 0 rgb(0 0 0 / 0.35)' }}
                    >
                      {c.name}
                    </Link>
                    <div className="min-w-[140px] flex-1">
                      <Link href={`/klasy/${c.slug}`} className="font-ui text-[15px] font-bold text-inherit no-underline hover:underline">
                        Klasa {c.name}
                      </Link>
                      <span className="block truncate font-mono text-[11px] font-bold uppercase tracking-[1px] opacity-70">
                        {c.members} {c.members === 1 ? 'osoba' : 'osób'}{c.motto ? ` · ${c.motto}` : ''}
                      </span>
                    </div>
                    <TierPips tier={c.tier} color={c.color} />
                    <GGNum className="w-24 flex-none text-right text-lg">{nf(c.points)}</GGNum>
                    {isMine ? (
                      <span className="w-[92px] flex-none -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] py-1 text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
                        Twoja
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(mine) && !canSwitch}
                        title={mine && !canSwitch ? `Zmiana możliwa od ${new Date(mine.switchOpensAt).toLocaleDateString('pl-PL')}` : undefined}
                        onClick={() => setJoining({ id: c.id, name: c.name, color: c.color })}
                        className="w-[92px] flex-none cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] py-1.5 font-display text-xs uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-edge)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {mine ? 'Zmień' : 'Dołącz'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          {mine && !canSwitch && (
            <p className="mt-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              Klasę możesz zmienić od {new Date(mine.switchOpensAt).toLocaleDateString('pl-PL')}
            </p>
          )}
        </section>

        {/* ── How points work ────────────────────────────────────────── */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ggIcon('fun', 'dice'), title: 'Gra solo', text: '1 pkt za każde 10 pkt wyniku, do 250 za grę' },
            { icon: ggIcon('emoji', 'fist-bump'), title: 'Versus', text: 'tak samo + 40 za wygraną z ludźmi' },
            { icon: ggIcon('fun', 'puzzle'), title: 'Puzzle dnia', text: '60 pkt za ułożenie' },
            { icon: ggIcon('fun', 'chess-pawn'), title: 'Boty', text: '30 za wygraną, 10 za resztę' },
          ].map((s, i) => (
            <div key={s.title} className={cn('flex items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] p-3.5', i % 2 ? 'rotate-[0.4deg]' : '-rotate-[0.4deg]')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.icon} alt="" aria-hidden draggable={false} className="w-10 flex-none" />
              <span>
                <span className="block font-ui text-[14px] font-bold text-[var(--gg-ink)]">{s.title}</span>
                <span className="font-ui text-[13px] text-[var(--gg-muted)]">{s.text}</span>
              </span>
            </div>
          ))}
        </section>
      </div>

      {joining && (
        <JoinClanModal
          target={joining}
          switching={Boolean(mine)}
          rules={data.rules}
          onClose={() => setJoining(null)}
          onJoined={() => {
            setJoining(null)
            load()
          }}
        />
      )}
    </div>
  )
}
