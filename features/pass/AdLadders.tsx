'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import RewardedAdModal, { rewardedAdsAvailable } from '@/components/ads/RewardedAdModal'
import { rewardWords, sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { Btn, Section } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { AD_BREAK_MIN, AD_PAYOUTS } from '@/lib/adPayouts'
import { AD_SUPPORT_NOTE, adSlot } from '@/lib/adSlots'
import { sfx } from '@/lib/redesign/sfx'
import { flyFrom } from './payIn'
import { post } from './post'

type Currency = 'coins' | 'gems'
const NAMES: Record<Currency, { name: string; icon: string }> = { coins: { name: 'Monety', icon: 'ic-coin' }, gems: { name: 'Gemy', icon: 'ic-gem' } }

/** The numeric slot of the ad with a prize, or null where none is configured: then there is no ad to watch and nothing promises one. */
const SLOT = adSlot('rewarded')
const ADS = rewardedAdsAvailable(SLOT)

/** From GET /api/ads/status. */
interface Today {
  tiersClaimed: number
  cooldownEndsAt: string | null
}
type AdStatus = Record<Currency, Today>

const ASK_EVERY_MS = 30_000
const WORDS: Record<string, string> = {
  COOLDOWN_ACTIVE: 'Jeszcze nie czas! Poczekaj chwilę.',
  DAILY_CAP_REACHED: 'Osiągnięto dzienny limit.',
  ALREADY_CLAIMED: 'Ten próg jest już odebrany.',
}

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
/** The day of the ads ends at midnight UTC: what the clock on the wall says then. */
const midnight = (now: number) => {
  const d = new Date(now)
  d.setUTCHours(24, 0, 0, 0)
  return d.toLocaleTimeString('pl-PL', { hour: 'numeric', minute: '2-digit' })
}
/** When the first of the two breaks ends, or 0 when there is none. */
const breakEnds = (s: AdStatus | null) => {
  const ends = s ? [s.coins, s.gems].flatMap((t) => (t.cooldownEndsAt ? [Date.parse(t.cooldownEndsAt)] : [])) : []
  return ends.length ? Math.min(...ends) : 0
}

/** An ad for a prize: three steps a day for coins and three for gems, each opened by the one before. Nobody sees an ad without pressing. */
export function AdLadders() {
  const { bump } = useAppState()
  const [status, setStatus] = useState<AdStatus | null>(null)
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(0)
  const [watching, setWatching] = useState<{ currency: Currency; tier: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/ads/status', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      setStatus((await res.json()) as AdStatus)
      setNow(Date.now())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    const first = setTimeout(load, 0)
    const again = setInterval(load, ASK_EVERY_MS)
    return () => {
      clearTimeout(first)
      clearInterval(again)
    }
  }, [load])

  // The server says when a break is over; this clock only counts down and knows when to ask. Nobody is to watch an ad too early.
  const ends = breakEnds(status)
  useEffect(() => {
    if (!ends) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    const over = setTimeout(load, Math.max(0, ends - Date.now()) + 500)
    return () => {
      clearInterval(tick)
      clearTimeout(over)
    }
  }, [ends, load])

  const reward = async (currency: Currency, tier: number) => {
    const from = box.current?.querySelector(`[data-ladder="${currency}"] .now`)
    setWatching(null)
    const answer = await post<{ coinsAwarded: number; gemsAwarded: number }>('/api/ads/claim', { type: currency, tier }, WORDS)
    if (answer.ok) {
      const got = { coins: answer.data.coinsAwarded, gems: answer.data.gemsAwarded }
      sfx.play('claim')
      flyFrom(from, got)
      bump(got)
      sayReward(`Próg ${tier} odebrany`, got)
    } else {
      say(answer.error, { bad: true })
    }
    await load()
  }

  const got = status ? status.coins.tiersClaimed + status.gems.tiersClaimed : 0
  return (
    <section aria-label="Reklama za walutę">
      <Section name="Reklama za walutę" note={status ? `${got} z ${AD_PAYOUTS.coins.length + AD_PAYOUTS.gems.length} na dziś` : undefined} />
      <div ref={box} className="wp5-ads">
        {(['coins', 'gems'] as const).map((c) => <Ladder key={c} currency={c} today={status?.[c] ?? null} failed={failed} now={now} onWatch={(tier) => setWatching({ currency: c, tier })} />)}
      </div>
      <div className="wp5-small">
        <p>Każda następna reklama płaci tyle samo albo więcej. Między reklamami za tę samą walutę jest {AD_BREAK_MIN} minut przerwy. Monety i gemy z reklam wydasz na wszystko oprócz GorkaCoina.</p>
        <p>{AD_SUPPORT_NOTE} <Link href="/privacy#cookies">Dlaczego są reklamy?</Link></p>
      </div>
      {watching && (
        <RewardedAdModal
          adSlotId={SLOT}
          rewardLabel={`+${rewardWords({ [watching.currency]: AD_PAYOUTS[watching.currency][watching.tier - 1] })}`}
          onReward={() => void reward(watching.currency, watching.tier)}
          onClose={() => setWatching(null)}
        />
      )}
    </section>
  )
}

function Ladder({ currency, today, failed, now, onWatch }: {
  currency: Currency
  /** null until the server has said */
  today: Today | null
  /** it did not answer the last time */
  failed: boolean
  now: number
  onWatch: (tier: number) => void
}) {
  const { name, icon } = NAMES[currency]
  const pays = AD_PAYOUTS[currency]
  const got = today?.tiersClaimed ?? 0
  const left = today?.cooldownEndsAt ? Math.max(0, Date.parse(today.cooldownEndsAt) - now) : null
  const full = got >= pays.length
  const words = (k: number): [cls: string, said: string] => {
    if (k < got) return ['done', 'Odebrano']
    if (k > got) return ['lock', 'Odblokuj poprzedni']
    if (!today) return ['lock', failed ? 'Nie wiadomo' : 'Sprawdzam']
    if (!ADS) return ['lock', 'Brak reklam']
    return ['now', left === null ? 'Teraz' : 'Za chwilę']
  }
  return (
    <div role="group" aria-label={name} data-ladder={currency}>
      <div className="ladder">
        {pays.map((n, k) => {
          const [cls, said] = words(k)
          return (
            <div key={k} className={`rung ${cls}`} role="img" aria-label={`Próg ${k + 1}: ${rewardWords({ [currency]: n })}, ${said.toLowerCase()}`}>
              <span className="rn">{k + 1}</span><span className={`ic ${icon}`} /><b>+{n}</b><small>{said}</small>
            </div>
          )
        })}
      </div>
      <div className="adbox">
        {!today ? <small role="status">{failed ? 'Nie udało się sprawdzić, co dziś zostało. Następna próba za pół minuty.' : 'Sprawdzam, co dziś zostało…'}</small>
          : full ? <><span className="btnw"><span className="btn off">Dzienny limit osiągnięty</span></span><small>Nowe progi o {midnight(now)}</small></>
          : !ADS ? <><span className="btnw"><span className="btn off">Brak reklam</span></span><small>Reklamy chwilowo niedostępne</small></>
          : left !== null ? <><span className="btnw"><span className="btn off">Następna za {clock(left)}</span></span><small>Krótka przerwa między reklamami</small></>
          : <><Btn tone="y" aria-label={`Obejrzyj reklamę: ${rewardWords({ [currency]: pays[got] })}`} onClick={() => onWatch(got + 1)}>Obejrzyj reklamę</Btn><small>Krótka reklama, potem +{rewardWords({ [currency]: pays[got] })}</small></>}
      </div>
    </div>
  )
}
