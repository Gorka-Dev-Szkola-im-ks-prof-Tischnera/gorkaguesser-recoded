'use client'

import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { GAME_HOTKEY_GROUPS, GAME_HOTKEYS, type GameHotkeyAction } from '@/lib/gameHotkeys'
import { HOTKEY_HELP_ATTR } from '@/features/game/useGameHotkeys'

/**
 * The `?` overlay: every game key, from the same table the listener reads.
 *
 * A modal dialog (the hotkey layer lets only `?` and Esc through while it is
 * up). Focus goes to its close button and comes back to whatever had it.
 * Portalled to the body at z 125: above the map sheet (120), below the
 * cookie banner (130).
 */
export default function HotkeyHelp({
  open,
  onClose,
  hide = [],
}: {
  open: boolean
  onClose: () => void
  /** Actions this screen does not have (versus has no `next`). */
  hide?: GameHotkeyAction[]
}) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [open])

  if (!open || typeof document === 'undefined') return null

  const rows = GAME_HOTKEYS.filter((h) => !hide.includes(h.action))

  return createPortal(
    <div
      className="fixed inset-0 z-[125] grid place-items-center bg-[rgb(11_7_19_/_0.72)] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        {...{ [HOTKEY_HELP_ATTR]: '' }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === '?') {
            e.preventDefault()
            e.stopPropagation()
            onClose()
          } else if (e.key === 'Tab') {
            // One control in here; keep focus on it.
            e.preventDefault()
            closeRef.current?.focus()
          }
        }}
        className="gg-pop-in flex max-h-[min(88dvh,680px)] w-full max-w-[560px] flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_rgb(0_0_0_/_0.5)]"
      >
        <div className="gg-panel-head flex-none py-1 pl-4 pr-1">
          <h2
            id={titleId}
            className="m-0 font-display text-[19px] uppercase tracking-[1px] text-white"
            style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}
          >
            Klawisze
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij listę klawiszy"
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">
          {GAME_HOTKEY_GROUPS.map((group) => {
            const inGroup = rows.filter((h) => h.group === group)
            if (inGroup.length === 0) return null
            return (
              <section key={group} className="mt-3 first:mt-1">
                <h3 className="m-0 mb-1.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">{group}</h3>
                <dl className="m-0">
                  {inGroup.map((h) => (
                    <div
                      key={h.action}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b-2 border-dashed border-[var(--gg-rule)] py-2 last:border-b-0"
                      style={{ opacity: h.reserved ? 0.6 : 1 }}
                    >
                      <dt className="min-w-0 flex-1 font-ui text-[14px] text-[var(--gg-ink)]">
                        {h.label}
                        {h.note && <span className="ml-1.5 font-mono text-[11px] text-[var(--gg-muted)]">({h.note})</span>}
                      </dt>
                      <dd className="m-0 flex flex-wrap justify-end gap-1">
                        {h.caps.map((c) => (
                          <kbd
                            key={c}
                            className="inline-flex min-w-[26px] items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1.5 py-0.5 font-mono text-[12px] font-bold not-italic text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]"
                          >
                            {c}
                          </kbd>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          })}
          <p className="mb-0 mt-3 font-mono text-[11px] text-[var(--gg-muted)]">
            Klawisze nie działają, gdy piszesz w polu tekstowym, na przykład na czacie.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
