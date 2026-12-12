/**
 * Browser-storage keys the "Ustawienia" sheet writes, in a plain module (no
 * 'use client') so server code such as the /cookies page can import the real
 * strings. Importing them from a 'use client' file in a server component would
 * hand back a client reference, not the string.
 *
 *   gg-theme       next-themes, "system" | "light" | "dark" (components/ThemeProvider.tsx)
 *   gg_a11y        accessibility switches, JSON (lib/accessibility.ts, not owned here)
 *   gg-lowtime-fx  low-time round effect, "1" | "0", missing = on (./lowTimeFx.ts)
 */
export const THEME_STORAGE_KEY = 'gg-theme'
export const LOW_TIME_FX_KEY = 'gg-lowtime-fx'
