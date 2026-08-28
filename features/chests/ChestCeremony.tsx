'use client'

import { useCallback, useEffect, useRef } from 'react'
import { ggArt } from '@/lib/ggAssets'
import { GG_CEREMONY_SCRIM_CLASS, GG_FLIGHT_LAYER_ID } from '@/components/appDocksLayers'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { useChestStore } from './chestStore'
import type { Drop } from '@/lib/chestRoll'

/* eslint-disable @next/next/no-img-element -- design art from /public at fixed
   sizes; the optimiser adds a request per sticker for no benefit. */

/** Chest art per tier, by how far through the break it is. */
const CHEST_ART: Record<string, { closed: string; cracked: string; open: string }> = {
  wood: { closed: 'chestWoodClosed', cracked: 'chestWoodCracked', open: 'chestWoodOpen' },
  silver: { closed: 'chestSilverClosed', cracked: 'chestWoodCracked', open: 'chestOpen' },
  gold: { closed: 'chestGoldClosed', cracked: 'chestGoldBurst', open: 'chestOpenLight' },
}

const DROP_ART: Record<string, string> = {
  coins: 'coinPair',
  gems: 'gemV2',
  xp: 'xpOrb',
  item: 'chestGem',
}

const DROP_LABEL: Record<string, string> = {
  coins: 'monet',
  gems: 'gemów',
  xp: 'XP',
  item: '',
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/**
 * The chest ceremony: click to crack it open, watch it burst, then the loot
 * flies into the currency pills in the navbar so it is obvious where it landed.
 *
 * Every number here was decided by the server before the first click. The
 * animation is a reveal, not a negotiation.
 */
export default function ChestCeremony() {
  const pending = useChestStore((s) => s.pending)
  const phase = useChestStore((s) => s.phase)
  const hits = useChestStore((s) => s.hits)
  const error = useChestStore((s) => s.error)
  const busy = useChestStore((s) => s.busy)
  const strike = useChestStore((s) => s.strike)
  const collect = useChestStore((s) => s.collect)
  const dismiss = useChestStore((s) => s.dismiss)
  const appState = useAppStateOptional()
  const flewRef = useRef(false)

  /**
   * Fly a pip from the chest into the navbar pill for that currency.
   *
   * Aimed at `[data-gg-fly-target]`, the stable hook the navbar exposes. If the
   * pill is not on screen (narrow viewport, logged-out chrome) the flight is
   * simply skipped — it is decoration, and decoration must never block the
   * reward from being banked.
   */
  const flyToAvatar = useCallback((drops: Drop[]) => {
    if (prefersReducedMotion()) return
    const layer = document.getElementById(GG_FLIGHT_LAYER_ID)
    if (!layer) return

    const kinds: Array<'coins' | 'gems'> = []
    for (const d of drops) {
      if (d.kind === 'coins') kinds.push('coins')
      else if (d.kind === 'gems') kinds.push('gems')
    }

    kinds.forEach((kind, i) => {
      const target = document.querySelector(`[data-gg-fly-target="${kind}"]`)
      if (!target) return
      const to = target.getBoundingClientRect()
      const pip = document.createElement('img')
      pip.src = kind === 'coins' ? ggArt('coinG') : ggArt('gemV2')
      pip.alt = ''
      pip.setAttribute('aria-hidden', 'true')
      pip.style.cssText = [
        'position:fixed',
        `left:${window.innerWidth / 2}px`,
        `top:${window.innerHeight / 2}px`,
        'width:34px;height:auto',
        'translate:-50% -50%',
        'pointer-events:none',
        'will-change:transform,opacity',
      ].join(';')
      layer.appendChild(pip)

      const dx = to.left + to.width / 2 - window.innerWidth / 2
      const dy = to.top + to.height / 2 - window.innerHeight / 2
      const anim = pip.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx * 0.4}px), calc(-50% + ${dy * 0.25 - 60}px)) scale(1.15)`, opacity: 1, offset: 0.45 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.35)`, opacity: 0 },
        ],
        { duration: 780 + i * 90, delay: i * 70, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' },
      )
      anim.onfinish = () => pip.remove()
      anim.oncancel = () => pip.remove()
    })
  }, [])

  // Bank the loot once the chest has burst, then send the pips on their way.
  useEffect(() => {
    if (phase !== 'burst' || !pending || flewRef.current) return
    flewRef.current = true
    void collect().then(() => {
      flyToAvatar(pending.drops)
      // Reflect the new balance immediately rather than waiting for the next
      // server render — the pips are landing on these numbers.
      const totals = pending.drops.reduce(
        (acc, d) => {
          if (d.kind === 'coins') acc.coins += d.amount
          if (d.kind === 'gems') acc.gems += d.amount
          return acc
        },
        { coins: 0, gems: 0 },
      )
      appState?.bump(totals)
    })
  }, [phase, pending, collect, flyToAvatar, appState])

  useEffect(() => {
    if (phase === 'idle') flewRef.current = false
  }, [phase])

  // Escape closes once the loot is safely banked; not before, or the player
  // would think they lost it (they have not — it is on the row).
  useEffect(() => {
    if (!pending) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'collected') dismiss()
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [pending, phase, dismiss])

  if (!pending) return null

  const art = CHEST_ART[pending.tierKey] ?? CHEST_ART.wood
  const opened = phase === 'burst' || phase === 'collected'
  const artKey = opened ? art.open : hits > 0 ? art.cracked : art.closed
  const remaining = Math.max(0, pending.hitsToOpen - hits)

  return (
    <div
      className={`${GG_CEREMONY_SCRIM_CLASS} pointer-events-auto flex items-center justify-center bg-[rgb(11_7_19_/_0.82)] px-4`}
      role="dialog"
      aria-modal="true"
      aria-label="Otwieranie skrzynki"
    >
      <div className="relative flex w-[min(420px,92vw)] -rotate-[0.6deg] flex-col items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-5 shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_var(--gg-shadow)]">
        <span className="absolute -top-3 left-4 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          {pending.tierName ?? 'Skrzynka'}
        </span>

        {/* The chest itself. Clicking cracks it; each hit shakes it harder. */}
        <button
          type="button"
          onClick={strike}
          disabled={opened}
          aria-label={opened ? 'Skrzynka otwarta' : `Uderz w skrzynkę — zostało ${remaining}`}
          className="relative mt-2 cursor-pointer border-0 bg-transparent p-0 disabled:cursor-default"
        >
          <img
            src={ggArt(artKey as Parameters<typeof ggArt>[0])}
            alt=""
            aria-hidden
            draggable={false}
            style={{
              width: 200,
              height: 'auto',
              filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.35))',
              animation: opened ? 'ggbob 2.4s ease-in-out infinite' : hits > 0 ? 'ggshake 0.35s ease-out' : undefined,
            }}
          />
          {opened && (
            <img
              src={ggArt('confetti')}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ width: 300, height: 'auto', opacity: 0.9 }}
            />
          )}
        </button>

        {!opened && (
          <>
            <p className="m-0 font-hand text-[24px] text-[var(--gg-pink)]">walnij w nią!</p>
            <div className="flex gap-1.5" aria-hidden>
              {Array.from({ length: pending.hitsToOpen }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-2.5 border-2 border-[var(--gg-edge)] ${
                    i < hits ? 'bg-[var(--gg-pink)]' : 'bg-[var(--gg-track)]'
                  }`}
                />
              ))}
            </div>
          </>
        )}

        {opened && (
          <div className="flex w-full flex-col items-center gap-2">
            <span className="font-display text-[19px] uppercase tracking-[1px] text-[var(--gg-ink)]">
              Zdobyto!
            </span>
            <ul className="m-0 flex w-full list-none flex-col gap-1.5 p-0">
              {pending.drops.map((d, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{ animation: `ggslideup 0.3s ease-out ${i * 0.08}s both` }}
                >
                  <img
                    src={ggArt((DROP_ART[d.kind] ?? 'coinG') as Parameters<typeof ggArt>[0])}
                    alt=""
                    aria-hidden
                    draggable={false}
                    style={{ width: 26, height: 'auto' }}
                  />
                  <span className="font-num text-[17px] text-[var(--gg-ink)]">
                    {d.kind === 'item' ? (d.label ?? 'Przedmiot') : `+${d.amount}`}
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                    {DROP_LABEL[d.kind] ?? ''}
                  </span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={dismiss}
              disabled={busy}
              className="mt-1 w-full cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60"
              style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
            >
              {busy ? 'Odbieram…' : 'Super'}
            </button>
          </div>
        )}

        {error && (
          <p className="m-0 font-ui text-[12px] font-bold text-[var(--gg-pink)]">{error}</p>
        )}
      </div>
    </div>
  )
}
