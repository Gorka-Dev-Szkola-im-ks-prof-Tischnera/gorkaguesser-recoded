'use client'

import Link from 'next/link'
import { useTheme } from 'next-themes'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'
import { ggIcon } from '@/lib/ggAssets'
import { useAccessibility } from '@/components/AccessibilityProvider'
import ShellSheet from '@/components/shell/ShellSheet'
import { closeShellSheet, useOpenShellSheet } from '@/components/shell/shellStore'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { useLowTimeFx, writeLowTimeFx } from './lowTimeFx'
import { usePresenceSettings } from '@/components/realtime/usePresenceSettings'
import { INVITE_POLICIES, INVITE_POLICY_LABELS } from '@/lib/socket/realtimeContract'

/* eslint-disable @next/next/no-img-element -- fixed-size icon art from /public */

/**
 * "Ustawienia": the one settings sheet, opened from the HUD gear (or from the
 * "Więcej" menu, or from anywhere via `openSettingsSheet()`).
 *
 * Where each switch is stored:
 *  - Motyw            next-themes, localStorage `gg-theme` ("system" | "light" | "dark")
 *  - Mniej ruchu      lib/accessibility.ts, localStorage `gg_a11y` (reduceMotion)
 *  - Wysoki kontrast  lib/accessibility.ts, localStorage `gg_a11y` (highContrast)
 *  - Efekt czasu      ./lowTimeFx.ts, localStorage `gg-lowtime-fx` ("1" | "0", default on)
 *  - Power-upy        on the account: `User.powerUpsEnabled`, through
 *                     /api/profile/power-ups (signed in only)
 *  - Pokazuj online   on the account: `User.showOnline`, and
 *  - Kto zaprasza     `User.invitePolicy`, both through /api/presence/settings
 *                     (signed in only; components/realtime/usePresenceSettings.ts)
 */

const THEMES = [
  { value: 'system', label: 'System', icon: ggIcon('object', 'battery') },
  { value: 'light', label: 'Jasny', icon: ggIcon('nature', 'sun') },
  { value: 'dark', label: 'Ciemny', icon: ggIcon('nature', 'moon') },
] as const

/** True once hydrated, without a mount effect. `theme` is unknown on the server. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
}

function Row({
  icon,
  title,
  hint,
  children,
  soon = false,
}: {
  icon: string
  title: string
  hint: string
  children: React.ReactNode
  soon?: boolean
}) {
  return (
    <div className={cn('flex items-center gap-3 px-4 py-3', soon && 'opacity-70')}>
      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] shadow-[2px_2px_0_var(--gg-shadow)]">
        <img src={icon} alt="" aria-hidden draggable={false} className="w-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-ui text-[15px] font-bold leading-tight text-[var(--gg-ink)]">
          {title}
          {soon && (
            <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
              wkrótce
            </span>
          )}
        </span>
        <span className="mt-0.5 block font-ui text-[13px] leading-snug text-[var(--gg-muted)]">{hint}</span>
      </span>
      <span className="flex-none">{children}</span>
    </div>
  )
}

/** A die-cut on/off switch. 52×32 visible, 44 px tall hit area. */
function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange?: (next: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className="gg-switch group flex h-11 w-[60px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 disabled:cursor-not-allowed"
    >
      <span
        aria-hidden
        className={cn(
          'relative block h-8 w-[52px] rounded-[4px] border-[3px] border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)] transition-colors duration-150',
          checked ? 'bg-[var(--gg-lime)]' : 'bg-[var(--gg-track)]',
        )}
      >
        <span
          className={cn(
            'gg-switch-knob absolute top-[3px] h-5 w-5 rounded-[3px] border-2 border-[var(--gg-edge)] bg-[var(--gg-halo)]',
            checked ? 'left-[24px]' : 'left-[3px]',
          )}
        />
      </span>
    </button>
  )
}

/**
 * "Power-upy w grach online": the account's own switch for versus power-ups.
 * Off hides the tray and stops earning; the server reads it again at every
 * match start, so a change lands with the next match. Read when the sheet
 * opens, saved at once, put back if the save fails.
 */
function PowerUpsRow({ open }: { open: boolean }) {
  const authed = useAppStateOptional()?.isAuthenticated ?? false
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open || !authed) return
    let alive = true
    fetch('/api/profile/power-ups', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { enabled?: unknown } | null) => {
        if (alive && data && typeof data.enabled === 'boolean') setEnabled(data.enabled)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [open, authed])

  function change(next: boolean) {
    const before = enabled
    setEnabled(next)
    setSaving(true)
    setFailed(false)
    fetch('/api/profile/power-ups', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: next }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { enabled?: unknown }) => {
        if (typeof data.enabled === 'boolean') setEnabled(data.enabled)
      })
      .catch(() => {
        setEnabled(before)
        setFailed(true)
      })
      .finally(() => setSaving(false))
  }

  const hint = !authed
    ? 'Zaloguj się, żeby to zmienić. Bez konta nie grasz online.'
    : failed
      ? 'Nie udało się zapisać. Spróbuj jeszcze raz.'
      : 'Zdobywasz je w meczach Versus za dobre rundy, używasz dotykiem albo klawiszami Q i E. Zmiana działa od następnego meczu, zapisana na koncie.'

  return (
    <Row icon={ggIcon('nature', 'lightning')} title="Power-upy w grach online" hint={hint}>
      <Toggle
        label="Power-upy w grach online"
        checked={authed ? (enabled ?? true) : false}
        disabled={!authed || enabled === null || saving}
        onChange={change}
      />
    </Row>
  )
}

/**
 * "Pokazuj, że jestem online" and "Kto może mnie zapraszać": the account's
 * presence privacy (User.showOnline, User.invitePolicy). Off looks offline to
 * everyone, friends included; the policy covers duel challenges and party
 * invites alike. Read when the sheet opens, saved at once.
 */
function PresenceRows({ open }: { open: boolean }) {
  const authed = useAppStateOptional()?.isAuthenticated ?? false
  const { value, saving, failed, save } = usePresenceSettings(open, authed)
  const locked = !authed || value === null || saving
  const policy = value?.invitePolicy ?? 'friends'

  const showHint = !authed
    ? 'Zaloguj się, żeby to zmienić.'
    : failed
      ? 'Nie udało się zapisać. Spróbuj jeszcze raz.'
      : 'Po wyłączeniu wyglądasz na offline dla wszystkich, także dla znajomych, i nie ma cię na liście online.'

  return (
    <>
      <Row icon={ggIcon('hexbtn', 'wifi-lb')} title="Pokazuj, że jestem online" hint={showHint}>
        <Toggle
          label="Pokazuj, że jestem online"
          checked={authed ? (value?.showOnline ?? true) : false}
          disabled={locked}
          onChange={(next) => save({ showOnline: next })}
        />
      </Row>
      <div className="px-4 pb-3 pt-1">
        {/* Same icon tile and type as the switch rows above. */}
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] shadow-[2px_2px_0_var(--gg-shadow)]">
            <img src={ggIcon('object', 'key')} alt="" aria-hidden draggable={false} className="w-7" />
          </span>
          <span className="min-w-0 flex-1">
            <span id="gg-invite-policy" className="block font-ui text-[15px] font-bold leading-tight text-[var(--gg-ink)]">
              Kto może mnie zapraszać
            </span>
            <span className="mt-0.5 block font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
              Wyzwania na pojedynek i zaproszenia do pokoju. Kto nie może, i tak zobaczy cię online.
            </span>
          </span>
        </div>
        <div role="radiogroup" aria-labelledby="gg-invite-policy" className="mt-2.5 grid grid-cols-3 gap-2">
          {INVITE_POLICIES.map((p) => {
            const active = authed && policy === p
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={locked}
                onClick={() => save({ invitePolicy: p })}
                className={cn(
                  'gg-press min-h-11 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] px-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] transition-[background-color,box-shadow] duration-150 disabled:cursor-not-allowed',
                  active
                    ? 'bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)]'
                    : 'bg-[var(--gg-paper)] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]',
                )}
              >
                {INVITE_POLICY_LABELS[p]}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

export default function SettingsSheet() {
  const open = useOpenShellSheet() === 'settings'
  const { theme, setTheme } = useTheme()
  const hydrated = useHydrated()
  const { settings, set } = useAccessibility()
  const lowTimeFx = useLowTimeFx()
  const current = hydrated ? (theme ?? 'system') : null

  return (
    <ShellSheet open={open} onClose={closeShellSheet} title="Ustawienia" accent="var(--gg-purple)">
      {/* ── Motyw ── */}
      <section className="border-b-2 border-dashed border-[var(--gg-rule)] px-4 pb-4 pt-3">
        <span className="gg-meta mb-2 block text-[11px]">Motyw</span>
        <div role="radiogroup" aria-label="Motyw" className="grid grid-cols-3 gap-2.5">
          {THEMES.map(({ value, label, icon }, i) => {
            const active = current === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(value)}
                className={cn(
                  'gg-press flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[4px] border-[3px] border-[var(--gg-edge)] px-2 py-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] transition-[background-color,box-shadow] duration-150',
                  active
                    ? 'bg-[var(--gg-pink)] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]'
                    : 'bg-[var(--gg-paper)] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]',
                  i === 0 && '-rotate-1',
                  i === 2 && 'rotate-1',
                )}
              >
                <img src={icon} alt="" aria-hidden draggable={false} className="w-7" />
                {label}
              </button>
            )
          })}
        </div>
      </section>

      {/* ── Ruch i czytelność ── */}
      <section className="border-b-2 border-dashed border-[var(--gg-rule)] py-1">
        <Row icon={ggIcon('nature', 'wind')} title="Mniej ruchu" hint="Wyłącza animacje, przejścia i drgania.">
          <Toggle label="Mniej ruchu" checked={settings.reduceMotion} onChange={(v) => set('reduceMotion', v)} />
        </Row>
        <Row icon={ggIcon('object', 'sunglasses')} title="Wysoki kontrast" hint="Ciemniejszy tekst, pełne ramki, wyraźny fokus.">
          <Toggle label="Wysoki kontrast" checked={settings.highContrast} onChange={(v) => set('highContrast', v)} />
        </Row>
        <Row
          icon={ggIcon('fun', 'hourglass')}
          title="Efekt kończącego się czasu"
          hint="Czerwona winieta na brzegach ekranu i lekkie drżenie w ostatnich sekundach rundy, a na koniec bicie serca. Przy ograniczonym ruchu zostaje sama czerwona ramka."
        >
          <Toggle label="Efekt kończącego się czasu" checked={lowTimeFx} onChange={writeLowTimeFx} />
        </Row>
      </section>

      {/* ── Gra online ── */}
      <section className="border-b-2 border-dashed border-[var(--gg-rule)] py-1">
        <PowerUpsRow open={open} />
      </section>

      {/* ── Widoczność i zaproszenia ── */}
      <section className="border-b-2 border-dashed border-[var(--gg-rule)] py-1">
        <PresenceRows open={open} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:pb-4">
        <Link
          href="/dostepnosc"
          onClick={closeShellSheet}
          className="inline-flex min-h-11 items-center font-ui text-[14px] font-bold text-[var(--gg-link)] underline decoration-2 underline-offset-4"
        >
          Więcej opcji dostępności
        </Link>
        <span className="font-hand text-[18px] text-[var(--gg-meta)]">zapisane w tej przeglądarce</span>
      </div>
    </ShellSheet>
  )
}
