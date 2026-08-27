'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/**
 * Light/dark switch, styled as one of the navbar's die-cut icon buttons.
 *
 * Renders a same-sized placeholder until mounted — `resolvedTheme` is unknown
 * on the server, and swapping the icon after hydration would shift the navbar.
 *
 * The navbar bar itself is `--gg-deep`, which is ink-dark in *both* colour
 * schemes, so this button keeps the design's literal dark chip colour rather
 * than `--gg-card` (which flips to cream in the light scheme and would vanish
 * the artwork).
 */
export default function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      title={isDark ? 'Tryb jasny' : 'Tryb ciemny'}
      aria-label={isDark ? 'Włącz tryb jasny' : 'Włącz tryb ciemny'}
      className={cn(
        'flex h-[34px] w-[34px] flex-none cursor-pointer items-center justify-center',
        'border-2 border-[var(--gg-edge)] bg-[#241B33]',
        'shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150',
        'hover:rotate-6 active:translate-y-0.5',
        className,
      )}
    >
      {mounted ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={ggIcon('nature', isDark ? 'sun' : 'moon')}
          alt=""
          aria-hidden
          draggable={false}
          className="w-[19px]"
        />
      ) : (
        <span className="h-[19px] w-[19px]" />
      )}
    </button>
  )
}
