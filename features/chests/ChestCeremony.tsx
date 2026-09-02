'use client'

import { useCallback, useEffect, useRef } from 'react'
import { ggArt } from '@/lib/ggAssets'
import { GGCeremony, GGCeremonyDismiss, ggStagger } from '@/components/gg'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { flyToTarget, type FlyKind } from '@/features/rewards/flyToTarget'
import { burstFromElement } from '@/features/rewards/burstAt'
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
  coins: 'coin',
  gems: 'gem',
  xp: 'xpOrb',
  item: 'chestGem',
}

const DROP_LABEL: Record<string, string> = {
  coins: 'monet',
  gems: 'gemów',
  xp: 'XP',
  item: '',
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
  const chestRef = useRef<HTMLImageElement>(null)

  /**
   * Fly a pip from the chest into the navbar pill for that currency.
   *
   * Aimed at `[data-gg-fly-target]`, the stable hook the navbar exposes. If the
   * pill is not on screen (narrow viewport, logged-out chrome) the flight is
   * simply skipped — it is decoration, and decoration must never block the
   * reward from being banked.
   */
  const flyToAvatar = useCallback((drops: Drop[]) => {
    const kinds: FlyKind[] = []
    for (const d of drops) {
      if (d.kind === 'coins') kinds.push('coins')
      else if (d.kind === 'gems') kinds.push('gems')
      else if (d.kind === 'xp') kinds.push('xp')
    }
    flyToTarget(kinds)
  }, [])

  // Bank the loot once the chest has burst, then send the pips on their way.
  useEffect(() => {
    if (phase !== 'burst' || !pending || flewRef.current) return
    flewRef.current = true
    // The lid coming off deserves the same fan the gift gets. The ceremony
    // scrim sits at z-45 and the flight layer at z-60, so the default layer is
    // above it and the sparks are visible without any extra plumbing.
    burstFromElement(chestRef.current, { count: 14 })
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

  if (!pending) return null

  const art = CHEST_ART[pending.tierKey] ?? CHEST_ART.wood
  const opened = phase === 'burst' || phase === 'collected'
  const artKey = opened ? art.open : hits > 0 ? art.cracked : art.closed
  const remaining = Math.max(0, pending.hitsToOpen - hits)

  return (
    <GGCeremony
      label={pending.tierName ?? 'Skrzynka'}
      tone="yellow"
      ariaLabel="Otwieranie skrzynki"
      /* Not until the loot is banked; before that the player would think they
         lost it, and they have not, it is on the row. */
      dismissible={phase === 'collected'}
      onDismiss={dismiss}
    >
      {/* The chest itself. Clicking cracks it; each hit shakes it harder. */}
      <button
        type="button"
        onClick={strike}
        disabled={opened}
        aria-label={opened ? 'Skrzynka otwarta' : `Uderz w skrzynkę — zostało ${remaining}`}
        className="relative mt-2 cursor-pointer border-0 bg-transparent p-0 disabled:cursor-default"
      >
        <img
          ref={chestRef}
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
                className="gg-stagger flex items-center gap-2.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]"
                style={ggStagger(i)}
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

          <GGCeremonyDismiss onClick={dismiss} disabled={busy}>
            {busy ? 'Odbieram…' : 'Super'}
          </GGCeremonyDismiss>
        </div>
      )}

      {error && (
        <p className="m-0 font-ui text-[12px] font-bold text-[var(--gg-pink)]">{error}</p>
      )}
    </GGCeremony>
  )
}
