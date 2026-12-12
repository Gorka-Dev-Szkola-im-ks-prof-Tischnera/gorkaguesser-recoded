'use client'

import { useEffect, useState } from 'react'
import { EARN_RULES, POWER_UPS, allowedPowerUps } from '@/lib/versusPowerUps'
import type { RoomKind, RoomSettings } from '@/lib/versusTypes'
import { TAPE } from '@/features/versus/versusTheme'

/* eslint-disable @next/next/no-img-element -- die-cut icon art from /public,
   as everywhere in versus. */

/**
 * The lobby's power-up section: on or off for this room, which ones this
 * mode hands out, how they are earned, the host's switch, and a note when
 * this account has them switched off in Ustawienia.
 */
export function PowerUpsLobby({ settings, kind, isHost, onToggle }: {
  settings: RoomSettings
  kind: RoomKind
  isHost: boolean
  /** Host only: switch power-ups for this room. */
  onToggle?: (next: boolean) => void
}) {
  const optedOut = useOwnPowerUpsOff()
  const on = Boolean(settings.powerUps)
  const allowed = allowedPowerUps({ ...settings, powerUps: true })

  if (kind === 'bot') {
    return (
      <p className="m-0 px-4 pb-3.5 font-ui text-xs text-[var(--gg-muted)]">
        Mecz rankingowy z botem: bez power-upów.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-2.5 border-t-2 border-dashed border-[var(--gg-rule)] px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-num text-[13px] tracking-[1px] text-[var(--gg-ink)]">Power-upy</span>
        {isHost && onToggle ? (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            onClick={() => onToggle(!on)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2.5 px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors duration-150 ${
              on
                ? 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[2px_2px_0_var(--gg-edge)]'
                : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
            }`}
          >
            <span
              aria-hidden
              className="h-3.5 w-3.5 flex-none border-[3px]"
              style={{ background: on ? '#141118' : 'transparent', borderColor: on ? '#141118' : 'var(--gg-sketch)' }}
            />
            {on ? 'Włączone' : 'Wyłączone'}
          </button>
        ) : (
          <span className={`${TAPE} ${on ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-paper)] text-[var(--gg-muted)]'}`}>
            {on ? 'Włączone' : 'Wyłączone'}
          </span>
        )}
      </div>

      {on ? (
        <>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Power-upy w tym trybie">
            {allowed.map((key) => {
              const def = POWER_UPS[key]
              return (
                <li
                  key={key}
                  title={def.desc}
                  className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{ background: def.color, color: def.ink }}
                >
                  <img src={def.icon} alt="" aria-hidden draggable={false} className="w-4" />
                  {def.label}
                </li>
              )
            })}
          </ul>
          <p className="m-0 font-ui text-xs leading-snug text-[var(--gg-muted)]">
            Zdobywasz je za: {EARN_RULES.join(', ')}. Masz najwyżej dwa naraz, jeden na rundę
            <span className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline"> (klawisze Q i E)</span>.
          </p>
          {optedOut && (
            <p className="m-0 font-ui text-xs font-bold text-[var(--gg-pink)]">
              Masz power-upy wyłączone w Ustawieniach, więc w tym meczu ich nie zdobywasz.
            </p>
          )}
        </>
      ) : (
        <p className="m-0 font-ui text-xs text-[var(--gg-muted)]">
          {kind === 'quick'
            ? 'W szybkim meczu gra się bez power-upów.'
            : 'W tym pokoju gra się bez power-upów.'}
          {isHost && onToggle ? ' Możesz je włączyć przed startem.' : ''}
        </p>
      )}
    </div>
  )
}

/** Has this account switched power-ups off (Ustawienia)? False until known. */
function useOwnPowerUpsOff(): boolean {
  const [off, setOff] = useState(false)
  useEffect(() => {
    let alive = true
    fetch('/api/profile/power-ups', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { enabled?: unknown } | null) => {
        if (alive && data && typeof data.enabled === 'boolean') setOff(!data.enabled)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return off
}
