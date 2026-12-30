import Link from 'next/link'
import { notFound } from 'next/navigation'
import { auth, signOut } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { sitePageMetadata } from '@/components/site/metadata'
import { DeadEnd, Ways } from '@/features/states/DeadEnd'

/* A screen about one account: never a search result, but a full card in case
   the link gets pasted somewhere. */
export const metadata = sitePageMetadata({
  title: 'Konto zablokowane',
  description: 'Informacja o blokadzie konta GórkaGuesser i o tym, jak się od niej odwołać.',
  path: '/banned',
  noindex: true,
})

async function leave() {
  'use server'
  await signOut({ redirectTo: '/login' })
}

/** Where proxy.ts sends a banned account from every page. A ban has a reason but no end: a moderator lifts it. */
export default async function BannedPage() {
  const session = await auth()
  if (!session?.user?.id) notFound()

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { isBanned: true, banReason: true },
  })
  if (!user?.isBanned) notFound()

  return (
    <DeadEnd icon="a-lock" words={['BLOKADA']} plain tint="me" label="Konto zablokowane" tape="Konto zablokowane" text="Twoje konto w GórkaGuesser zostało zablokowane przez moderację. Do czasu zdjęcia blokady nie zagrasz ani nie wejdziesz na czat.">
      <div className="rww wp11-card">
        <dl className="sydl">
          <div><dt>Powód</dt><dd>{user.banReason || 'nie podano'}</dd></div>
          <div><dt>Odwołanie</dt><dd>formularz kontaktowy, kategoria Konto</dd></div>
        </dl>
      </div>
      <Ways>
        <BtnLink tone="y" href="/contact?kategoria=konto">Napisz odwołanie</BtnLink>
        <form action={leave}><Btn tone="c" type="submit">Wyloguj się</Btn></form>
      </Ways>
      <small className="synote">Zasady odwołań są w <Link href="/regulamin">regulaminie</Link>. Przedmioty i postęp czekają na koncie.</small>
    </DeadEnd>
  )
}
