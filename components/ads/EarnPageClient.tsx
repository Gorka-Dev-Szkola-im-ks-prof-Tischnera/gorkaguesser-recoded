'use client'

import { useEffect, useState, useCallback } from 'react'
import Image from 'next/image'
import { ArrowLeft, CheckCircle, Tag, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import RewardedAdModal from './RewardedAdModal'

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
const REWARDED_SLOT_ID = 'REWARDED_SLOT_ID'

function useCooldownTimer(cooldownEndsAt: string | null) {
  const [remaining, setRemaining] = useState<number>(0)

  useEffect(() => {
    if (!cooldownEndsAt) { setRemaining(0); return }
    const tick = () => setRemaining(Math.max(0, new Date(cooldownEndsAt).getTime() - Date.now()))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [cooldownEndsAt])

  return remaining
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

  const iconSrc = type === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'
  const valueColor = type === 'coins' ? 'text-amber-400' : 'text-cyan-400'
  const ringColor = tier === 3 ? 'ring-2 ring-amber-500/30' : ''
  const tierPadding = tier === 1 ? 'p-4' : tier === 2 ? 'p-5' : 'p-6'

  // SVG cooldown ring params
  const RADIUS = 18
  const CIRC = 2 * Math.PI * RADIUS
  const dash = CIRC * progress
  const gap = CIRC - dash

  return (
    <div
      className={`relative flex flex-col items-center gap-3 rounded-2xl border bg-slate-900 transition-all ${tierPadding} ${ringColor} ${
        state === 'available' ? 'border-slate-700/60 hover:border-indigo-500/40' :
        state === 'claimed' ? 'border-slate-800 opacity-60' :
        'border-slate-800/60'
      }`}
    >
      {/* Tier badge */}
      <span className="absolute top-2 right-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
        {tier}/3
      </span>

      {/* Icon + reward */}
      <div className="flex flex-col items-center gap-1">
        {state === 'cooldown' ? (
          <div className="relative w-10 h-10">
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r={RADIUS} fill="none" stroke="rgb(30 41 59)" strokeWidth="3" />
              <circle
                cx="20" cy="20" r={RADIUS} fill="none"
                stroke="rgb(99 102 241)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={`${dash} ${gap}`}
                className="transition-all duration-1000"
              />
            </svg>
            <Image src={iconSrc} alt={type} width={24} height={24} className="absolute inset-0 m-auto w-5 h-5 object-contain" />
          </div>
        ) : (
          <Image src={iconSrc} alt={type} width={32} height={32} className="w-8 h-8 object-contain" />
        )}
        <p className={`font-black text-xl ${state === 'claimed' ? 'text-slate-500' : valueColor}`}>
          +{reward}
        </p>
        <p className="text-[11px] text-slate-500">{type === 'coins' ? 'monet' : 'gemów'}</p>
      </div>

      {/* State UI */}
      {state === 'available' && (
        <button
          onClick={onClaim}
          className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-sm font-semibold transition-colors"
        >
          ▶ Obejrzyj reklamę
        </button>
      )}
      {state === 'cooldown' && (
        <div className="w-full text-center">
          <p className="text-xs text-slate-500">Następna dostępna za</p>
          <p className="text-sm font-mono font-bold text-slate-300 tabular-nums">
            {formatMmSs(remaining)}
          </p>
        </div>
      )}
      {state === 'claimed' && (
        <div className="flex items-center gap-1.5 text-emerald-400 text-sm font-semibold">
          <CheckCircle className="h-4 w-4" />
          Odebrano
        </div>
      )}
      {state === 'locked' && (
        <p className="text-xs text-slate-600 text-center">Odblokuj poprzednią nagrodę</p>
      )}
    </div>
  )
}

interface RedeemResult {
  coinsAwarded: number
  gemsAwarded: number
}

export default function EarnPageClient() {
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
    fetchStatus()
    const id = setInterval(fetchStatus, 30_000)
    return () => clearInterval(id)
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
      const amount = type === 'coins' ? data.coinsAwarded : data.gemsAwarded
      const label = type === 'coins' ? 'monet' : 'gemów'
      toast.success(`+${amount} ${label} odebrano!`)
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
        }
        toast.error(msgs[data.error] ?? 'Spróbuj ponownie.')
        return
      }
      setRedeemResult({ coinsAwarded: data.coinsAwarded, gemsAwarded: data.gemsAwarded })
      setCodeInput('')
      const parts = [
        data.coinsAwarded > 0 && `+${data.coinsAwarded} monet`,
        data.gemsAwarded > 0 && `+${data.gemsAwarded} gemów`,
      ].filter(Boolean).join(' i ')
      toast.success(`Kod zrealizowany! ${parts}`)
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

      <div className="min-h-screen bg-slate-950 text-slate-200">
        <div className="max-w-2xl mx-auto px-4 py-10 space-y-10">

          {/* Header */}
          <div>
            <button
              onClick={() => window.history.back()}
              className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-300 text-sm transition-colors mb-6"
            >
              <ArrowLeft className="h-4 w-4" /> Powrót
            </button>
            <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-50">Zdobywaj walutę</h1>
            <p className="text-slate-500 text-sm mt-1">Obejrzyj krótkie reklamy, aby odebrać monety i gemy. Limit: 3 reklamy dziennie na walutę.</p>
          </div>

          {/* How to earn guide */}
          <section className="rounded-2xl border-2 border-[var(--gg-edge)] bg-slate-900 p-6 space-y-5">
            <h2 className="text-lg font-bold text-slate-100">Jak zdobywać walutę w GórkaGuesser?</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              GórkaGuesser oferuje kilka sposobów na zdobycie monet i gemów – waluty, które możesz
              wydać w sklepie na ekskluzywne kosmetyki, ramki profilu, motywy i boostery.
              Poniżej znajdziesz pełny przewodnik po wszystkich metodach.
            </p>

            <div className="space-y-4">
              <div className="flex gap-3">
                <span className="text-2xl shrink-0">🎮</span>
                <div>
                  <p className="text-sm font-semibold text-slate-200">Grając w GórkaGuesser</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Każda ukończona gra nagradza cię monetami i gemami proporcjonalnie do zdobytego wyniku.
                    Im dokładniej zgadujesz lokalizacje, tym więcej zarabiasz. Tryb Versus z trudnymi modyfikatorami
                    (Bez Zoomu, Nie Ruszaj Się, Hardcore) daje dodatkowe gemy.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="text-2xl shrink-0">📺</span>
                <div>
                  <p className="text-sm font-semibold text-slate-200">Oglądanie reklam (ta strona)</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Możesz obejrzeć do 3 krótkich reklam dziennie dla monet i 3 dla gemów.
                    Nagrody są stopniowane: pierwsza reklama daje najmniej, trzecia – najwięcej.
                    Między reklamami obowiązuje 10-minutowa przerwa. Nagrody resetują się codziennie o północy UTC.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="text-2xl shrink-0">📅</span>
                <div>
                  <p className="text-sm font-semibold text-slate-200">Codzienne nagrody i questy</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Loguj się codziennie, aby odebrać dzienną nagrodę – im dłuższa passa logowania,
                    tym lepsza nagroda. Codzienne i tygodniowe questy nagradzają XP, monety i gemy
                    za osiągnięcie określonych celów w grze.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="text-2xl shrink-0">🏆</span>
                <div>
                  <p className="text-sm font-semibold text-slate-200">Karnet Sezonowy (Battle Pass)</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Grając regularnie zdobywasz XP i przechodzisz przez poziomy karnetu.
                    Na każdym poziomie czeka nagroda: monety, gemy, ramka profilu, motyw tła lub booster.
                    Sezon Lato 2026 oferuje 25 nagród na poziomach 5–50.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="text-2xl shrink-0">👥</span>
                <div>
                  <p className="text-sm font-semibold text-slate-200">System poleceń</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Zaproś znajomych do GórkaGuesser używając swojego unikalnego linku polecającego.
                    Gdy zaproszony gracz ukończy 10 gier lub zagra przez godzinę, oboje otrzymacie
                    bonus 50 monet i 10 gemów.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="text-2xl shrink-0">🏷️</span>
                <div>
                  <p className="text-sm font-semibold text-slate-200">Kody promocyjne</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Administratorzy GórkaGuesser czasami udostępniają jednorazowe kody promocyjne
                    na Discord lub w mediach społecznościowych. Każdy kod można wykorzystać tylko raz.
                    Wpisz swój kod w sekcji poniżej.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-800/60 border-2 border-[var(--gg-edge)] p-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                <span className="font-semibold text-slate-300">Na co wydać walutę?</span>{' '}
                W sklepie GórkaGuesser znajdziesz ramki avatara, motywy profilu, tytuły, czcionki
                oraz boostery XP i Coinów. Boostery aktywujesz z poziomu swojego profilu – działają
                przez określony czas i automatycznie wygasają. Kosmetyki są trwałe i możesz je
                zakładać i zdejmować w dowolnym momencie.
              </p>
            </div>
          </section>

          {/* Coins section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Image src="/icons/Coins_money.png" alt="coins" width={24} height={24} className="w-6 h-6 object-contain" />
              <h2 className="text-lg font-bold text-slate-100">Monety</h2>
              {status && (
                <span className="ml-auto text-xs text-slate-600">{status.coins.tiersClaimed}/3 dzisiaj</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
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
          </section>

          {/* Gems section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Image src="/icons/Diamond_Gems.png" alt="gems" width={24} height={24} className="w-6 h-6 object-contain" />
              <h2 className="text-lg font-bold text-slate-100">Gemy</h2>
              {status && (
                <span className="ml-auto text-xs text-slate-600">{status.gems.tiersClaimed}/3 dzisiaj</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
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
          </section>

          {/* Redeem code section */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Tag className="w-5 h-5 text-indigo-400" />
              <h2 className="text-lg font-bold text-slate-100">Kod promocyjny</h2>
            </div>
            <div className="rounded-2xl border-2 border-[var(--gg-edge)] bg-slate-900 p-5 space-y-4">
              <p className="text-sm text-slate-400">Masz kod? Wpisz go poniżej i odbierz nagrodę.</p>
              <div className="flex gap-2">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                  placeholder="AB3CK"
                  className="flex-1 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl px-4 py-2.5 text-sm font-mono font-bold text-slate-100 placeholder:text-slate-600 placeholder:font-normal focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 tracking-widest uppercase transition-all"
                  maxLength={8}
                  onKeyDown={(e) => e.key === 'Enter' && handleRedeem()}
                />
                <button
                  onClick={handleRedeem}
                  disabled={redeeming || codeInput.length < 4}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors flex items-center gap-2"
                >
                  {redeeming ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zrealizuj'}
                </button>
              </div>
              {redeemResult && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <CheckCircle className="h-5 w-5 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-300">Kod zrealizowany!</p>
                    <p className="text-xs text-slate-400">
                      {[
                        redeemResult.coinsAwarded > 0 && `+${redeemResult.coinsAwarded} monet`,
                        redeemResult.gemsAwarded > 0 && `+${redeemResult.gemsAwarded} gemów`,
                      ].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Note */}
          <p className="text-xs text-slate-700 text-center pb-4">
            Nagrody resetują się codziennie o północy (UTC). Między reklamami obowiązuje 10-minutowa przerwa.
          </p>
        </div>
      </div>
    </>
  )
}
