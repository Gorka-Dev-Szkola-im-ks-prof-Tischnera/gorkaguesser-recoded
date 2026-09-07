'use client'

import { useState, useSyncExternalStore } from 'react'
import { GGButton } from '@/components/gg'
import { applyNpa, removeNpa, grantConsent, denyConsent } from '@/components/CookieConsent'

type Consent = 'accepted' | 'rejected'

/** Space Mono status pill on the cookie rows. */
function StatusChip({ tone, children }: { tone: 'on' | 'off' | 'none'; children: React.ReactNode }) {
  const TONE = {
    on: 'bg-[var(--gg-lime)] text-[#141118]',
    off: 'bg-[var(--gg-yellow)] text-[#141118]',
    none: 'bg-[var(--gg-track)] text-[var(--gg-ink)]',
  } as const
  return (
    <span
      className={`shrink-0 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[1.5px] shadow-[2px_2px_0_var(--gg-shadow)] ${TONE[tone]}`}
    >
      {children}
    </span>
  )
}

function CookieRow({
  title,
  hint,
  status,
}: {
  title: string
  hint: string
  status: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="m-0 font-ui text-[14px] font-bold text-[var(--gg-ink)]">{title}</p>
        <p className="m-0 mt-0.5 font-mono text-[10px] uppercase tracking-[1px] text-[var(--gg-meta)]">{hint}</p>
      </div>
      {status}
    </div>
  )
}

/* ── The stored decision ──────────────────────────────────────────────────
   `gdpr_consent` is written by three places: the banner, this panel, and the
   boot script in app/layout.tsx. It is an external store, so it is read as
   one — the same shape as lib/reducedMotion.ts — rather than through an effect
   that copies it into state on mount.

   The server snapshot is `null`, which renders "Brak decyzji": correct for a
   first visit, and React swaps in the real value right after hydration without
   a mismatch warning.
   ─────────────────────────────────────────────────────────────────────────── */

const listeners = new Set<() => void>()

function getConsent(): Consent | null {
  try {
    const stored = localStorage.getItem('gdpr_consent')
    return stored === 'accepted' || stored === 'rejected' ? stored : null
  } catch {
    /* storage blocked: treat it as an undecided visit */
    return null
  }
}

function getServerConsent(): Consent | null {
  return null
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

/**
 * The consent manager, shared by /privacy and /cookies.
 *
 * It lived inside the privacy page until the cookie policy got a page of its
 * own. Two copies of a control that writes `gdpr_consent` and reconfigures
 * AdSense is exactly the kind of duplication that drifts: one page ends up
 * calling `grantConsent()` without `removeNpa()` and nobody notices, because
 * both still look like they worked.
 */
export default function CookiePreferences() {
  const consent = useSyncExternalStore(subscribe, getConsent, getServerConsent)
  const [saved, setSaved] = useState(false)

  /**
   * Same ordering rule as the banner in components/CookieConsent.tsx: store the
   * choice and update the UI first, then talk to gtag and adsbygoogle inside a
   * `try`. Those calls reach into objects owned by third-party scripts and can
   * throw; when they did, the "✓ Zapisano" confirmation never appeared and the
   * page looked like it had ignored the click.
   */
  function decide(next: Consent) {
    try {
      localStorage.setItem('gdpr_consent', next)
    } catch {
      /* storage blocked; the session still gets its choice */
    }
    for (const listener of listeners) listener()
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
    try {
      if (next === 'accepted') {
        grantConsent()
        removeNpa()
      } else {
        denyConsent()
        applyNpa()
      }
    } catch {
      /* the preference is recorded either way */
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-4 border-[3px] border-dashed border-[var(--gg-sketch)] p-4">
      <span className="font-mono text-[9px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
        Twoje preferencje plików cookie
      </span>

      {/* Necessary, always on */}
      <CookieRow
        title="Niezbędne"
        hint="Sesja logowania – zawsze włączone"
        status={<StatusChip tone="on">Włączone</StatusChip>}
      />

      {/* Advertising */}
      <CookieRow
        title="Reklamowe (Google AdSense)"
        hint="Spersonalizowane reklamy na podstawie Twojej aktywności"
        status={
          consent === 'accepted' ? (
            <StatusChip tone="on">Włączone</StatusChip>
          ) : consent === 'rejected' ? (
            <StatusChip tone="off">Wyłączone</StatusChip>
          ) : (
            <StatusChip tone="none">Brak decyzji</StatusChip>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          onClick={() => decide('rejected')}
          disabled={consent === 'rejected'}
          className="border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--gg-sketch)] disabled:hover:text-[var(--gg-muted)]"
        >
          Tylko niezbędne
        </button>
        <GGButton size="sm" onClick={() => decide('accepted')} disabled={consent === 'accepted'}>
          Zaakceptuj wszystkie
        </GGButton>
        <span
          role="status"
          aria-live="polite"
          className="font-mono text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--gg-lime)]"
        >
          {saved ? '✓ Zapisano' : ''}
        </span>
      </div>
    </div>
  )
}
