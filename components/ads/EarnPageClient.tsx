'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import RewardedAdModal, { rewardedAdsAvailable } from './RewardedAdModal'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { AD_SUPPORT_NOTE, adSlot } from '@/lib/adSlots'
import { plural } from '@/lib/mapCoverage'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import {
  GGCooldownRing,
  GGHeading,
  GGMeta,
  GGNum,
  GGPanel,
  GGSticker,
  GGSurface,
} from '@/components/gg'
import { ggRewardToast } from '@/components/gg/GGRewardToast'

interface TierStatus {
  tiersClaimed: number
  lastClaimedAt: string | null
  cooldownEndsAt: string | null
  nextTier: number | null
}

interface AdStatus {
  coins: TierStatus
  gems: TierStatus
  multiplier: { usedToday: number }
}

const COIN_REWARDS = [50, 100, 200]
const GEM_REWARDS = [10, 10, 20]
// The real numeric slot from the AdSense dashboard, or null when it is not
// configured for this deployment. See lib/adSlots.ts.
const REWARDED_SLOT_ID = adSlot('rewarded')
// No rewarded unit in a production build means no ad to watch, so the tiers
// say so instead of opening a modal that can only end in "niedostępna".
const ADS_AVAILABLE = rewardedAdsAvailable(REWARDED_SLOT_ID)

/** Ring colour per tier: the design ramps lime → warm/cool → hot per currency. */
const RING_COLOUR: Record<'coins' | 'gems', string[]> = {
  coins: ['var(--gg-lime)', 'var(--gg-yellow)', 'var(--gg-orange)'],
  gems: ['var(--gg-lime)', 'var(--gg-cyan)', 'var(--gg-purple)'],
}

/** Dashed tape rule running off to the right of a coloured section heading. */
function SectionRule({ title, colour, hint }: { title: string; colour: string; hint?: React.ReactNode }) {
  return (
    <div className="mb-3.5 flex flex-wrap items-center gap-3">
      <h2 className="m-0 font-display text-[22px] uppercase tracking-[1px]" style={{ color: colour }}>
        {title}
      </h2>
      {hint}
      <span
        aria-hidden
        className="h-1 min-w-10 flex-1"
        style={{ background: `repeating-linear-gradient(90deg, ${colour} 0 16px, transparent 16px 26px)` }}
      />
    </div>
  )
}

/**
 * Milliseconds left on a cooldown, ticking once a second.
 *
 * The clock lives in state and the remainder is derived from it during
 * render, so nothing calls setState synchronously inside the effect. The
 * first tick is deferred a frame, which also refreshes a clock that went
 * stale while no cooldown was running.
 */
function useCooldownTimer(cooldownEndsAt: string | null) {
  const [now, setNow] = useState<number>(() => Date.now())

  useEffect(() => {
    if (!cooldownEndsAt) return
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 1000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [cooldownEndsAt])

  if (!cooldownEndsAt) return 0
  return Math.max(0, new Date(cooldownEndsAt).getTime() - now)
}

function formatMmSs(ms: number) {
  const totalSec = Math.ceil(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

interface TierCardProps {
  type: 'coins' | 'gems'
  tier: 1 | 2 | 3
  reward: number
  state: 'available' | 'cooldown' | 'claimed' | 'locked'
  cooldownEndsAt: string | null
  onClaim: () => void
}

function TierCard({ type, tier, reward, state, cooldownEndsAt, onClaim }: TierCardProps) {
  const remaining = useCooldownTimer(state === 'cooldown' ? cooldownEndsAt : null)
  const TOTAL_COOLDOWN_MS = 10 * 60 * 1000
  const progress = state === 'cooldown' ? 1 - remaining / TOTAL_COOLDOWN_MS : 0

  const iconSrc = type === 'coins' ? ggArt('coin') : ggArt('gem')
  const currencyLabel = type === 'coins' ? 'MONETY' : 'GEMY'
  const valueColour = type === 'coins' ? 'var(--gg-yellow)' : 'var(--gg-cyan)'
  const tierColour = RING_COLOUR[type][tier - 1]

  const ringPercent =
    state === 'available' || state === 'claimed' ? 100 : state === 'cooldown' ? progress * 100 : 0
  const ringColour = state === 'available' ? 'var(--gg-lime)' : tierColour

  const info =
    state === 'available' ? (ADS_AVAILABLE ? 'GOTOWE · REKLAMA' : 'REKLAMY CHWILOWO NIEDOSTĘPNE')
      : state === 'cooldown' ? 'NASTĘPNA DOSTĘPNA ZA'
        : state === 'claimed' ? `ODEBRANE · ${tier}/3`
          : 'ODBLOKUJ POPRZEDNI PRÓG'

  return (
    <GGSurface
      tilt={tier === 2 ? 'r' : 'l'}
      className={`flex items-center gap-4 p-4 ${state === 'claimed' ? 'opacity-65' : ''} ${state === 'available' && ADS_AVAILABLE ? 'gg-claimable' : ''}`}
    >
      <GGCooldownRing percent={ringPercent} colour={ringColour} size={94}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={iconSrc}
          alt=""
          aria-hidden
          draggable={false}
          className="select-none object-contain"
          style={{ width: type === 'coins' ? 48 : 40 }}
        />
      </GGCooldownRing>

      <div className="min-w-0 flex-1">
        <GGNum className="block text-[22px]" style={{ color: state === 'claimed' ? 'var(--gg-meta)' : valueColour }}>
          +{reward}
        </GGNum>
        <GGMeta className="mt-0.5">{currencyLabel} · {info}</GGMeta>
      </div>

      {state === 'available' && !ADS_AVAILABLE && (
        <span className="flex-none border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2.5 text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Brak reklam
        </span>
      )}
      {state === 'available' && ADS_AVAILABLE && (
        <button
          type="button"
          onClick={onClaim}
          className="flex-none cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-4 py-2.5 font-display text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
        >
          Obejrzyj
        </button>
      )}
      {state === 'cooldown' && (
        <span className="flex-none border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2.5 text-center font-mono text-[11px] font-bold tabular-nums tracking-[1px] text-[var(--gg-meta)]">
          {formatMmSs(remaining)}
        </span>
      )}
      {state === 'claimed' && (
        <span className="gg-tape flex-none bg-[var(--gg-lime)] text-[#141118]">✓ Odebrano</span>
      )}
      {state === 'locked' && (
        <span
          aria-hidden
          className="flex-none border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2.5 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]"
        >
          ·
        </span>
      )}
    </GGSurface>
  )
}

interface RedeemResult {
  coinsAwarded: number
  gemsAwarded: number
}

/** One row of the "how do I earn" explainer panel. */
function GuideRow({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon} alt="" aria-hidden draggable={false} className="mt-0.5 w-12 flex-none self-start select-none object-contain" />
      <div className="min-w-0">
        <p className="m-0 font-ui text-[14px] font-bold text-[var(--gg-ink)]">{title}</p>
        <p className="m-0 mt-1 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">{children}</p>
      </div>
    </div>
  )
}

export default function EarnPageClient({ seasonLabel = null }: { seasonLabel?: string | null } = {}) {
  const [status, setStatus] = useState<AdStatus | null>(null)
  const [activeModal, setActiveModal] = useState<{ type: 'coins' | 'gems'; tier: number } | null>(null)
  const [codeInput, setCodeInput] = useState('')
  const [redeeming, setRedeeming] = useState(false)
  const [redeemResult, setRedeemResult] = useState<RedeemResult | null>(null)

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ads/status')
      if (res.ok) setStatus(await res.json())
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    // First load deferred a tick: fetchStatus sets state, and an effect must
    // not do that synchronously (react-hooks/set-state-in-effect).
    const first = setTimeout(fetchStatus, 0)
    const id = setInterval(fetchStatus, 30_000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [fetchStatus])

  async function handleReward() {
    if (!activeModal) return
    const { type, tier } = activeModal
    setActiveModal(null)
    try {
      const res = await fetch('/api/ads/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, tier }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.error === 'COOLDOWN_ACTIVE') toast.error('Jeszcze nie czas! Poczekaj chwilę.')
        else if (data.error === 'DAILY_CAP_REACHED') toast.error('Osiągnięto dzienny limit.')
        else toast.error('Spróbuj ponownie.')
        return
      }
      ggRewardToast({
        tape: `Poziom ${tier}`,
        title: 'Odebrano!',
        coins: type === 'coins' ? data.coinsAwarded : undefined,
        gems: type === 'gems' ? data.gemsAwarded : undefined,
      })
      fetchStatus()
    } catch {
      toast.error('Błąd połączenia.')
    }
  }

  async function handleRedeem() {
    if (!codeInput.trim() || redeeming) return
    setRedeeming(true)
    setRedeemResult(null)
    try {
      const res = await fetch('/api/codes/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeInput.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msgs: Record<string, string> = {
          INVALID_CODE: 'Nieprawidłowy kod.',
          CODE_EXPIRED: 'Ten kod wygasł.',
          ALREADY_USED: 'Ten kod został już wykorzystany.',
          ALREADY_REDEEMED: 'Już wykorzystałeś ten kod.',
          TOO_MANY_ATTEMPTS: 'Za dużo prób. Spróbuj ponownie za kilka minut.',
        }
        toast.error(msgs[data.error] ?? 'Spróbuj ponownie.')
        return
      }
      setRedeemResult({ coinsAwarded: data.coinsAwarded, gemsAwarded: data.gemsAwarded })
      setCodeInput('')
      ggRewardToast({
        tape: 'Kod',
        title: 'Kod zrealizowany!',
        coins: data.coinsAwarded,
        gems: data.gemsAwarded,
        art: 'ticket',
      })
      setTimeout(() => setRedeemResult(null), 5000)
    } catch {
      toast.error('Błąd połączenia.')
    } finally {
      setRedeeming(false)
    }
  }

  function getTierState(typeStatus: TierStatus, tier: number): 'available' | 'cooldown' | 'claimed' | 'locked' {
    if (typeStatus.tiersClaimed >= tier) return 'claimed'
    if (tier > typeStatus.tiersClaimed + 1) return 'locked'
    if (typeStatus.tiersClaimed === tier - 1) {
      if (!typeStatus.cooldownEndsAt) return 'available'
      return new Date(typeStatus.cooldownEndsAt) > new Date() ? 'cooldown' : 'available'
    }
    return 'locked'
  }

  return (
    <>
      {activeModal && (
        <RewardedAdModal
          adSlotId={REWARDED_SLOT_ID}
          rewardLabel={
            activeModal.type === 'coins'
              ? `+${COIN_REWARDS[activeModal.tier - 1]} monet`
              : `+${GEM_REWARDS[activeModal.tier - 1]} gemów`
          }
          onReward={handleReward}
          onClose={() => setActiveModal(null)}
        />
      )}

      <div className="mx-auto max-w-[1100px] px-4 py-9 pb-24 sm:px-[clamp(1rem,4vw,2.5rem)]">

        {/* ── HEADER ───────────────────────────────────────────────────── */}
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mb-6 inline-flex -rotate-1 cursor-pointer items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] shadow-[3px_3px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-[3px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('ui', 'arrow-left')} alt="" aria-hidden draggable={false} className="w-5" />
          Powrót
        </button>

        <div className="mb-2.5 flex flex-wrap items-end gap-4">
          <GGHeading level={1} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-yellow)' }}>
            Zarabiaj
          </GGHeading>
          <GGSticker art="coinStack" rotate={6} float={4} className="w-[96px]" />
        </div>
        <p className="m-0 mb-3 max-w-[640px] font-ui text-[15px] text-[var(--gg-muted)]">
          Obejrzyj krótką reklamę, odbierz walutę. Wyższe progi płacą lepiej, a między reklamami
          obowiązuje 10 minut przerwy, tyle samo na każdym progu. Limit: 3 reklamy dziennie na walutę.
        </p>
        {/* Why ads at all: one line from lib/adSlots.ts, the long version on /privacy. */}
        <p className="m-0 mb-7 max-w-[640px] border-l-4 border-[var(--gg-yellow)] pl-3 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
          {AD_SUPPORT_NOTE}{' '}
          <Link href="/privacy#cookies" className="inline-flex min-h-11 items-center font-bold text-[var(--gg-link)] underline underline-offset-2">
            Dlaczego są reklamy?
          </Link>
        </p>

        {/* ── COINS ────────────────────────────────────────────────────── */}
        <SectionRule
          title="Monety"
          colour="var(--gg-yellow)"
          hint={status ? <GGMeta className="inline">{status.coins.tiersClaimed}/3 dzisiaj</GGMeta> : undefined}
        />
        <div className="mb-8 grid gap-[18px] [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
          {([1, 2, 3] as const).map((tier) => (
            <TierCard
              key={tier}
              type="coins"
              tier={tier}
              reward={COIN_REWARDS[tier - 1]}
              state={status ? getTierState(status.coins, tier) : 'locked'}
              cooldownEndsAt={status?.coins.cooldownEndsAt ?? null}
              onClaim={() => setActiveModal({ type: 'coins', tier })}
            />
          ))}
        </div>

        {/* ── GEMS ─────────────────────────────────────────────────────── */}
        <SectionRule
          title="Gemy"
          colour="var(--gg-cyan)"
          hint={status ? <GGMeta className="inline">{status.gems.tiersClaimed}/3 dzisiaj</GGMeta> : undefined}
        />
        <div className="mb-8 grid gap-[18px] [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
          {([1, 2, 3] as const).map((tier) => (
            <TierCard
              key={tier}
              type="gems"
              tier={tier}
              reward={GEM_REWARDS[tier - 1]}
              state={status ? getTierState(status.gems, tier) : 'locked'}
              cooldownEndsAt={status?.gems.cooldownEndsAt ?? null}
              onClaim={() => setActiveModal({ type: 'gems', tier })}
            />
          ))}
        </div>

        {/* ── REDEEM CODE ──────────────────────────────────────────────── */}
        <GGSurface tilt="l" className="mb-8 overflow-hidden p-[22px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('splotchGold')}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute -top-[30%] -right-[14%] w-[52%] select-none opacity-50"
          />
          <div className="relative flex flex-wrap items-center gap-[18px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggIcon('object', 'key')}
              alt=""
              aria-hidden
              draggable={false}
              className="w-[68px] flex-none select-none"
              style={{ ['--r' as string]: '-6deg', animation: 'ggfloat 3.8s ease-in-out infinite' }}
            />
            <div className="min-w-[220px] flex-1">
              <h2 className="m-0 font-display text-xl uppercase tracking-[1px] text-[var(--gg-ink)]">Masz kod?</h2>
              <p className="m-0 mt-0.5 font-ui text-[13px] text-[var(--gg-muted)]">
                Kody z eventów i od adminów wymienisz tu na nagrody.
              </p>
            </div>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))}
              placeholder="NP. AB3CK"
              aria-label="Kod promocyjny"
              className="min-w-[200px] flex-1 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-4 py-3 font-mono text-[13px] font-bold uppercase tracking-[2px] text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]"
              maxLength={16}
              onKeyDown={(e) => e.key === 'Enter' && handleRedeem()}
            />
            <button
              type="button"
              onClick={handleRedeem}
              disabled={redeeming || codeInput.length < 4}
              className="flex-none -rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-6 py-3 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
            >
              {redeeming ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Wykorzystaj'}
            </button>
          </div>

          {redeemResult && (
            <div className="relative mt-4 flex items-center gap-3 border-[3px] border-[var(--gg-lime)] bg-[var(--gg-paper)] p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-8 flex-none" />
              <div>
                <p className="m-0 font-ui text-[14px] font-bold text-[var(--gg-ink)]">Kod zrealizowany!</p>
                <GGMeta className="mt-0.5">
                  {[
                    redeemResult.coinsAwarded > 0 && `+${redeemResult.coinsAwarded} monet`,
                    redeemResult.gemsAwarded > 0 && `+${redeemResult.gemsAwarded} gemów`,
                  ].filter(Boolean).join(' · ')}
                </GGMeta>
              </div>
            </div>
          )}
        </GGSurface>

        {/* ── GUIDE ────────────────────────────────────────────────────── */}
        <GGPanel
          title={<h2 className="m-0 inline">Jak zdobywać walutę?</h2>}
          tilt="r"
          bodyClassName="flex flex-col gap-5 p-5"
        >
          <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
            GórkaGuesser oferuje kilka sposobów na zdobycie monet i gemów – waluty, które możesz
            wydać w sklepie na kosmetyki, ramki profilu, motywy i boostery.
          </p>

          <GuideRow icon={ggIcon('fun', 'dice')} title="Grając w GórkaGuesser">
            Każda ukończona gra nagradza cię monetami i gemami proporcjonalnie do zdobytego wyniku.
            Im dokładniej zgadujesz lokalizacje, tym więcej zarabiasz. Tryb Versus z trudnymi modyfikatorami
            (Bez Zoomu, Nie Ruszaj Się, Hardcore) daje dodatkowe gemy.
          </GuideRow>
          <GuideRow icon={ggIcon('ui', 'play')} title="Oglądanie reklam (ta strona)">
            Możesz obejrzeć do 3 krótkich reklam dziennie dla monet i 3 dla gemów.
            Nagrody są stopniowane: pierwsza reklama daje najmniej, trzecia – najwięcej.
            Między reklamami obowiązuje 10-minutowa przerwa. Nagrody resetują się codziennie o północy UTC.
          </GuideRow>
          <GuideRow icon={ggIcon('fun', 'gift')} title="Codzienne nagrody i questy">
            Loguj się codziennie, aby odebrać dzienną nagrodę – im dłuższa passa logowania,
            tym lepsza nagroda. Codzienne i tygodniowe questy nagradzają XP, monety i gemy
            za osiągnięcie określonych celów w grze.
          </GuideRow>
          <GuideRow icon={ggIcon('fun', 'trophy')} title="Karnet Sezonowy (Battle Pass)">
            Każdy XP z gry to też punkt karnetu, a punkty prowadzą przez jego poziomy.
            Na każdym poziomie czeka nagroda: kosmetyk, skrzynka, booster albo waluta.
            {seasonLabel ? `${seasonLabel}: karnet` : 'Karnet'} ma {SEASON_TRACK_LENGTH}{' '}
            {plural(SEASON_TRACK_LENGTH, 'poziom', 'poziomy', 'poziomów')}, a punkty liczą się
            od zera w każdym sezonie.
          </GuideRow>
          <GuideRow icon={ggIcon('emoji', 'fist-bump')} title="System poleceń">
            Zaproś znajomych do GórkaGuesser używając swojego unikalnego linku polecającego.
            Gdy zaproszony gracz ukończy 10 gier lub zagra przez godzinę, oboje otrzymacie
            bonus 50 monet i 10 gemów.
          </GuideRow>
          <GuideRow icon={ggIcon('object', 'key')} title="Kody promocyjne">
            Administratorzy GórkaGuesser czasami udostępniają jednorazowe kody promocyjne
            na Discord lub w mediach społecznościowych. Każdy kod można wykorzystać tylko raz.
            Wpisz swój kod w sekcji powyżej.
          </GuideRow>

          <div className="gg-sketch flex gap-3.5 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('object', 'shopping-cart')} alt="" aria-hidden draggable={false} className="mt-0.5 w-10 flex-none self-start" />
            <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
              <span className="font-bold text-[var(--gg-ink)]">Na co wydać walutę?</span>{' '}
              W sklepie GórkaGuesser znajdziesz ramki avatara, motywy profilu, tytuły, czcionki
              oraz boostery XP i Coinów. Boostery aktywujesz z poziomu swojego profilu – działają
              przez określony czas i automatycznie wygasają. Kosmetyki są trwałe i możesz je
              zakładać i zdejmować w dowolnym momencie.
            </p>
          </div>
        </GGPanel>

        <GGMeta className="mt-8 text-center">
          Nagrody resetują się codziennie o północy (UTC) · przerwa 10 minut między reklamami
        </GGMeta>
      </div>
    </>
  )
}
