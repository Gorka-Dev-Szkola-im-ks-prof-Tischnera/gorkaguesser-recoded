'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import {
  GGEmptyState,
  GGHeading,
  GGIcon,
  GGMeta,
  GGNum,
  GGStepNumber,
  GGSticker,
  GGSurface,
} from '@/components/gg'
import { ggRewardToast } from '@/components/gg/GGRewardToast'
import { PlayerChip } from '@/components/player'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'

interface ReferredUser {
  id: number
  username: string
  displayName?: string
  avatarUrl?: string | null
  cosmetics?: PlayerCosmetics | null
  joinedAt: string
  gamesPlayed: number
  totalPlaytimeMs: number
  qualified: boolean
  selfRewarded: boolean
  partnerRewarded: boolean
}

interface ReferralStats {
  referralCode: string
  totalReferred: number
  qualified: number
  pendingClaim: number
  totalEarned: number
  rewardPerReferral: { coins: number; gems: number }
  qualifyRequirements: { games: number; playtimeMs: number }
  referredUsers: ReferredUser[]
}

function formatMs(ms: number): string {
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

/** Dashed tape rule running off to the right of a coloured section heading. */
function SectionRule({
  title,
  colour,
  action,
}: {
  title: string
  colour: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <h2 className="m-0 font-display text-xl uppercase tracking-[1px]" style={{ color: colour }}>
        {title}
      </h2>
      <span
        aria-hidden
        className="h-[3px] min-w-8 flex-1"
        style={{ background: `repeating-linear-gradient(90deg, ${colour} 0 12px, transparent 12px 20px)` }}
      />
      {action}
    </div>
  )
}

/** Candy-striped meter — the design's two-tone qualification bars. */
function CandyBar({ percent, from, to }: { percent: number; from: string; to: string }) {
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div
      className="gg-track h-3 flex-1"
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span
        className="absolute inset-y-[2px] left-[2px] rounded-md"
        style={{
          width: `calc(${Math.max(pct, 2)}% - 4px)`,
          background: `repeating-linear-gradient(45deg, ${from} 0 8px, ${to} 8px 16px)`,
        }}
      />
    </div>
  )
}

function QualifyProgress({ user, requirements }: { user: ReferredUser; requirements: { games: number; playtimeMs: number } }) {
  const gamesPct = Math.min(100, (user.gamesPlayed / requirements.games) * 100)
  const timePct = Math.min(100, (user.totalPlaytimeMs / requirements.playtimeMs) * 100)
  const best = Math.max(gamesPct, timePct)

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center gap-2.5">
        <span className="w-[62px] flex-none font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Gry {user.gamesPlayed}/{requirements.games}
        </span>
        <CandyBar percent={gamesPct} from="var(--gg-yellow)" to="var(--gg-orange)" />
      </div>
      <div className="flex items-center gap-2.5">
        <span className="w-[62px] flex-none font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Czas {formatMs(user.totalPlaytimeMs)}
        </span>
        <CandyBar percent={timePct} from="var(--gg-cyan)" to="var(--gg-purple)" />
      </div>
      <GGMeta>
        {best >= 100
          ? 'Warunek spełniony ✓'
          : `${Math.round(best)}%, potrzeba ${best === gamesPct ? `${requirements.games - user.gamesPlayed} gier` : `jeszcze ${formatMs(requirements.playtimeMs - user.totalPlaytimeMs)}`}`}
      </GGMeta>
    </div>
  )
}

export default function ReferralsPage() {
  const [stats, setStats] = useState<ReferralStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState(false)
  const [copied, setCopied] = useState(false)

  const referralUrl = stats
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/register/referral/${stats.referralCode}`
    : ''

  useEffect(() => {
    fetch('/api/referrals')
      .then(r => r.json())
      .then(setStats)
      .catch(() => toast.error('Nie udało się załadować danych'))
      .finally(() => setLoading(false))
  }, [])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(referralUrl)
      setCopied(true)
      toast.success('Link skopiowany!')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error('Nie udało się skopiować')
    }
  }

  async function claimRewards() {
    setClaiming(true)
    try {
      const res = await fetch('/api/referrals/claim', { method: 'POST' })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error ?? 'Błąd')
      } else if (j.claimed === 0) {
        toast.info('Brak nagród do odebrania')
      } else {
        ggRewardToast({
          tape: 'Polecenia',
          title: 'Nagrody odebrane!',
          note: `Za ${j.claimed} zaproszonych graczy`,
          coins: j.coinsEarned,
          gems: j.gemsEarned,
        })
        // Refresh stats
        const fresh = await fetch('/api/referrals').then(r => r.json())
        setStats(fresh)
      }
    } finally {
      setClaiming(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2.5">
        {[0, 0.15, 0.3, 0.45].map((delay, i) => (
          <span
            key={delay}
            aria-hidden
            className="h-3.5 w-3.5 border-2 border-[var(--gg-edge)]"
            style={{
              background: ['var(--gg-pink)', 'var(--gg-yellow)', 'var(--gg-lime)', 'var(--gg-cyan)'][i],
              animation: `ggbounce 1s ease-in-out ${delay}s infinite`,
            }}
          />
        ))}
        <span className="sr-only">Ładowanie…</span>
      </div>
    )
  }

  if (!stats) return null

  const pendingUsers = stats.referredUsers.filter(u => u.qualified && !u.partnerRewarded)
  const rewardedUsers = stats.referredUsers.filter(u => u.partnerRewarded)
  const pendingQualify = stats.referredUsers.filter(u => !u.qualified)

  const steps = [
    { n: 1, tone: 'pink' as const, tilt: '-rotate-[0.5deg]', text: 'Skopiuj swój link polecający i wyślij go ziomkowi' },
    { n: 2, tone: 'yellow' as const, tilt: 'rotate-[0.4deg]', text: `Ziomek zakłada konto i gra ${stats.qualifyRequirements.games} gier albo 1 godzinę` },
    { n: 3, tone: 'lime' as const, tilt: '-rotate-[0.4deg]', text: `Oboje dostajecie po ${stats.rewardPerReferral.coins} monet i ${stats.rewardPerReferral.gems} gemów` },
  ]

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-9 pb-24 sm:px-[clamp(1rem,4vw,2.5rem)]">

      {/* ── HEADER ─────────────────────────────────────────────────────── */}
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <GGHeading level={1} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-lime)' }}>
          Zaproś znajomych
        </GGHeading>
        <GGSticker art="blobCelebrate" rotate={-6} float={4.2} className="w-[68px]" />
      </div>

      {/* ── HOW IT WORKS ───────────────────────────────────────────────── */}
      <div className="mb-7 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
        {steps.map(({ n, tone, tilt, text }) => (
          <div
            key={n}
            className={`flex items-center gap-3.5 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${tilt}`}
          >
            <GGStepNumber n={n} tone={tone} size={46} />
            <span className="font-ui text-[13px] leading-[1.45] text-[var(--gg-muted)]">{text}</span>
          </div>
        ))}
      </div>

      {/* ── REFERRAL LINK ──────────────────────────────────────────────── */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rotate-[0.3deg] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-3.5 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-lime)]">Twój link:</span>
        <span className="min-w-[220px] flex-1 select-all truncate font-mono text-[13px] text-white">
          {referralUrl}
        </span>
        <button
          type="button"
          onClick={copyLink}
          className="flex-none cursor-pointer border-[3px] border-[#141118] bg-[var(--gg-lime)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
        >
          {copied ? 'Skopiowano' : 'Skopiuj'}
        </button>
      </div>

      <GGMeta className="mb-3">
        Twój kod: <span className="text-[var(--gg-yellow)]">{stats.referralCode}</span> · link działa pod adresem
        /register/referral/{stats.referralCode}
      </GGMeta>

      {/* QR code and the phone's share sheet live on /znajomi (Zaproś). */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link
          href="/znajomi?tab=zapros"
          className="gg-press inline-flex min-h-11 items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-4 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[3px_4px_0_var(--gg-shadow)]"
        >
          <GGIcon group="emoji" name="peace-hand" size={18} />
          Kod QR i udostępnianie
        </Link>
        <span className="font-ui text-[13px] text-[var(--gg-muted)]">
          Kto założy konto z Twojego linku, od razu wyśle Ci zaproszenie do znajomych.
        </span>
      </div>

      {/* ── STAT TILES ─────────────────────────────────────────────────── */}
      <div className="mb-8 grid max-w-[560px] grid-cols-3 gap-3">
        {[
          { value: stats.totalReferred, label: 'Zaproszonych', colour: 'var(--gg-ink)', tilt: '-rotate-[0.8deg]' },
          { value: stats.qualified, label: 'Zaliczonych', colour: 'var(--gg-lime)', tilt: 'rotate-[0.6deg]' },
          { value: rewardedUsers.length * stats.rewardPerReferral.coins, label: 'Monet zdobytych', colour: 'var(--gg-yellow)', tilt: '-rotate-[0.5deg]' },
        ].map(({ value, label, colour, tilt }) => (
          <div
            key={label}
            className={`rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}
          >
            <GGNum className="block text-2xl" style={{ color: colour }}>{value}</GGNum>
            <GGMeta className="mt-1">{label}</GGMeta>
          </div>
        ))}
      </div>

      {/* ── READY TO CLAIM ─────────────────────────────────────────────── */}
      {pendingUsers.length > 0 && (
        <>
          <SectionRule
            title="Do odebrania"
            colour="var(--gg-lime)"
            action={
              <button
                type="button"
                onClick={claimRewards}
                disabled={claiming}
                className="-rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-4 py-2 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : `Odbierz wszystko (+${pendingUsers.length * stats.rewardPerReferral.coins})`}
              </button>
            }
          />
          <div className="mb-6 flex flex-col gap-2.5">
            {pendingUsers.map(u => (
              <div
                key={u.id}
                className="flex -rotate-[0.3deg] items-center gap-3.5 rounded-[4px] border-[3px] border-[var(--gg-lime)] bg-[var(--gg-card)] px-4 py-3 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]"
              >
                <PlayerChip
                  player={u}
                  size="md"
                  avatarSize={34}
                  showTag={false}
                  meta={`Zaliczone! ${u.gamesPlayed} gier · ${formatMs(u.totalPlaytimeMs)}`}
                  metaClassName="text-[var(--gg-lime-ink)] dark:text-[var(--gg-lime)]"
                  className="flex-1"
                />
                <span className="flex flex-none items-center gap-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggArt('coin')} alt="monety" draggable={false} className="w-4 flex-none" />
                  <GGNum className="text-base text-[var(--gg-yellow)]">+{stats.rewardPerReferral.coins}</GGNum>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggArt('gem')} alt="gemy" draggable={false} className="ml-1.5 w-4 flex-none" />
                  <GGNum className="text-base text-[var(--gg-cyan)]">+{stats.rewardPerReferral.gems}</GGNum>
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── IN PROGRESS ────────────────────────────────────────────────── */}
      {pendingQualify.length > 0 && (
        <>
          <SectionRule title={`W trakcie (${pendingQualify.length})`} colour="var(--gg-yellow)" />
          <div className="mb-6 flex flex-col gap-2.5">
            {pendingQualify.map(u => (
              <GGSurface key={u.id} tilt="r" className="px-4 py-3">
                <div className="mb-2 flex items-center gap-3">
                  <PlayerChip
                    player={u}
                    size="md"
                    avatarSize={34}
                    meta={`Dołączył ${new Date(u.joinedAt).toLocaleDateString('pl-PL')}`}
                    className="flex-1"
                  />
                  <span className="gg-tape flex-none bg-[var(--gg-yellow)] text-[#141118]">W trakcie</span>
                </div>
                <QualifyProgress user={u} requirements={stats.qualifyRequirements} />
              </GGSurface>
            ))}
          </div>
        </>
      )}

      {/* ── PAID OUT ───────────────────────────────────────────────────── */}
      {rewardedUsers.length > 0 && (
        <>
          <SectionRule title={`Nagrodzone (${rewardedUsers.length})`} colour="var(--gg-meta)" />
          <div className="mb-6 flex flex-col gap-2.5">
            {rewardedUsers.map(u => (
              <div
                key={u.id}
                className="flex -rotate-[0.3deg] items-center gap-3.5 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-4 py-3 opacity-70 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
              >
                <PlayerChip player={u} size="sm" avatarSize={30} className="flex-1" />
                <span className="gg-tape flex-none bg-[var(--gg-lime)] text-[#141118]">
                  ✓ Wypłacone +{stats.rewardPerReferral.coins}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── EMPTY ──────────────────────────────────────────────────────── */}
      {stats.totalReferred === 0 && (
        <div className="gg-sketch mb-6">
          <GGEmptyState
            icon={
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-[52px] opacity-70" />
            }
            title="nikogo tu nie ma"
            hint="Wyślij link, a lista zaproszonych pojawi się tutaj"
            className="py-14"
          />
        </div>
      )}

      <div className="flex justify-center pt-2">
        <Link
          href="/home"
          className="inline-flex items-center gap-2 border-b-[3px] border-dashed border-[var(--gg-rule)] px-1 py-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('ui', 'arrow-left')} alt="" aria-hidden draggable={false} className="w-4" />
          Wróć do strony głównej
        </Link>
      </div>
    </div>
  )
}
