'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGEmptyState, GGGrain, GGHeading, GGMeta, GGNum } from '@/components/gg'
import { PlayerChip } from '@/components/player'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import TitleBadge from '@/components/TitleBadge'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import JoinClanModal from '@/features/clans/JoinClanModal'

interface Reward {
  id: number
  tier: number
  pointsNeeded: number
  name: string
  icon: string
  rewardType: string
  rewardValue: number
  itemCategory: string | null
  titleEffect: string | null
  isChest: boolean
  unlocked: boolean
  claimed: boolean
  claimable: boolean
}

interface ClanDetail {
  season: number
  /** "Sezon „Plan lekcji”", from the Season table. */
  seasonLabel: string
  clan: { id: number; slug: string; name: string; color: string; motto: string; isActive: boolean }
  total: number
  tier: number
  maxPoints: number
  memberCount: number
  me: { isMember: boolean; myPoints: number; eligible: boolean; minContribution: number }
  rewards: Reward[]
  top: { rank: number; points: number; id: number; username: string; displayName: string; avatarUrl: string | null; stillMember: boolean; isMe: boolean; cosmetics?: PlayerCosmetics }[]
}

const nf = (n: number) => n.toLocaleString('pl-PL')

/** Art for a tier: the real currency art where there is one, else the reward's emoji. */
function RewardArt({ r }: { r: Reward }) {
  const src =
    r.rewardType === 'coins' ? ggArt('coin')
    : r.rewardType === 'gems' ? ggArt('gem')
    : r.rewardType === 'xp' ? ggArt('xpOrb')
    : r.isChest ? ggIcon('fun', 'treasure-chest')
    : null
  if (r.itemCategory === 'title') {
    return <TitleBadge name={r.name.replace(/^Tytuł „|”$/g, '')} icon={r.icon} effect={r.titleEffect} size="md" />
  }
  if (src) {
    /* eslint-disable-next-line @next/next/no-img-element */
    return <img src={src} alt="" aria-hidden draggable={false} className="h-[58px] w-[58px] object-contain" />
  }
  return <span className="text-[44px] leading-none">{r.icon}</span>
}

const FALLBACK_COLOR = '#FF3D9A'

/**
 * The class banner's frame. It is the first child of every branch the page
 * renders (loading, missing, loaded), so it mounts once and stays mounted.
 * GGGrain loses its WebGL context in cleanup, so a frame thrown away after the
 * fetch would leave a dead white canvas behind; its colour updates live instead.
 */
function BannerFrame({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pt-8">
      <Link href="/klasy" className="mb-3 inline-block font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] no-underline">
        ← Wszystkie klasy
      </Link>
      <div className="relative -rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
        <GGGrain colors={[color, '#7B2FF2', '#B18FE0']} back="#140B20" softness={0.85} intensity={0.55} grain={0.6} className="absolute inset-0" />
        {children}
      </div>
    </div>
  )
}

function TierCard({ r, color, eligible, isMember, claiming, onClaim }: {
  r: Reward
  color: string
  eligible: boolean
  isMember: boolean
  claiming: number | null
  onClaim: (id: number) => void
}) {
  const state = r.claimed ? 'claimed' : r.claimable ? 'claimable' : r.unlocked ? 'unlocked' : 'locked'
  return (
    <div
      className={cn(
        'relative flex min-h-[200px] w-[150px] flex-none flex-col items-center justify-center gap-[9px] rounded-[4px] px-2.5 py-3.5 text-center',
        r.tier % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]',
        state === 'claimed' && 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-muted)] opacity-75 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]',
        state === 'claimable' && 'gg-claimable border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-card)] text-[var(--gg-ink)]',
        state === 'unlocked' && 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]',
        state === 'locked' && (r.tier === 10
          ? 'border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-deep)] text-white shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
          : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)] opacity-85'),
      )}
    >
      <span
        className="border-2 border-[var(--gg-edge)] px-2 py-0.5 font-num text-[11px] tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]"
        style={{ background: r.unlocked ? color : 'var(--gg-purple)' }}
      >
        {r.tier === 10 ? '★ Nagroda 10' : `Nagroda ${r.tier}`}
      </span>
      <span className="flex h-[66px] items-center justify-center">
        <RewardArt r={r} />
      </span>
      <span className="font-ui text-xs font-bold leading-[1.25]">{r.name}</span>
      {state === 'claimed' && (
        <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
          ✓ Odebrano
        </span>
      )}
      {state === 'claimable' && (
        <button
          type="button"
          onClick={() => onClaim(r.id)}
          disabled={claiming === r.id}
          className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-[5px] font-display text-xs uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform hover:-translate-y-0.5 disabled:opacity-50"
        >
          {claiming === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
          Odbierz
        </button>
      )}
      {state === 'unlocked' && (
        <span className="border-2 border-dashed border-[var(--gg-pink)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
          {isMember && !eligible ? 'Odblokowane · daj klasie więcej pkt' : 'Odblokowane'}
        </span>
      )}
      {state === 'locked' && (
        <span className="border-2 border-dashed border-[var(--gg-sketch)] px-[7px] py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          {nf(r.pointsNeeded)} pkt klasy
        </span>
      )}
    </div>
  )
}

export default function ClassPage() {
  const { slug } = useParams<{ slug: string }>()
  const app = useAppStateOptional()
  const [data, setData] = useState<ClanDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [claiming, setClaiming] = useState<number | null>(null)
  const [joining, setJoining] = useState(false)
  const [rules, setRules] = useState<{ dailyCap: number; switchCooldownDays: number } | null>(null)
  const [hasClan, setHasClan] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch(`/api/clans/${encodeURIComponent(slug)}`)
    if (!res.ok) {
      setMissing(true)
      return
    }
    setData(await res.json())
  }, [slug])

  useEffect(() => {
    load()
  }, [load])

  // The join dialog needs the shared rules and whether this is a switch.
  useEffect(() => {
    if (!data || data.me.isMember) return
    fetch('/api/clans')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return
        setRules(d.rules)
        setHasClan(Boolean(d.mine))
      })
      .catch(() => {})
  }, [data])

  async function claim(rewardId: number) {
    setClaiming(rewardId)
    try {
      const res = await fetch('/api/clans/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rewardId }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(body.error ?? 'Nie udało się odebrać nagrody')
        return
      }
      toast.success(`Odebrano: ${body.reward?.name ?? 'nagroda'}`)
      app?.sync()
      await load()
    } finally {
      setClaiming(null)
    }
  }

  if (missing || !data) {
    return (
      <div className="flex flex-col pb-16">
        <BannerFrame color={FALLBACK_COLOR}>
          <div className="relative flex min-h-[176px] items-center justify-center p-7">
            {missing ? (
              <span className="font-display text-2xl uppercase tracking-[1px] text-white">Nie ma takiej klasy</span>
            ) : (
              <Loader2 className="h-8 w-8 animate-spin text-white" />
            )}
          </div>
        </BannerFrame>
      </div>
    )
  }

  const { clan, me } = data
  const next = data.rewards.find((r) => !r.unlocked)
  const prev = [...data.rewards].reverse().find((r) => r.unlocked)
  const from = prev?.pointsNeeded ?? 0
  const pct = next ? Math.min(100, ((data.total - from) / (next.pointsNeeded - from)) * 100) : 100
  const toClaim = data.rewards.filter((r) => r.claimable).length

  return (
    <div className="flex flex-col pb-16">
      {/* ── Banner, tinted with the class colour ─────────────────────── */}
      <BannerFrame color={clan.color}>
          <div className="relative flex flex-col gap-6 p-7 md:flex-row md:items-center">
            <span
              className="flex h-28 w-28 flex-none -rotate-3 items-center justify-center border-[3px] border-[#141118] font-display text-4xl text-white shadow-[0_0_0_3px_#F3ECDE,6px_7px_0_rgb(0_0_0_/_0.45)]"
              style={{ background: clan.color, textShadow: '3px 3px 0 rgb(0 0 0 / 0.35)' }}
            >
              {clan.name}
            </span>
            <div className="min-w-0 flex-1">
              <span className="inline-block -rotate-2 border-2 border-[#141118] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
                Karnet klasy · {data.seasonLabel} · {data.memberCount} {data.memberCount === 1 ? 'osoba' : 'osób'}
              </span>
              <h1 className="mt-3 font-display text-[clamp(1.75rem,3.6vw,2.625rem)] uppercase leading-none tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
                Klasa {clan.name}
              </h1>
              {clan.motto && <p className="mt-1.5 font-ui text-sm italic text-[#F1E7FF]">„{clan.motto}”</p>}
              <div className="mt-4 flex max-w-[480px] flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                  <span>{nf(data.total)} pkt · {data.tier}/10 nagród</span>
                  <span>{next ? `do nagrody ${next.tier}: ${nf(next.pointsNeeded - data.total)}` : 'komplet!'}</span>
                </div>
                <div className="relative h-5 overflow-hidden rounded-xl bg-black/45 shadow-[inset_2px_3px_5px_rgb(0_0_0_/_0.5)]">
                  <div
                    className="absolute inset-y-[3px] left-[3px] rounded-[9px] shadow-[inset_0_2px_3px_rgb(255_255_255_/_0.4)]"
                    style={{ width: `calc(${Math.max(pct, 2)}% - 6px)`, background: `repeating-linear-gradient(45deg, ${clan.color} 0 12px, #FF3D9A 12px 24px)` }}
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-none flex-col items-start gap-2.5 md:items-center">
              {me.isMember ? (
                <>
                  <span className="-rotate-3 font-hand text-2xl text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                    {toClaim > 0 ? `${toClaim} do odebrania ✦` : `dałeś ${nf(me.myPoints)} pkt`}
                  </span>
                  <Link
                    href="/game"
                    className="inline-flex -rotate-1 items-center gap-2 rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-[22px] py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)]"
                  >
                    Graj dla klasy
                  </Link>
                </>
              ) : clan.isActive ? (
                <button
                  type="button"
                  disabled={!rules}
                  onClick={() => setJoining(true)}
                  className="inline-flex -rotate-1 cursor-pointer items-center gap-2 rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-pink)] px-[22px] py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)] disabled:opacity-50"
                >
                  {hasClan ? 'Przejdź do tej klasy' : 'Dołącz do klasy'}
                </button>
              ) : (
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">Klasa zarchiwizowana</span>
              )}
            </div>
          </div>
      </BannerFrame>

      {/* Why a member cannot claim yet, said before they find a greyed button. */}
      {me.isMember && !me.eligible && (
        <div className="mx-auto mt-6 w-full max-w-[1180px] px-4">
          <div className="flex flex-wrap items-center gap-3 border-[3px] border-dashed border-[var(--gg-pink)] p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-10" />
            <span className="font-ui text-[14px] text-[var(--gg-ink)]">
              Żeby odbierać nagrody, daj klasie co najmniej <b>{nf(me.minContribution)} pkt</b> w tym sezonie.
              Masz {nf(me.myPoints)}. To mniej więcej jedna dobra gra.
            </span>
          </div>
        </div>
      )}

      {/* ── The pass ─────────────────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1180px] px-4">
        <div className="mb-1 mt-8 flex items-center gap-3">
          <GGHeading level={2} className="m-0 text-2xl">Karnet {clan.name}</GGHeading>
          <GGMeta className="inline">10 nagród, wspólnie</GGMeta>
          <span className="gg-rule min-w-10 flex-1" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1180px] overflow-x-auto px-4 pb-2">
        <div className="flex w-max items-stretch gap-3.5 px-2 py-5">
          {data.rewards.map((r) => (
            <TierCard key={r.id} r={r} color={clan.color} eligible={me.eligible} isMember={me.isMember} claiming={claiming} onClaim={claim} />
          ))}
        </div>
      </div>

      {/* ── Who carried the class ────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1180px] px-4 pt-6">
        <div className="-rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
          <div className="flex items-center justify-between border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-2.5">
            <span className="font-num text-[13px] tracking-[2px] text-white">KTO NAJWIĘCEJ DAŁ KLASIE</span>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">{data.seasonLabel}</span>
          </div>
          {data.top.length === 0 ? (
            <div className="p-6">
              <GGEmptyState title="Nikt jeszcze nie zagrał dla tej klasy" hint="Pierwsza gra ustawia ranking." />
            </div>
          ) : (
            data.top.map((t) => (
              <Link
                key={t.id}
                href={`/profile/${t.username}`}
                className={cn(
                  'flex items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2.5 no-underline last:border-b-0 hover:bg-[var(--gg-paper)]',
                  t.isMe && 'bg-[var(--gg-yellow)] hover:bg-[var(--gg-yellow)]',
                )}
              >
                <GGNum className={cn('w-8 flex-none text-sm', t.isMe ? 'text-[#141118]' : 'text-[var(--gg-muted)]')}>#{t.rank}</GGNum>
                {/* The row is the link; the chip inside is just the player. */}
                <PlayerChip
                  player={t}
                  size="sm"
                  href={null}
                  avatarSize={32}
                  meta={t.stillMember ? undefined : 'zmienił klasę'}
                  className="flex-1"
                  nameClassName={t.isMe ? 'text-[#141118]' : undefined}
                  metaClassName={t.isMe ? 'text-[#141118]/70' : undefined}
                />
                <GGNum className={cn('text-[15px]', t.isMe ? 'text-[#141118]' : 'text-[var(--gg-ink)]')}>{nf(t.points)}</GGNum>
              </Link>
            ))
          )}
        </div>
      </div>

      {joining && rules && (
        <JoinClanModal
          target={{ id: clan.id, name: clan.name, color: clan.color }}
          switching={hasClan}
          rules={rules}
          onClose={() => setJoining(false)}
          onJoined={() => {
            setJoining(false)
            load()
          }}
        />
      )}
    </div>
  )
}
