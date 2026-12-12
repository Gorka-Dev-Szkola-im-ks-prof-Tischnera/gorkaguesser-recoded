'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { GGIcon, GGMeta } from '@/components/gg'
import { QrCode } from './QrCode'
import { ACT_LIME, ACT_PAPER, ACT_YELLOW } from './rows'

interface ReferralInfo {
  referralCode: string
  totalReferred: number
  pendingClaim: number
  rewardPerReferral: { coins: number; gems: number }
}

/**
 * Zaproś: the player's referral link as a QR code (drawn here, see qr.ts),
 * "Udostępnij" through the phone's share sheet where there is one, and
 * "Kopiuj link" everywhere (with a select-the-text fallback when the
 * clipboard is off limits). Whoever signs up with it sends the owner a friend request.
 */
export function InvitePanel() {
  const [info, setInfo] = useState<ReferralInfo | null>(null)
  const [failed, setFailed] = useState(false)
  const [origin, setOrigin] = useState('')
  const [canShare, setCanShare] = useState(false)
  const [copied, setCopied] = useState(false)
  const fieldRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    // The page's own origin (a test server shares its own link) and whether
    // this browser has a share sheet: both only exist in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values, read once on mount
    setOrigin(window.location.origin)
    setCanShare(typeof navigator.share === 'function')
    fetch('/api/referrals')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: ReferralInfo) => { if (alive) setInfo(d) })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [])

  const url = info && origin ? `${origin}/register/referral/${encodeURIComponent(info.referralCode)}` : ''

  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Link skopiowany!')
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // No clipboard (an http test server, a locked-down browser): select
      // the link so a long press copies it.
      fieldRef.current?.focus()
      fieldRef.current?.select()
      toast('Zaznaczyłem link: przytrzymaj i skopiuj')
    }
  }

  const share = async () => {
    if (!url) return
    try {
      await navigator.share({
        title: 'GórkaGuesser',
        text: 'Zgadnij, gdzie jesteśmy na Górce. Gramy razem?',
        url,
      })
    } catch (err) {
      // Closing the sheet is not an error; anything else falls back to copy.
      if ((err as { name?: string } | null)?.name !== 'AbortError') void copy()
    }
  }

  if (failed) {
    return <p className="m-0 px-2 py-8 text-center font-hand text-[20px] text-[var(--gg-muted)]">Nie udało się wczytać linku. Odśwież stronę.</p>
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="gg-fr-slap relative w-full max-w-[320px] -rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]">
        <span
          aria-hidden
          className="absolute -top-3 left-1/2 h-5 w-24 -translate-x-1/2 rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] opacity-90"
        />
        <div className="mx-auto aspect-square w-full max-w-[240px] border-[3px] border-[var(--gg-edge)] bg-white">
          {url ? (
            <QrCode value={url} size={240} label="Kod QR z Twoim linkiem zaproszenia" />
          ) : (
            <span className="flex h-full items-center justify-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#6B6475]">
              Wczytuję…
            </span>
          )}
        </div>
        <p className="m-0 mt-3 text-center font-hand text-[20px] leading-tight text-[var(--gg-ink)]">
          zeskanuj i graj ze mną!
        </p>
      </div>

      <div className="flex w-full max-w-[420px] flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <GGMeta>Twój link</GGMeta>
          <input
            ref={fieldRef}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Twój link zaproszenia"
            className="gg-field min-h-11 w-full font-mono text-[12px]"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {canShare && (
            <button type="button" className={cn(ACT_YELLOW, 'flex-1 text-[12px]')} disabled={!url} onClick={share}>
              <GGIcon group="emoji" name="peace-hand" size={18} />
              Udostępnij
            </button>
          )}
          <button
            type="button"
            className={cn(canShare ? ACT_PAPER : ACT_LIME, 'flex-1 text-[12px]')}
            disabled={!url}
            onClick={copy}
          >
            <GGIcon group={copied ? 'fun' : 'object'} name={copied ? 'checkmark' : 'scissors'} size={18} />
            {copied ? 'Skopiowane' : 'Kopiuj link'}
          </button>
        </div>
      </div>

      <ol className="m-0 flex w-full max-w-[420px] list-none flex-col gap-2 p-0">
        {[
          'Wyślij link albo pokaż kod QR.',
          'Kto założy konto z Twojego linku, od razu wyśle Ci zaproszenie do znajomych.',
          info
            ? `Gdy pogra (10 gier albo godzina), dostajesz ${info.rewardPerReferral.coins} monet i ${info.rewardPerReferral.gems} gemów.`
            : 'Gdy pogra, dostajecie oboje nagrodę.',
        ].map((step, i) => (
          <li key={step} className="flex items-start gap-3 font-ui text-[14px] leading-snug text-[var(--gg-ink)]">
            <span className="flex h-7 w-7 flex-none -rotate-3 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] font-num text-[15px] text-white">
              {i + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>

      <Link
        href="/referrals"
        className="inline-flex min-h-11 items-center gap-2 border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] px-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
      >
        Twoje polecenia{info ? ` (${info.totalReferred})` : ''}
        {info && info.pendingClaim > 0 && (
          <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 text-[#141118]">{info.pendingClaim} do odebrania</span>
        )}
      </Link>
    </div>
  )
}
