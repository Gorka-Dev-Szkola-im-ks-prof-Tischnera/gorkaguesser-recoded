import Link from 'next/link'
import { GGButton } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="flex max-w-[540px] flex-col items-center gap-5 text-center">
        <h1 className="sr-only">404: nie znaleziono strony</h1>

        {/* Giant numeral with the broken blob hanging off it */}
        <div className="relative">
          <span
            aria-hidden
            className="block select-none font-num leading-[0.85] text-[var(--gg-ink)]"
            style={{ fontSize: 'clamp(110px, 20vw, 190px)', textShadow: '6px 6px 0 var(--gg-pink)' }}
          >
            404
          </span>
          <img
            src={ggArt('blobBroken')}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute -top-6 right-[-46px] w-[104px] select-none sm:right-[-70px] sm:w-[130px]"
            style={{
              animation: 'ggwobble 2.4s ease-in-out infinite',
              filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))',
            }}
          />
        </div>

        <p className="m-0 -rotate-2 font-hand text-[32px] text-[var(--gg-pink)]">zgubiłeś się na Górce</p>

        <p className="m-0 font-ui text-[15px] leading-[1.55] text-[var(--gg-muted)]">
          Ta lokacja nie istnieje albo nie masz do niej dostępu. Sprawdź adres albo wróć na stronę główną.
        </p>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-3.5">
          {/* '/' rather than /home: a guest can land here too, and the landing
              page forwards a signed-in player to /home by itself. */}
          <GGButton as={Link} href="/">
            Strona główna
          </GGButton>
          <Link
            href="/guest-game"
            className="border-[3px] border-dashed border-[var(--gg-sketch)] px-[18px] py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Zagraj rundę
          </Link>
        </div>
      </div>
    </div>
  )
}
