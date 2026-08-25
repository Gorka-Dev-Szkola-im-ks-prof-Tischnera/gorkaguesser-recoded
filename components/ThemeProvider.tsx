'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'

/**
 * Wraps the app in next-themes so the GG token layer in globals.css can flip
 * between the light and dark schemes. `next-themes` was already a dependency
 * but nothing ever wrapped the tree, so `useTheme()` always reported "system".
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
      {children}
    </NextThemesProvider>
  )
}
