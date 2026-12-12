'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* Hydration flag without an effect: the server snapshot says "not yet", the
   client snapshot says "yes", and React swaps them after hydration. Same
   result as the old mount effect, minus the extra render it forced. */
const noopSubscribe = () => () => {}
const useHydrated = () =>
  useSyncExternalStore(noopSubscribe, () => true, () => false)

const SIZE = {
  /** The navbar's dense icon row. */
  sm: { box: 'h-[34px] w-[34px]', icon: 'w-[19px]', blank: 'h-[19px] w-[19px]' },
  /** A full 44 px touch target: the site header and anything phone-first. */
  lg: { box: 'h-11 w-11', icon: 'w-6', blank: 'h-6 w-6' },
} as const

/**
 * Light/dark switch, styled as one of the die-cut icon buttons.
 *
 * Renders a same-sized placeholder until hydrated: `resolvedTheme` is unknown
 * on the server, and swapping the icon after hydration would shift the bar.
 *
 * Both bars it sits in (the navbar and the site header) are `--gg-deep`, which
 * is ink-dark in *both* colour schemes, so the button keeps the design's
 * literal dark chip colour rather than `--gg-card` (which flips to cream in
 * the light scheme and would vanish the artwork).
 */
export default function ThemeToggle({
  className,
  size = 'sm',
}: {
  className?: string
  size?: keyof typeof SIZE
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const hydrated = useHydrated()
  const s = SIZE[size]

  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      title={isDark ? 'Tryb jasny' : 'Tryb ciemny'}
      aria-label={isDark ? 'Włącz tryb jasny' : 'Włącz tryb ciemny'}
      className={cn(
        'flex flex-none cursor-pointer items-center justify-center',
        s.box,
        'border-2 border-[var(--gg-edge)] bg-[#241B33]',
        'shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150',
        'hover:rotate-6 active:translate-y-0.5',
        className,
      )}
    >
      {hydrated ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={ggIcon('nature', isDark ? 'sun' : 'moon')}
          alt=""
          aria-hidden
          draggable={false}
          className={s.icon}
        />
      ) : (
        <span className={s.blank} />
      )}
    </button>
  )
}
