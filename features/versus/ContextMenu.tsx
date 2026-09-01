'use client'

import { useEffect, useRef } from 'react'
import { ggIcon } from '@/lib/ggAssets'
import { CARD } from '@/features/versus/versusTheme'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Context Menu ──────────────────────────────────────────────────────────────

interface ContextMenuProps {
  isHost: boolean
  isAdminOrMod: boolean
  isMuted: boolean
  onKick?: () => void
  onGlobalMute?: () => void
  onLocalMute: () => void
  onBan?: () => void
  onClose: () => void
}

export function ContextMenu({ isHost, isAdminOrMod, isMuted, onKick, onGlobalMute, onLocalMute, onBan, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [onClose])

  return (
    <div
      ref={ref}
      className={`absolute right-0 top-8 z-50 min-w-[176px] overflow-hidden ${CARD}`}
    >
      {isHost && onKick && (
        <button
          onClick={() => { onKick(); onClose() }}
          className="flex w-full cursor-pointer items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-colors hover:bg-[var(--gg-pink)] hover:text-white"
        >
          <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-5" />
          Wyrzuć
        </button>
      )}
      {isHost && onGlobalMute && (
        <button
          onClick={() => { onGlobalMute(); onClose() }}
          className="flex w-full cursor-pointer items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors hover:bg-[var(--gg-yellow)] hover:text-[#141118]"
        >
          <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-5" />
          Wycisz (globalnie)
        </button>
      )}
      {isAdminOrMod && onBan && (
        <button
          onClick={() => { onBan(); onClose() }}
          className="flex w-full cursor-pointer items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-colors hover:bg-[var(--gg-pink)] hover:text-white"
        >
          <img src={ggIcon('ui', 'shield')} alt="" aria-hidden draggable={false} className="w-5" />
          Ban
        </button>
      )}
      <button
        onClick={() => { onLocalMute(); onClose() }}
        className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:bg-[var(--gg-track)] hover:text-[var(--gg-ink)]"
      >
        <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-5" />
        {isMuted ? 'Odcisz dla siebie' : 'Wycisz dla siebie'}
      </button>
    </div>
  )
}
