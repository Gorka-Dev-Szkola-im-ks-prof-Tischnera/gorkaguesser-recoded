import Link from 'next/link'
import { GGGrain } from '@/components/gg/GGGrain'
import AdminEditLink from '@/features/explore/AdminEditLink'
import LernMap from '@/features/explore/LernMap'

/**
 * Eksploruj: the school map, for people who do not know the school yet.
 *
 * A server component, so the heading and the intro below are in the HTML a
 * crawler (or a slow phone) gets first; the metadata lives in layout.tsx. The
 * map, the 360s and the walk are the client part (features/explore/LernMap),
 * and the 360 viewer inside it loads in the browser only.
 */
export default function LernMapPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#22C9E0']} back="#140B20" intensity={0.35} />

      <div className="relative z-10 mx-auto flex max-w-[1440px] flex-col gap-3 px-3 py-3 sm:px-4 sm:py-4">
        {/* This page is outside the (app) shell, so it has no navbar and no
            mobile tab bar; without this row the only way back is the browser's
            own button, which on a phone is a swipe people do not always know. */}
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[2px_2px_0_var(--gg-shadow)]"
          >
            ← GórkaGuesser
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="gg-tape hidden bg-[var(--gg-cyan)] text-[#141118] sm:inline-block">Eksploruj</span>
            {/* The backdrop is dark in both themes, so the text that sits on it
                takes the dark palette (`dark`): light ink on #140B20. */}
            <h1
              className="dark m-0 truncate font-display text-[clamp(1.25rem,4.2vw,1.9rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}
            >
              Plan szkoły
            </h1>
          </div>
          <AdminEditLink />
        </header>

        <p className="dark m-0 max-w-[70ch] font-ui text-[13px] leading-snug text-[var(--gg-muted)] sm:text-[14px]">
          Znajdź salę, sekretariat albo bibliotekę, zobacz je w 360 i przejdź do nich korytarzami krok po kroku.
        </p>

        <LernMap />
      </div>
    </div>
  )
}
