'use client'

import { useRef, useState } from 'react'
import { CONSENT_LABELS, decideConsent, useConsent, type Consent } from '@/components/CookieConsent'

/** Space Mono status pill on the cookie rows. */
function StatusChip({ tone, children }: { tone: 'on' | 'off' | 'none'; children: React.ReactNode }) {
  const TONE = {
    on: 'bg-[var(--gg-lime)] text-[#141118]',
    off: 'bg-[var(--gg-yellow)] text-[#141118]',
    none: 'bg-[var(--gg-track)] text-[var(--gg-ink)]',
  } as const
  return (
    <span
      className={`shrink-0 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${TONE[tone]}`}
    >
      {children}
    </span>
  )
}

function CookieRow({ title, hint, status }: { title: string; hint: string; status: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="m-0 font-ui text-[14px] font-bold text-[var(--gg-ink)]">{title}</p>
        <p className="m-0 mt-0.5 font-ui text-[12px] leading-[1.45] text-[var(--gg-muted)]">{hint}</p>
      </div>
      {status}
    </div>
  )
}

/**
 * The consent panel, shared by /cookies and /privacy.
 *
 * It offers exactly the banner's two answers, with the banner's own labels
 * (CONSENT_LABELS) and its own buttons, and it records them through the same
 * `decideConsent` the banner calls, so the two can never disagree about what
 * a click means, and a choice made here closes an open banner at once.
 *
 * Before hydration the stored choice is unknown (the server cannot read
 * localStorage), so the ad row shows a neutral "Sprawdzam…" rather than a
 * guess that might flip a moment later.
 */
export default function CookiePreferences() {
  const consent = useConsent()
  const [saved, setSaved] = useState(false)
  // A second click restarts the "Zapisano" note instead of letting the first
  // timer cut it short. Firing after unmount is harmless (a no-op setState).
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function decide(next: Consent) {
    decideConsent(next)
    setSaved(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setSaved(false), 3000)
  }

  const adStatus =
    consent === undefined ? (
      <StatusChip tone="none">Sprawdzam…</StatusChip>
    ) : consent === 'accepted' ? (
      <StatusChip tone="on">Włączone</StatusChip>
    ) : consent === 'rejected' ? (
      <StatusChip tone="off">Wyłączone</StatusChip>
    ) : (
      <StatusChip tone="none">Brak decyzji</StatusChip>
    )

  return (
    <div className="mt-2 flex flex-col gap-4 border-[3px] border-dashed border-[var(--gg-sketch)] p-4">
      <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
        Twoja zgoda na pliki cookie
      </span>

      <CookieRow
        title="Niezbędne, bezpieczeństwo i ustawienia"
        hint="Logowanie, ochrona formularzy, Twoje ustawienia. Zawsze włączone, nie wymagają zgody."
        status={<StatusChip tone="on">Zawsze</StatusChip>}
      />

      <CookieRow
        title="Reklamowe (Google AdSense)"
        hint="Limit powtórzeń i liczenie wyświetleń reklam. Reklamy są niespersonalizowane przy obu wyborach."
        status={adStatus}
      />

      <div className="flex flex-col gap-2 pt-1">
        <div className="flex gap-2.5" role="group" aria-label="Zgoda na pliki reklamowe">
          <button
            type="button"
            onClick={() => decide('rejected')}
            aria-pressed={consent === 'rejected'}
            className="gg-cookie-btn gg-cookie-btn--quiet"
          >
            {consent === 'rejected' && <span aria-hidden>✓&nbsp;</span>}
            {CONSENT_LABELS.rejected}
          </button>
          <button
            type="button"
            onClick={() => decide('accepted')}
            aria-pressed={consent === 'accepted'}
            className="gg-cookie-btn gg-cookie-btn--accept"
          >
            {consent === 'accepted' && <span aria-hidden>✓&nbsp;</span>}
            {CONSENT_LABELS.accepted}
          </button>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="min-h-[16px] font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-ink)]"
        >
          {saved ? `✓ Zapisano: ${consent ? CONSENT_LABELS[consent] : ''}` : ''}
        </span>
      </div>
    </div>
  )
}
