'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { GGButton } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

/**
 * Error boundary for the whole (app) group: /home, /game, /shop, /profile and
 * the rest. Before it existed a throw anywhere in there fell through to Next's
 * bare default page.
 *
 * It renders inside the (app) layout, so the navbar and docks stay put and the
 * player can still navigate away. `retry()` re-fetches and re-renders only
 * this segment; nothing retries on a timer, because a failing request would
 * hammer the server. Next 16.3+ passes `retry` (and `error` as `unknown`, since
 * a client component can throw anything), see
 * node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md.
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    console.error(error)
  }, [error])

  const digest =
    error instanceof Error && typeof (error as Error & { digest?: unknown }).digest === 'string'
      ? (error as Error & { digest: string }).digest.slice(0, 8)
      : null

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="flex max-w-[540px] flex-col items-center gap-5 text-center">
        <div className="relative">
          <img
            src={ggArt('blobBroken')}
            alt=""
            aria-hidden
            draggable={false}
            width={150}
            height={150}
            className="w-[130px] select-none sm:w-[150px]"
            style={{
              animation: 'ggwobble 2.4s ease-in-out infinite',
              filter: 'drop-shadow(4px 5px 0 var(--gg-shadow))',
            }}
          />
          <span className="absolute -top-1 right-[-22px] rotate-[8deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2.5 py-[3px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_3px_0_var(--gg-shadow)]">
            Ups!
          </span>
        </div>

        <h1
          className="m-0 font-display text-[clamp(1.6rem,3.4vw,2.2rem)] uppercase tracking-[1px] text-[var(--gg-ink)]"
          style={{ textShadow: '3px 3px 0 var(--gg-pink)' }}
        >
          Coś się wysypało
        </h1>

        <p className="m-0 -rotate-2 font-hand text-[26px] text-[var(--gg-pink)]">to nasza wina, nie Twoja</p>

        <p className="m-0 font-ui text-[15px] leading-[1.55] text-[var(--gg-muted)]">
          Ta część GórkaGuessera nie załadowała się poprawnie. Twoje monety, postępy i przedmioty są
          bezpieczne. Spróbuj jeszcze raz, a jeśli błąd wraca, daj nam znać przez formularz kontaktowy.
        </p>

        {(attempt > 0 || digest) && (
          <p className="m-0 border-[3px] border-dashed border-[var(--gg-sketch)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            {attempt > 0 ? `Próba ${attempt}` : 'Kod błędu'}
            {digest ? ` · ${digest}` : ''}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center justify-center gap-3.5">
          <GGButton
            type="button"
            onClick={() => {
              setAttempt((n) => n + 1)
              retry()
            }}
          >
            Spróbuj ponownie
          </GGButton>
          <Link
            href="/"
            className="border-[3px] border-dashed border-[var(--gg-sketch)] px-[18px] py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Strona główna
          </Link>
          <Link
            href="/contact"
            className="px-2 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] no-underline transition-colors hover:text-[var(--gg-pink)]"
          >
            Zgłoś błąd
          </Link>
        </div>
      </div>
    </div>
  )
}
