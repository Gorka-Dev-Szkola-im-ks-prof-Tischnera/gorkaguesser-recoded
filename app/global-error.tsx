'use client'

import { useEffect, useState } from 'react'
import './globals.css'
import { ggArt } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

/**
 * Last-resort boundary: it only shows when the root layout itself throws, and
 * it REPLACES that layout, so it brings its own <html> and <body>, the global
 * stylesheet and the brand faces (the root layout's next/font setup is not
 * mounted here). No theme provider either: it paints the dark "deep" look on
 * purpose, which reads fine whatever the player's theme was.
 *
 * Plain <a> links rather than next/link: the router lives under the root
 * layout that just failed, so a full page load is the honest way out.
 * See node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md.
 */

const FONT_FACES = `
@font-face { font-family: "Zupiter"; src: url("/gg/fonts/Zupiter.otf") format("opentype"); font-display: swap; }
@font-face { font-family: "Saira Semi Condensed"; src: url("/gg/fonts/SairaSemiCondensed-Regular.ttf") format("truetype"); font-display: swap; }
@font-face { font-family: "Rubik Doodle Shadow"; src: url("/gg/fonts/RubikDoodleShadow-Regular.woff2") format("woff2"); font-display: swap; }
`

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    console.error(error)
  }, [error])

  const digest =
    error instanceof Error && typeof (error as Error & { digest?: unknown }).digest === 'string'
      ? (error as Error & { digest: string }).digest.slice(0, 8)
      : null

  return (
    <html lang="pl" className="dark h-full antialiased">
      <head>
        <title>Coś się wysypało · GórkaGuesser</title>
        <meta name="robots" content="noindex" />
        <style dangerouslySetInnerHTML={{ __html: FONT_FACES }} />
      </head>
      <body className="min-h-full">
        <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--gg-deep)] px-4 py-12">
          <span aria-hidden className="gg-dots pointer-events-none absolute inset-0 opacity-60" />

          <div className="relative flex max-w-[520px] flex-col items-center gap-4 text-center">
            <div className="relative">
              <img
                src={ggArt('blobBroken')}
                alt=""
                aria-hidden
                draggable={false}
                width={150}
                height={150}
                className="w-[140px] select-none"
                style={{
                  animation: 'ggwobble 2.6s ease-in-out infinite',
                  filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.45))',
                }}
              />
              <span className="absolute -top-2 right-[-18px] rotate-[8deg] border-[3px] border-[#141118] bg-[var(--gg-pink)] px-2.5 py-[3px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_3px_0_rgb(0_0_0_/_0.45)]">
                Błąd
              </span>
            </div>

            <h1
              className="m-0 font-display text-[clamp(1.6rem,3.4vw,2.2rem)] uppercase tracking-[1px] text-white"
              style={{ textShadow: '3px 3px 0 var(--gg-pink)' }}
            >
              Coś się wysypało
            </h1>

            <p className="m-0 -rotate-2 font-hand text-[26px] text-[var(--gg-yellow)]">zaraz to ogarniemy</p>

            <p className="m-0 font-ui text-[15px] leading-[1.55] text-[#E7DBFA]">
              GórkaGuesser nie wczytał się poprawnie. Twoje postępy są bezpieczne. Spróbuj jeszcze raz albo
              wróć na stronę główną.
            </p>

            {(attempt > 0 || digest) && (
              <p className="m-0 border-[3px] border-dashed border-[#9587AE] bg-[rgb(11_7_19_/_0.55)] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                {attempt > 0 ? `Próba ${attempt}` : 'Kod błędu'}
                {digest ? ` · ${digest}` : ''}
              </p>
            )}

            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setAttempt((n) => n + 1)
                  retry()
                }}
                className="-rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-pink)] px-6 py-3 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_3px_#F3ECDE,4px_6px_0_#141118] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
              >
                Spróbuj ponownie
              </button>
              {/* A full page load on purpose: the root layout itself failed, so a
                  client-side transition would land in the same broken tree. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="border-[3px] border-dashed border-[#9587AE] px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#CDB9F2] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Strona główna
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  )
}
