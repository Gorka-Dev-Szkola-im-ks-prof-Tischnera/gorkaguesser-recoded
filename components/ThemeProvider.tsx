'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { MotionConfig } from 'framer-motion'
import ThemeColorSync from '@/components/shell/ThemeColorSync'
import { THEME_STORAGE_KEY } from '@/components/settings/storageKeys'

/**
 * Wraps the app in next-themes so the GG token layer in globals.css can flip
 * between the light and dark schemes. `next-themes` was already a dependency
 * but nothing ever wrapped the tree, so `useTheme()` always reported "system".
 *
 * The default is "system": a phone in dark mode gets the dark wall, a phone in
 * light mode the paper, until the player picks one in the Ustawienia sheet
 * (stored under `gg-theme` as "system" | "light" | "dark").
 *
 * `ThemeColorSync` rides along to keep `<meta name="theme-color">` on the
 * resolved theme rather than the OS one.
 *
 * `MotionConfig reducedMotion="user"` rides along because this is the one
 * client component that already wraps everything. The global reduce block in
 * globals.css collapses CSS animations, which is almost all of this app's
 * motion, but framer-motion drives transforms from JS and never sees a media
 * query: without this, the eleven files using `motion.*` would keep animating
 * for a player who asked them not to. One line here beats a `useReducedMotion`
 * call in each of them, and it covers whatever gets added next.
 */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey={THEME_STORAGE_KEY}
    >
      <ThemeColorSync />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </NextThemesProvider>
  )
}
