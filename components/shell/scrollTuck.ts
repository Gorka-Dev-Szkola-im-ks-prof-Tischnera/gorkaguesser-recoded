'use client'

import { useEffect } from 'react'

/*
 * Below 1024 px Gorek (his peek tab at the screen edge, or the full mascot
 * on /home) floats over the page, and a long list or a form scrolls under
 * him. While the player scrolls down he tucks away; the first scroll up, the
 * top of the page or its end brings him back. This only sets
 * `html[data-gg-tucked]`: the motion is a CSS transition
 * (`.gg-gorek-dock` in components/shell/shell.css), so prefers-reduced-motion
 * and the "mniej ruchu" switch collapse it like every other transition. From
 * 1024 px the CSS ignores the attribute. (The online count used to float
 * here too; it lives in the HUD now and never needs to tuck.)
 *
 * A count keeps one scroll listener running while any caller is on screen,
 * and the attribute goes when the last one leaves, so another floating
 * companion can call the hook too.
 */

const TUCK_ATTR = 'data-gg-tucked'
/** Near the top the page has room for both: never tuck there. */
const TOP_ZONE_PX = 80
/** Ignore jitter: a scroll smaller than this changes nothing. */
const STEP_PX = 8

let users = 0
let detach: (() => void) | null = null

function attach(): () => void {
  const root = document.documentElement
  let lastY = window.scrollY
  let tucked = false

  const set = (on: boolean) => {
    if (on === tucked) return
    tucked = on
    if (on) root.setAttribute(TUCK_ATTR, '')
    else root.removeAttribute(TUCK_ATTR)
  }

  const onScroll = () => {
    const y = window.scrollY
    const atEnd = window.innerHeight + y >= root.scrollHeight - STEP_PX
    if (y < TOP_ZONE_PX || atEnd) {
      set(false)
      lastY = y
      return
    }
    const dy = y - lastY
    if (Math.abs(dy) < STEP_PX) return
    set(dy > 0)
    lastY = y
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
    root.removeAttribute(TUCK_ATTR)
  }
}

/** Tuck the floating companion (Gorek) away while the page scrolls down. */
export function useScrollTuck(active: boolean) {
  useEffect(() => {
    if (!active) return
    users += 1
    if (users === 1) detach = attach()
    return () => {
      users -= 1
      if (users === 0) {
        detach?.()
        detach = null
      }
    }
  }, [active])
}
