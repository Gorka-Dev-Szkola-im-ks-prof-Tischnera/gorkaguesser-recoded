'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { ggArt } from '@/lib/ggAssets'
import { useScrollTuck } from '@/components/shell/scrollTuck'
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
 *
 * At rest he is a peek tab at the right screen edge (`data-peek`, styled in
 * components/shell/shell.css), still inside the stack, so he never lands on
 * the versus dock. The full mascot shows while he talks, and at rest only on
 * /home when the screen is tall enough that he clears the mode tiles. A
 * shorter /home is all tiles from the HUD to the dock, so the tab would land
 * on one: there he steps aside at rest (the greeting's sticker is still him).
 */
const ANCHOR = 'pointer-events-auto flex flex-col items-end'

/**
 * Where the full mascot at rest above the dock clears the /home mode tiles:
 * every width from 1024 px (the tiles keep to the left column there), a phone
 * at least 780 px tall (the tiles end about 610 px down, 627 px at 360 px
 * wide where the greeting wraps, and his floating art reaches about 150 px
 * above the bottom), and anything at least 900 px tall (a tablet's taller
 * tiles). On a shorter /home the peek tab would cover a tile, so he is not
 * shown there at rest (360 x 640, 375 x 667, a landscape phone).
 */
const HOME_FULL_QUERY = '(min-width: 1024px), (max-width: 639.98px) and (min-height: 780px), (min-height: 900px)'

function subscribeHomeFull(onChange: () => void): () => void {
  const mq = window.matchMedia(HOME_FULL_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
const readHomeFull = () => window.matchMedia(HOME_FULL_QUERY).matches

/** Focus that came from the keyboard. False where the selector is unknown. */
function isKeyboardFocus(el: Element): boolean {
  try {
    return el.matches(':focus-visible')
  } catch {
    return false
  }
}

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

  const homeTall = useSyncExternalStore(subscribeHomeFull, readHomeFull, () => false)

  const [open, setOpen] = useState(false)
  const [pokes, setPokes] = useState(0)
  const [line, setLine] = useState<MascotLine | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  /** Opened by keyboard focus on the peek tab: he goes back when focus leaves him. */
  const openedByFocus = useRef(false)

  const close = useCallback(() => {
    openedByFocus.current = false
    setOpen(false)
    setMenuOpen(false)
  }, [])

  const openUp = useCallback(() => {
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
  }, [pokes, app])

  const handlePoke = useCallback(() => {
    if (open) {
      close()
      return
    }
    // A tap or Enter: he stays until he is tapped again, as before.
    openedByFocus.current = false
    openUp()
  }, [open, close, openUp])

  const visible =
    hydrated && pref !== 'off'
    // Nothing to say to a logged-out visitor, and no state to say it from.
    && Boolean(app?.isAuthenticated)
    // The versus route owns the bottom-right corner.
    && !pathname?.startsWith('/versus')
    // So do the plan editors (/admin/lern-map, Połączenia): the plan's floor
    // buttons sit in its bottom-right corner, and on a phone the plan reaches
    // down to where Gorek floats.
    && !pathname?.startsWith('/admin/lern-map')
    // A chest ceremony is already the centre of attention.
    && chestPhase === 'idle'
    // A /home too short for him to rest clear of the mode tiles (see
    // HOME_FULL_QUERY): tiles fill it from the HUD to the dock, so even the
    // peek tab would sit on one.
    && !(pathname === '/home' && !homeTall)
  const size = pref === 'minimal' ? 'sm' : 'md'
  // The full mascot at rest: only on /home, and only where he clears the
  // mode tiles (elsewhere on /home he is not shown at rest, see `visible`).
  // Everywhere else at rest he is the peek tab at the screen edge.
  const restFull = pathname === '/home' && homeTall
  const peek = !open && !restFull

  // While the full mascot rests above the dock, <main> keeps a band free
  // under him (components/shell/shell.css, `data-gg-mascot`), so the page's
  // last row ends above him instead of under him. The peek tab needs none,
  // and an open bubble is a moment, not a layout. A DOM attribute, not
  // state: nothing here re-renders.
  const band = visible && restFull
  useEffect(() => {
    if (!band) return
    const root = document.documentElement
    root.setAttribute('data-gg-mascot', size)
    return () => root.removeAttribute('data-gg-mascot')
  }, [band, size])

  // Below 1024 px he tucks away while the page scrolls down (not while he
  // is talking: an open bubble stays put, see .gg-gorek-dock in shell.css).
  useScrollTuck(visible)

  if (!visible) return null

  return (
    <div
      className={`gg-gorek-dock ${ANCHOR}`}
      data-open={open ? '' : undefined}
      data-peek={peek ? '' : undefined}
      data-full={restFull ? '' : undefined}
      onBlur={(e) => {
        // Opened by tabbing onto the peek tab: once focus moves on past him
        // (and his bubble), he goes back to the edge.
        if (openedByFocus.current && !e.currentTarget.contains(e.relatedTarget as Node | null)) close()
      }}
    >
      {open && line && (
        <div className="relative mb-2 ml-auto w-[min(240px,calc(100vw-2.5rem))] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
          <p className="m-0 font-ui text-[13px] leading-snug text-[var(--gg-ink)]">{line.text}</p>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="mt-1 inline-flex min-h-11 cursor-pointer items-center border-none bg-transparent p-0 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] underline"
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
                    if (value === 'off') close()
                  }}
                  aria-pressed={value === pref}
                  /* The ink follows the background rather than being pinned to
                     #141118: on `--gg-paper`, which is #150f21 in the dark
                     theme, the unpicked options rendered as flat blocks with no
                     readable label on them. */
                  className={`inline-flex min-h-11 cursor-pointer items-center border-2 border-[var(--gg-edge)] px-2 font-mono text-[11px] font-bold uppercase tracking-[1px] ${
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

      {/* One button in every state, so focus stays on it when the peek tab
          opens into the full mascot and back. Tapping opens him; so does
          keyboard focus on the peek tab (:focus-visible only, so a mouse or
          touch press does not open and then close him in one go). */}
      <button
        type="button"
        onClick={handlePoke}
        onFocus={(e) => {
          if (!peek || !isKeyboardFocus(e.currentTarget)) return
          openUp()
          openedByFocus.current = true
        }}
        aria-label={open ? 'Schowaj Gorka' : 'Zagadaj do Gorka'}
        aria-expanded={open}
        className="gg-gorek-poke"
      >
        {/* The face is the yellow tab while he peeks and a plain box
            otherwise. The art is 78 px, or 52 px on a phone and when set to
            "Gorek cicho" (.gg-gorek-art in components/shell/shell.css). */}
        <span className="gg-gorek-face">
          <img
            src={ggArt(line?.art ?? 'blobIdleSm')}
            alt=""
            aria-hidden
            draggable={false}
            className="gg-gorek-art"
            data-size={size}
          />
        </span>
      </button>
    </div>
  )
}
