'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Light/dark switch, styled as a rotated sticker button.
 *
 * Renders a same-sized placeholder until mounted — `resolvedTheme` is unknown
 * on the server, and swapping the icon after hydration would shift the navbar.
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
        'flex h-9 w-9 flex-none items-center justify-center',
        'border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)]',
        'shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150',
        'hover:-translate-y-0.5 hover:rotate-[-6deg] active:translate-y-0.5',
        className,
      )}
    >
      {mounted ? (
        isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />
      ) : (
        <span className="h-4 w-4" />
      )}
    </button>
  )
}
