'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { GGGrain } from '@/components/gg'
import { ggArt, ggIcon } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

/**
 * The design's "przerwa techniczna / brak połączenia" treatment, wired to the
 * public segment's error boundary: grain wall, spinning gears, a sleeping blob
 * and a manual retry. Nothing retries on a timer — a failing request would
 * hammer the server.
 */
export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--gg-deep)] px-4 py-12">
      <GGGrain
        colors={['#7B2FF2', '#B18FE0', '#22C9E0']}
        back="#140B20"
        softness={0.85}
        intensity={0.5}
        grain={0.6}
        className="absolute inset-0"
      />

      <img
        src={ggIcon('ui', 'gear')}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute left-[8%] top-[14%] w-20 select-none opacity-50"
        style={{ animation: 'ggspin 9s linear infinite' }}
      />
      <img
        src={ggIcon('ui', 'gear')}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute bottom-[16%] right-[9%] w-[110px] select-none opacity-40"
        style={{ animation: 'ggspin 13s linear reverse infinite' }}
      />

      <div className="relative flex max-w-[520px] flex-col items-center gap-4 text-center">
        <div className="relative">
          <img
            src={ggArt('blobSleeping')}
            alt=""
            aria-hidden
            draggable={false}
            className="w-[140px] select-none"
            style={{
              animation: 'ggwobble 2.6s ease-in-out infinite',
              filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.45))',
            }}
          />
          <span className="absolute -top-2 right-[-14px] rotate-[8deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2.5 py-[3px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_3px_0_rgb(0_0_0_/_0.45)]">
            0 kresek
          </span>
        </div>

        <h1
          className="m-0 font-display text-[clamp(1.6rem,3.4vw,2.2rem)] uppercase tracking-[1px] text-white"
          style={{ textShadow: '3px 3px 0 var(--gg-pink)' }}
        >
          Straciliśmy połączenie
        </h1>

        <p className="m-0 -rotate-2 font-hand text-[26px] text-[var(--gg-yellow)]">zaraz wracamy!</p>

        <p className="m-0 font-ui text-[15px] leading-[1.55] text-[#E7DBFA]">
          Coś poszło nie tak po naszej stronie. Twoje postępy są bezpieczne — spróbuj załadować stronę
          jeszcze raz.
        </p>

        <div className="flex items-center gap-2.5 border-[3px] border-dashed border-[#9587AE] bg-[rgb(11_7_19_/_0.55)] px-4 py-2.5">
          <span
            aria-hidden
            className="h-[11px] w-[11px] rounded-full bg-[var(--gg-pink)]"
            style={{ animation: 'ggpulse 1.2s infinite' }}
          />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
            Próba {attempt} {error.digest ? `· ${error.digest.slice(0, 8)}` : ''}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setAttempt((n) => n + 1)
              reset()
            }}
            className="-rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-6 py-3 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_6px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            Spróbuj teraz
          </button>
          <Link
            href="/"
            className="border-[3px] border-dashed border-[#9587AE] px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Strona główna
          </Link>
        </div>
      </div>
    </div>
  )
}
