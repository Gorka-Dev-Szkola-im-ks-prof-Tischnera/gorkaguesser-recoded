'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { MotionConfig } from 'framer-motion'

/**
 * Wraps the app in next-themes so the GG token layer in globals.css can flip
 * between the light and dark schemes. `next-themes` was already a dependency
 * but nothing ever wrapped the tree, so `useTheme()` always reported "system".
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
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      storageKey="gg-theme"
    >
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </NextThemesProvider>
  )
}
