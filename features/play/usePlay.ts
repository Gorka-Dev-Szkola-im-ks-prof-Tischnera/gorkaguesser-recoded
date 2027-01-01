'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { openWhy } from '@/components/redesign/app/guest'
import { say } from '@/components/redesign/app/say'
import { useKeys } from '@/components/redesign/app/useKeys'
import { sfx } from '@/lib/redesign/sfx'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { MODE_DAYS, needsAccount, type Mode, type ModeId } from './modes'

/** `search` says what is being looked for, `found` that it is there. Then the next page comes, and this one stays under it until it does. */
export type Phase = 'idle' | 'search' | 'found'
/** The key that was just pressed, for the drawings of keys on a computer. */
export type Cap = 'space' | 'left' | 'right' | 'esc' | `n${number}` | ''

const FOUND_MS = 3100
const SWIPE = 40
/** a finger that has just swiped over a button does not press it */
const AFTER_SWIPE = 350

/** The mode somebody left the page with. The browser's Back shows an old copy of the page, drawn with the mode before that. */
let last: ModeId | null = null
const remember = (id: ModeId) => {
  last = id
  // the name is spelled out, not MODE_COOKIE: npm run legal:check reads it here
  document.cookie = `gg_mode=${id}; path=/; max-age=${MODE_DAYS * 86_400}; samesite=lax`
}

interface Options {
  modes: readonly Mode[]
  /** what the server drew the page with */
  start: ModeId
  /** the page is about this mode whatever was picked before: somebody opened an invitation */
  fixed?: boolean
  /** without an account a mode with a padlock says why, and the screen stays where it is */
  guest?: boolean
  /** something is missing before GRAJ: points at it or asks for it, and returns true */
  hold?: (mode: Mode) => boolean
  /** The work behind the search. It resolves with the way into the game; left out, that is the mode's own page. */
  enter?: (mode: Mode, signal: AbortSignal) => Promise<() => void>
}

/** After a click with a mouse the screen has the keyboard back, so Space plays instead of pressing the same button again. */
export const letGo = (e: MouseEvent<HTMLElement>) => {
  if (e.detail > 0) e.currentTarget.blur()
}

/** One mode at a time: swiping, arrows, number keys, GRAJ and what comes after it. The same for a player and for a guest. */
export function usePlay({ modes, start, fixed, guest, hold, enter }: Options) {
  const router = useRouter()
  const pathname = usePathname()
  const [{ id, n, dir }, setAt] = useState<{ id: ModeId; n: number; dir: 1 | -1 }>(() => ({ id: last && !fixed && !(guest && needsAccount(last)) ? last : start, n: 0, dir: 1 }))
  const [phase, setPhase] = useState<Phase>('idle')
  const [cap, setCap] = useState<Cap>('')
  const run = useRef<{ stop: AbortController; open?: () => void; opened?: boolean } | null>(null)
  const timers = useRef<{ next?: number; ping?: number; cap?: number }>({})
  const from = useRef<number | null>(null)
  const swiped = useRef(0)

  const index = modes.findIndex((m) => m.id === id)
  const mode = modes[index]
  const near = (by: number) => modes[(index + by + modes.length) % modes.length]

  const quiet = () => {
    window.clearTimeout(timers.current.next)
    window.clearInterval(timers.current.ping)
  }

  useEffect(() => {
    const t = timers.current
    return () => {
      window.clearTimeout(t.next)
      window.clearInterval(t.ping)
      window.clearTimeout(t.cap)
      run.current?.stop.abort()
    }
  }, [])

  // GRAJ is the most likely thing to happen next
  const { href } = mode
  useEffect(() => {
    if (href) router.prefetch(href)
  }, [router, href])

  const go = (to: Mode, way: 1 | -1) => {
    if (phase !== 'idle' || to.id === id) return
    if (guest && needsAccount(to.id)) return openWhy(to.id)
    setAt({ id: to.id, n: n + 1, dir: way })
    remember(to.id)
    sfx.play('swipe')
  }

  const open = () => {
    const now = run.current
    if (!now?.open || now.opened) return
    now.opened = true
    quiet()
    now.open()
  }

  /** `sure`: whatever GRAJ had to ask first has been answered. */
  const play = (sure = false) => {
    if (phase !== 'idle' || (!sure && hold?.(mode))) return
    const mine = { stop: new AbortController() } as NonNullable<typeof run.current>
    run.current = mine
    setPhase('search')
    sfx.play('press')
    // The viewer of the photos is the heavy part of what comes next. The game itself is not asked for yet: its clock would already run.
    if (mode.found) void import('@photo-sphere-viewer/core').catch(() => {})
    const calm = prefersReducedMotion()
    if (!calm) {
      if (mode.id === 'versus' || mode.id === 'quick') {
        sfx.play('ping', { at: 0.3 })
        timers.current.ping = window.setInterval(() => sfx.play('ping'), 1250)
      } else sfx.roll(mode.wait - 150, 'tick')
    }
    const shown = new Promise<void>((done) => {
      timers.current.next = window.setTimeout(done, calm ? 0 : mode.wait)
    })
    const ready = enter ? enter(mode, mine.stop.signal) : Promise.resolve(() => router.push(mode.href))
    Promise.all([ready, shown]).then(([way]) => {
      if (run.current !== mine) return
      quiet()
      mine.open = way
      if (calm || !mode.found) return open()
      setPhase('found')
      sfx.play(mode.id === 'versus' ? 'match' : 'go')
      timers.current.next = window.setTimeout(open, FOUND_MS)
    }, (err: unknown) => {
      if (run.current !== mine) return
      quiet()
      run.current = null
      setPhase('idle')
      say(err instanceof Error && err.message ? err.message : 'Coś poszło nie tak. Spróbuj jeszcze raz.', { bad: true })
    })
  }

  const cancel = () => {
    const mine = run.current
    if (!mine) return
    run.current = null
    quiet()
    mine.stop.abort()
    setPhase('idle')
    sfx.hush()
    sfx.play('close')
    // the next page is already on its way: asking for this one calls it off
    if (mine.opened) router.replace(pathname + window.location.search)
  }

  const press = (e: KeyboardEvent, key: Cap, act: () => void) => {
    if (e.repeat) return
    act()
    setCap(key)
    window.clearTimeout(timers.current.cap)
    timers.current.cap = window.setTimeout(() => setCap(''), 160)
  }
  const main = (e: KeyboardEvent) => press(e, 'space', phase === 'found' ? open : () => play())
  const left = (e: KeyboardEvent) => press(e, 'left', () => go(near(-1), -1))
  const right = (e: KeyboardEvent) => press(e, 'right', () => go(near(1), 1))
  useKeys({
    ' ': main,
    Enter: main,
    ArrowLeft: left,
    a: left,
    ArrowRight: right,
    d: right,
    ...Object.fromEntries(modes.map((m, k) => [String(k + 1), (e: KeyboardEvent) => press(e, `n${k + 1}`, () => go(m, k > index ? 1 : -1))])),
    Escape: (e) => (phase === 'idle' ? false : press(e, 'esc', cancel)),
  })

  const afterSwipe = () => performance.now() - swiped.current < AFTER_SWIPE
  return {
    modes,
    mode,
    index,
    /** how many times the mode was changed since the page came: even and odd ones play their entrance from the other side */
    n,
    dir,
    phase,
    cap,
    prev: near(-1),
    next: near(1),
    play: () => play(),
    start: () => play(true),
    cancel,
    /** the found moment does not have to be watched to its end */
    skip: open,
    step: (by: 1 | -1) => !afterSwipe() && go(near(by), by),
    pick: (k: number) => !afterSwipe() && go(modes[k], k > index ? 1 : -1),
    swipe: {
      onPointerDown: (e: PointerEvent) => {
        from.current = e.isPrimary ? e.clientX : null
      },
      onPointerCancel: () => {
        from.current = null
      },
      onPointerUp: (e: PointerEvent) => {
        if (from.current === null) return
        const by = e.clientX - from.current
        from.current = null
        if (Math.abs(by) <= SWIPE) return
        swiped.current = performance.now()
        const way = by < 0 ? 1 : -1
        go(near(way), way)
      },
    },
  }
}

export type Play = ReturnType<typeof usePlay>
