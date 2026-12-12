'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'

/** Must match `viewport.themeColor` in app/layout.tsx and `--gg-hud-bg` in shell.css. */
export const THEME_COLOR_LIGHT = '#fdfbf6'
export const THEME_COLOR_DARK = '#0b0713'

/**
 * Keeps the browser chrome (Android's status bar, Safari's tab tint) the
 * colour of the HUD.
 *
 * The root layout ships two `<meta name="theme-color">` tags keyed on
 * `prefers-color-scheme`, which is right for the default "system" theme and
 * paints before any script. A player who picked "Jasny" on a dark phone (or
 * the other way round) would still get the OS colour, so once next-themes
 * knows the resolved theme this rewrites both tags to it. Both, because the
 * browser picks whichever one's media query matches. It re-applies after each
 * navigation in case the metadata in <head> was re-rendered.
 */
export default function ThemeColorSync() {
  const { resolvedTheme } = useTheme()
  const pathname = usePathname()

  useEffect(() => {
    if (resolvedTheme !== 'light' && resolvedTheme !== 'dark') return
    const color = resolvedTheme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.setAttribute('content', color)
    }
  }, [resolvedTheme, pathname])

  return null
}
