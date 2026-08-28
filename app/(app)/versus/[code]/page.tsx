import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { absoluteUrl } from '@/lib/siteUrl'

/**
 * `generateMetadata` and the page body both need the room, and both used to
 * issue their own `findUnique` with a different select — two round-trips per
 * render against a pool capped at 3. That mattered little while the route was
 * auth-gated and unreachable; now that it is public (see PUBLIC_PREFIX in
 * proxy.ts) and crawlers actually hit it, `cache()` collapses them into one.
 */
const getRoom = cache(async (code: string) =>
  prisma.room.findUnique({
    where: { code: code.toUpperCase() },
    select: { code: true, status: true, currentPlayers: true, maxPlayers: true, gamemode: true },
  }),
)

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params
  const room = await getRoom(code)

  /* Bare titles: the root layout applies the '%s · GórkaGuesser' template, so a
     title that appends the brand itself renders it twice. */
  if (!room) {
    return {
      title: 'Pokój nie istnieje',
      description: 'Ten pokój został zamknięty albo link jest nieprawidłowy.',
    }
  }

  const title = 'Zaproszono Cię do gry'
  const description = `Pokój ${room.code} — dołącz i zagraj w GórkaGuesser ze znajomymi.`

  /* No `images` here on purpose. The sibling opengraph-image.tsx is a Next file
     convention, and Next injects its (content-hashed) URL into og:image itself.
     Setting `images` manually would override that with a guessed path — the
     real one is /versus/<code>/opengraph-image-<hash>. */
  return {
    title,
    description,
    openGraph: {
      title: 'Zaproszono Cię do gry w GórkaGuesser!',
      description,
      url: absoluteUrl(`/versus/${room.code}`),
      siteName: 'GórkaGuesser',
      locale: 'pl_PL',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Zaproszono Cię do gry w GórkaGuesser!',
      description,
    },
  }
}

const ROW = 'flex items-center justify-between gap-3 border-b-2 border-dashed border-[var(--gg-rule)] py-2.5 last:border-b-0'

export default async function VersusInvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const upperCode = code.toUpperCase()

  const [session, room] = await Promise.all([auth(), getRoom(upperCode)])

  if (session?.user) {
    redirect(`/versus?join=${upperCode}`)
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] -rotate-[0.4deg] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
        {/* Banner */}
        <div className="relative overflow-hidden border-b-[3px] border-[var(--gg-edge)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggArt('bannerY2k')} alt="" aria-hidden draggable={false} className="block h-[124px] w-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('vs')}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute right-5 top-1/2 w-[104px] max-w-none -translate-y-1/2 -rotate-6"
            style={{ filter: 'drop-shadow(4px 5px 0 rgb(0 0 0 / 0.45))' }}
          />
          <span className="gg-tape absolute left-3 top-3 bg-[var(--gg-yellow)] text-[#141118]">
            GórkaGuesser
          </span>
        </div>

        {/* Head */}
        <div className="gg-panel-head">
          <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
            Zaproszenie do gry
          </span>
        </div>

        <div className="flex flex-col gap-5 p-5">
          {room ? (
            <>
              <div>
                <div className={ROW}>
                  <span className="gg-meta">Kod pokoju</span>
                  <span className="gg-tape bg-[var(--gg-yellow)] font-mono text-[12px] tracking-[3px] text-[#141118]">
                    {room.code}
                  </span>
                </div>
                <div className={ROW}>
                  <span className="gg-meta">Gracze</span>
                  <span className="inline-flex items-center gap-1.5 font-num text-[15px] text-[var(--gg-ink)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-[22px]" />
                    {room.currentPlayers}/{room.maxPlayers}
                  </span>
                </div>
                <div className={ROW}>
                  <span className="gg-meta">Status</span>
                  {room.status === 'waiting' ? (
                    <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                      Oczekuje
                    </span>
                  ) : (
                    <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                      W trakcie
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/versus?join=${upperCode}`)}`}
                  className="gg-submit -rotate-1 px-6 py-3 text-base no-underline"
                >
                  Zaloguj się i dołącz
                </Link>
                {/* The guest path was removed rather than repaired: it pushed to
                    /versus?join=…&guest=…, which is not public either, and
                    `join_room` resolves the username against a real User row
                    (lib/socket.ts) — nothing in the app has ever created a
                    "#guest" user, so every guest join was rejected. */}
                <Link
                  href="/register"
                  className="text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline hover:text-[var(--gg-pink)]"
                >
                  Nie masz konta? Załóż w 30 sekund
                </Link>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2.5 border-[3px] border-dashed border-[var(--gg-sketch)] px-5 py-9 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggArt('blobGhost')} alt="" aria-hidden draggable={false} className="w-28 opacity-80" />
              <span className="font-hand text-[26px] text-[var(--gg-muted)]">pusto tu…</span>
              <span className="gg-meta">Pokój nie istnieje</span>
              <p className="m-0 font-ui text-[12px] text-[var(--gg-muted)]">
                Pokój mógł zostać zamknięty lub link jest nieprawidłowy.
              </p>
              <Link
                href="/versus"
                className="mt-2 border-[3px] border-dashed border-[var(--gg-sketch)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Przejdź do lobby
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
