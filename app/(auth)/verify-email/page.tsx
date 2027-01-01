import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { loadShell } from '@/lib/shell'
import { sitePageMetadata } from '@/components/site/metadata'
import { codeOnItsWay, pauseAfter } from '@/features/states/codePause'
import { ConfirmEmail } from '@/features/states/ConfirmEmail'
import { one, type Query } from '../_lib/entryProps'

/* A one-shot flow: never a search result, and the canonical drops the query. */
export const metadata = sitePageMetadata({
  title: 'Potwierdź e-mail',
  description: 'Potwierdź adres e-mail konta GórkaGuesser kodem z wiadomości.',
  path: '/verify-email',
  noindex: true,
})

/**
 * The step after signing up with a password: `?email=` is the new account's address and `?sent=` when its code went out, in seconds.
 * Without them it is about the account somebody is signed in to. Whether an address has an account at all is never said here.
 */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  const { player } = await loadShell()
  const email = one(query.email)?.trim() || player?.email
  // Signed in and no address: an account from Librus, with nothing to confirm.
  if (!email) redirect(player ? '/home' : '/login?haslo=1')
  if (player?.email !== email) return <ConfirmEmail mine={false} email={email} wait={pauseAfter(Number(one(query.sent)) * 1000 || 0)} />

  if (player.verifyDaysLeft === null) redirect('/home')
  const code = await prisma.user.findUnique({ where: { id: player.id }, select: { emailVerifyExpires: true } })
  return <ConfirmEmail mine email={email} wait={codeOnItsWay(code?.emailVerifyExpires ?? null)} />
}
