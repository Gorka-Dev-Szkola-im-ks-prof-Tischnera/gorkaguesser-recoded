'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { ggArt } from '@/lib/ggAssets'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { useChestStore } from '@/features/chests/chestStore'
import {
  markMascotSeen,
  mascotPreferenceServerSnapshot,
  pickLine,
  readHasSeenMascot,
  readMascotPreference,
  subscribeMascotPreference,
  writeMascotPreference,
  type MascotLine,
  type MascotPreference,
} from '@/lib/mascot'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per pose for no benefit. */

/**
 * Gorek — the blob in the corner.
 *
 * The constraints this component exists inside, all of them load-bearing:
 *
 *  - The dock container in `AppDocks` is `pointer-events-none`, so the root box
 *    here MUST set `pointer-events-auto`, or the whole thing renders and is
 *    silently unclickable with no error anywhere.
 *  - No `transform` / `filter` / `will-change` on any wrapper. The art itself
 *    may animate; a transform on a wrapper would make it the containing block
 *    for every `position: fixed` box on the page, re-anchoring the sticky navbar
 *    and every modal.
 *  - The versus mobile map drawer is also `z-40` and earlier in DOM order, so
 *    the dock layer paints over it. Hide on `/versus`, exactly as `VersusDock`
 *    does.
 *  - No network. Everything comes off `AppStateProvider`, which is already
 *    synced, plus localStorage.
 */

/**
 * Placement comes from the dock stack in `AppDocks`, not from here.
 *
 * This used to be `fixed bottom-20 right-3`, the same corner VersusDock pins
 * itself to — so whenever both were on screen Gorek covered the versus dock's
 * "Wyjdź" button and swallowed the click. `pointer-events-auto` is still
 * needed, because the layer above is inert.
 */
const ANCHOR = 'pointer-events-auto flex flex-col items-end'

const PREF_LABEL: Record<MascotPreference, string> = {
  on: 'Gorek gada',
  minimal: 'Gorek cicho',
  off: 'Gorek śpi',
}

/**
 * False during SSR, true once hydrated — without a mount effect, which this
 * repo lints as an error (`react-hooks/set-state-in-effect`).
 */
const NOOP_SUBSCRIBE = () => () => {}

export default function GorekDock() {
  const pathname = usePathname()
  const app = useAppStateOptional()
  const chestPhase = useChestStore((s) => s.phase)

  const hydrated = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => true,
    () => false,
  )
  const pref = useSyncExternalStore(
    subscribeMascotPreference,
    readMascotPreference,
    mascotPreferenceServerSnapshot,
  )

  const [open, setOpen] = useState(false)
  const [pokes, setPokes] = useState(0)
  const [line, setLine] = useState<MascotLine | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  const handlePoke = useCallback(() => {
    if (open) {
      setOpen(false)
      setMenuOpen(false)
      return
    }

    const firstVisit = !readHasSeenMascot()
    const next = pokes + 1
    const now = new Date()

    setLine(
      pickLine({
        streak: app?.streak ?? 0,
        // `streakBest` is not threaded through app state; the current streak is
        // the honest floor and `pickLine` takes the max of the two.
        best: app?.streak ?? 0,
        // AppState's streak is already `displayStreak`, so a non-zero value
        // means the run is alive — it does not prove today has been counted.
        touchedToday: false,
        boostActive: Boolean(app?.xpBoost.active || app?.coinsBoost.active),
        lastEvent: null,
        hour: now.getHours(),
        // The intro line has to win on the very first poke, so that click is
        // reported as poke 0.
        pokes: firstVisit ? 0 : next,
        firstVisit,
      }),
    )

    setPokes(next)
    setOpen(true)
    if (firstVisit) markMascotSeen()
  }, [open, pokes, app])

  if (!hydrated || pref === 'off') return null
  // Nothing to say to a logged-out visitor, and no state to say it from.
  if (!app?.isAuthenticated) return null
  // The versus route owns the bottom-right corner.
  if (pathname?.startsWith('/versus')) return null
  // A chest ceremony is already the centre of attention.
  if (chestPhase !== 'idle') return null

  const size = pref === 'minimal' ? 52 : 78

  return (
    <div className={ANCHOR}>
      {open && line && (
        <div className="relative mb-2 ml-auto w-[min(240px,calc(100vw-2.5rem))] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
          <p className="m-0 font-ui text-[13px] leading-snug text-[var(--gg-ink)]">{line.text}</p>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="mt-2 cursor-pointer border-none bg-transparent p-0 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)] underline"
          >
            {PREF_LABEL[pref]}
          </button>

          {menuOpen && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 border-t-2 border-dashed border-[var(--gg-rule)] pt-2">
              {(['on', 'minimal', 'off'] as MascotPreference[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    writeMascotPreference(value)
                    setMenuOpen(false)
                    if (value === 'off') setOpen(false)
                  }}
                  aria-pressed={value === pref}
                  /* The ink follows the background rather than being pinned to
                     #141118: on `--gg-paper`, which is #150f21 in the dark
                     theme, the unpicked options rendered as flat blocks with no
                     readable label on them. */
                  className={`cursor-pointer border-2 border-[var(--gg-edge)] px-1.5 py-[1px] font-mono text-[9px] font-bold uppercase tracking-[1px] ${
                    value === pref
                      ? 'bg-[var(--gg-lime)] text-[#141118]'
                      : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
                  }`}
                >
                  {PREF_LABEL[value]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={handlePoke}
        aria-label={open ? 'Schowaj Gorka' : 'Zagadaj do Gorka'}
        className="ml-auto block cursor-pointer border-none bg-transparent p-0"
      >
        <img
          src={ggArt(line?.art ?? 'blobIdleSm')}
          alt=""
          aria-hidden
          draggable={false}
          style={{
            width: size,
            height: 'auto',
            filter: 'drop-shadow(4px 5px 0 rgb(0 0 0 / 0.3))',
            animation: 'ggfloat 4.2s ease-in-out infinite',
          }}
        />
      </button>
    </div>
  )
}
