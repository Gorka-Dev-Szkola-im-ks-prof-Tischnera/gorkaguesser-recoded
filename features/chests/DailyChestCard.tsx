'use client'

import { useCallback, useEffect, useState } from 'react'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { useChestStore, type PendingChest } from './chestStore'

/* eslint-disable @next/next/no-img-element -- design art from /public at a
   fixed size; the optimiser adds a request per sticker for no benefit. */

interface ChestsResponse {
  daily: {
    tierKey: string | null
    available: boolean
    nextAvailableAt: string | null
    streak: number
    wouldBeStreak: number
    bonusPct: number
    milestoneGems: number
    daysToMilestone: number
  }
  owned: Array<{ inventoryId: number; name: string; tierKey: string | null; quantity: number }>
  pending: PendingChest | null
}

function Countdown({ target }: { target: string }) {
  const [text, setText] = useState('')
  useEffect(() => {
    function update() {
      const diff = new Date(target).getTime() - Date.now()
      if (diff <= 0) { setText('Dostępna!'); return }
      const h = Math.floor(diff / 3_600_000)
      const m = Math.floor((diff % 3_600_000) / 60_000)
      const s = Math.floor((diff % 60_000) / 1000)
      setText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [target])
  return <span className="font-mono font-bold tabular-nums">{text}</span>
}

/** The streak flame gets hotter the longer the run. */
function streakArt(streak: number) {
  if (streak >= 30) return 'streakFlameBlue'
  if (streak >= 7) return 'streakFlameBig'
  if (streak >= 1) return 'streakFlameSmall'
  return 'streakFlameOut'
}

/**
 * The daily chest — and, since it replaced the flat coin payout, the daily
 * reward itself.
 *
 * One card, one habit. It carries everything the old reward showed: the streak,
 * the bonus that streak is worth, the gem milestone, and the countdown to
 * tomorrow. See `lib/dailyChest.ts` for the economics.
 */
export default function DailyChestCard({ className }: { className?: string }) {
  const [data, setData] = useState<ChestsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const openChest = useChestStore((s) => s.openChest)
  const resume = useChestStore((s) => s.resume)
  const phase = useChestStore((s) => s.phase)
  const busy = useChestStore((s) => s.busy)
  const error = useChestStore((s) => s.error)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/chests')
      if (!res.ok) { setData(null); return }
      setData(await res.json())
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  // Re-read once a ceremony finishes so the card flips to "come back tomorrow"
  // without a reload.
  useEffect(() => {
    if (phase === 'idle') void load()
  }, [phase, load])

  if (loading) {
    return (
      <div className={`h-[132px] animate-pulse rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] ${className ?? ''}`} />
    )
  }
  if (!data) return null

  const { daily, owned, pending } = data
  const ownedCount = owned.reduce((n, o) => n + o.quantity, 0)
  const showStreak = daily.streak > 0

  return (
    <div
      className={`relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${className ?? ''}`}
    >
      <span className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
        Dzienna skrzynka
      </span>

      {showStreak && (
        <span className="absolute -top-3 right-3 inline-flex rotate-2 items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 shadow-[2px_2px_0_var(--gg-shadow)]">
          <img
            src={ggArt(streakArt(daily.streak))}
            alt=""
            aria-hidden
            draggable={false}
            style={{ width: 14, height: 'auto' }}
          />
          <span className="font-num text-[13px] leading-none text-[#141118]">{daily.streak}</span>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">dni</span>
        </span>
      )}

      <div className="flex items-center gap-3.5 pt-1.5">
        <img
          src={ggArt(daily.available || pending ? 'chestWoodClosed' : 'chestWoodOpen')}
          alt=""
          aria-hidden
          draggable={false}
          style={{
            width: 68,
            height: 'auto',
            filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))',
            animation: daily.available && !pending ? 'ggbob 2.8s ease-in-out infinite' : undefined,
          }}
        />

        <div className="min-w-0 flex-1">
          <p className="m-0 font-display text-[17px] uppercase tracking-[1px] text-[var(--gg-ink)]">
            {pending ? 'Skrzynka czeka' : daily.available ? 'Odbierz dziś' : 'Odebrana'}
          </p>

          {pending ? (
            <p className="m-0 mt-0.5 font-ui text-[12px] text-[var(--gg-muted)]">
              Masz nieodebraną skrzynkę: dokończ otwieranie.
            </p>
          ) : daily.available ? (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {daily.bonusPct > 0 && (
                <span className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-[1px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
                  +{daily.bonusPct}% za serię
                </span>
              )}
              {daily.milestoneGems > 0 ? (
                <span className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-1.5 py-[1px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
                  <img src={ggArt('gem')} alt="" aria-hidden draggable={false} style={{ width: 11, height: 'auto' }} />
                  +{daily.milestoneGems} gemów!
                </span>
              ) : (
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  Gemy za {daily.daysToMilestone} dni
                </span>
              )}
            </div>
          ) : (
            <p className="m-0 mt-0.5 font-ui text-[12px] text-[var(--gg-muted)]">
              Następna za{' '}
              {daily.nextAvailableAt ? <Countdown target={daily.nextAvailableAt} /> : 'jutro'}
            </p>
          )}

          {ownedCount > 0 && (
            <p className="m-0 mt-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              W plecaku: {ownedCount}
            </p>
          )}
        </div>

        {pending ? (
          <button
            type="button"
            onClick={() => resume(pending)}
            className="shrink-0 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-2 font-display text-[14px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            Dokończ
          </button>
        ) : (
          <button
            type="button"
            disabled={!daily.available || busy}
            onClick={() => void openChest('daily')}
            className="shrink-0 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-2 font-display text-[14px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            {busy ? '…' : 'Otwórz'}
          </button>
        )}
      </div>

      {ownedCount > 0 && !pending && (
        <div className="mt-3 flex flex-wrap gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
          {owned.map((o) => (
            <button
              key={o.inventoryId}
              type="button"
              disabled={busy}
              onClick={() => void openChest('shop', o.inventoryId)}
              className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-50"
            >
              <img src={ggIcon('fun', 'treasure-chest')} alt="" aria-hidden draggable={false} style={{ width: 13, height: 'auto' }} />
              {o.name} ×{o.quantity}
            </button>
          ))}
        </div>
      )}

      {error && <p className="m-0 mt-2 font-ui text-[12px] font-bold text-[var(--gg-pink)]">{error}</p>}
    </div>
  )
}
