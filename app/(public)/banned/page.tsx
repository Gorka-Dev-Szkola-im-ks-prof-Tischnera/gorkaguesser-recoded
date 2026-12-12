import Link from 'next/link'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { signOut } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { sitePageMetadata } from '@/components/site/metadata'

/* A screen about one account: never a search result, but a full card in case
   the link gets pasted somewhere. */
export const metadata = sitePageMetadata({
  title: 'Konto zablokowane',
  description: 'Informacja o blokadzie konta GórkaGuesser i o tym, jak się od niej odwołać.',
  path: '/banned',
  noindex: true,
})

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
        {label}
      </dt>
      <dd className="m-0 text-right font-ui text-[13px] font-bold text-[var(--gg-ink)]">{value}</dd>
    </div>
  )
}

export default async function BannedPage() {
  const session = await auth()

  if (!session?.user?.id) notFound()

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { isBanned: true, banReason: true },
  })

  if (!user?.isBanned) notFound()

  const banReason = user.banReason ?? null

  return (
    <div id="tresc" tabIndex={-1} className="flex min-h-screen items-center justify-center px-4 py-12 outline-none">
      <div className="w-[min(520px,94vw)] -rotate-[0.5deg] rounded-[4px] border-[3px] border-[var(--gg-pink)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_var(--gg-shadow)]">

        {/* Header */}
        <div className="flex items-center gap-3 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-[18px] py-3.5">
          <img
            src={ggIcon('emoji', 'skull')}
            alt=""
            aria-hidden
            draggable={false}
            width={30}
            height={30}
            className="w-[30px] flex-none select-none"
          />
          <h1
            className="m-0 font-display text-[19px] uppercase tracking-[1px] text-white"
            style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
          >
            Konto zablokowane
          </h1>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-4 px-5 py-[22px]">
          <img
            src={ggArt('blobGhost')}
            alt=""
            aria-hidden
            draggable={false}
            className="w-[120px] select-none self-center"
            style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}
          />

          <p className="m-0 font-ui text-[15px] leading-[1.55] text-[var(--gg-ink)]">
            Twoje konto w GórkaGuesser zostało zablokowane przez moderację. Do czasu zdjęcia blokady nie
            zagrasz ani nie wejdziesz na czat.
          </p>

          <dl className="m-0 flex flex-col gap-2.5 border-[3px] border-dashed border-[var(--gg-sketch)] p-3.5">
            <DetailRow label="Powód" value={banReason ?? 'nie podano'} />
            <DetailRow label="Odwołanie" value="formularz kontaktowy, kategoria Konto" />
          </dl>

          <p className="m-0 font-mono text-[11px] uppercase leading-[1.6] tracking-[1px] text-[var(--gg-meta)]">
            Jeśli uważasz, że to błąd, napisz odwołanie przez{' '}
            <Link href="/contact?kategoria=konto" className="text-[var(--gg-pink)] underline underline-offset-2">
              formularz kontaktowy
            </Link>
            . Zasady odwołań są w regulaminie.
          </p>

          <div className="flex flex-wrap gap-3">
            <form
              action={async () => {
                'use server'
                await signOut({ redirectTo: '/login' })
              }}
              className="min-w-[170px] flex-1"
            >
              <button
                type="submit"
                className="w-full cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-3 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
              >
                Wyloguj się
              </button>
            </form>
            <Link
              href="/regulamin"
              className="flex-none border-[3px] border-dashed border-[var(--gg-sketch)] px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              Regulamin
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
