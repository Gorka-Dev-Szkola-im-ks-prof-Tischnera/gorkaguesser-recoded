'use client'

import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import {
  GG_CEREMONY_SCRIM_CLASS,
  GG_CEREMONY_OVER_MODAL_CLASS,
} from '@/components/appDocksLayers'

/**
 * The shell every celebration in the game is built out of.
 *
 * The gift ceremony and the chest ceremony had grown into the same component
 * twice: same scrim, same tilted die-cut card, same corner tape, same body
 * scroll lock, same Escape handling, same pink dismiss button. Only the numbers
 * differed, and they differed by a pixel. This is that shell, so the next
 * celebration (a level-up, a solved puzzle, a purchase) costs an afternoon
 * instead of another copy.
 *
 * What it deliberately does NOT own: the stage. Each ceremony draws its own
 * parcel, chest or trophy, and its own reveal timing. The shell is chrome.
 */

/** Where the ceremony sits in the z-index ladder. */
export type GGCeremonyLayer =
  /**
   * The default. Dims the page but leaves the navbar and mobile nav legible,
   * so a reward flying into the currency pills has somewhere visible to land.
   */
  | 'page'
  /**
   * Full bleed and above page modals (z-260). Only for a ceremony launched
   * from inside a `GGModal`, which is still mounted at z-250 behind it and
   * would otherwise cover the whole thing. The gift flow is the case.
   */
  | 'over-modal'

export type GGCeremonyTone = 'pink' | 'yellow' | 'lime'

const TAPE: Record<GGCeremonyTone, string> = {
  pink: 'bg-[var(--gg-pink)] text-white',
  yellow: 'bg-[var(--gg-yellow)] text-[#141118]',
  lime: 'bg-[var(--gg-lime)] text-[var(--gg-lime-ink)]',
}

export interface GGCeremonyProps {
  /** Corner tape text: the tier name, "Prezent", "Nowy poziom". */
  label: React.ReactNode
  tone?: GGCeremonyTone
  layer?: GGCeremonyLayer
  /** Announced to screen readers. Change it as the ceremony progresses. */
  ariaLabel: string
  /**
   * Whether Escape closes.
   *
   * False until the reward is safely banked, always. Letting the player bail
   * mid-flight suggests the thing did not go through, and it did: every number
   * in a ceremony was decided server-side before the first frame.
   */
  dismissible?: boolean
  onDismiss?: () => void
  className?: string
  children: React.ReactNode
}

export function GGCeremony({
  label,
  tone = 'pink',
  layer = 'page',
  ariaLabel,
  dismissible = false,
  onDismiss,
  className,
  children,
}: GGCeremonyProps) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onDismiss?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [dismissible, onDismiss])

  const overModal = layer === 'over-modal'

  return (
    <div
      /* `gg-swap-in` is opacity-only by design. A transform on a full-bleed
         scrim would make it the containing block for every `position: fixed`
         box a ceremony renders inside it. */
      className={cn(
        'gg-swap-in pointer-events-auto flex items-center justify-center',
        overModal
          ? `${GG_CEREMONY_OVER_MODAL_CLASS} bg-[rgb(11_7_19_/_0.84)] p-5`
          : `${GG_CEREMONY_SCRIM_CLASS} bg-[rgb(11_7_19_/_0.82)] px-4`,
      )}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      <div
        className={cn(
          'gg-pop-in relative flex -rotate-[0.6deg] flex-col items-center gap-3 rounded-[4px]',
          'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-5',
          overModal
            ? 'w-[min(420px,94vw)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]'
            : 'w-[min(420px,92vw)] shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_var(--gg-shadow)]',
          className,
        )}
      >
        <span
          className={cn(
            'absolute -top-3 left-4 -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-0.5',
            'font-mono text-[11px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)]',
            TAPE[tone],
          )}
        >
          {label}
        </span>
        {children}
      </div>
    </div>
  )
}

/**
 * The pink "Super" button that ends a ceremony. Shared because both ceremonies
 * had it character for character, including the text shadow.
 */
export function GGCeremonyDismiss({
  onClick,
  disabled,
  style,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  /** For the outro cascade: the gift stages this one in last. */
  style?: React.CSSProperties
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-1 w-full cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60"
      style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)', ...style }}
    >
      {children}
    </button>
  )
}
