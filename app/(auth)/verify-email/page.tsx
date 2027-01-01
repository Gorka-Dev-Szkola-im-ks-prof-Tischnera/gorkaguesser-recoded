import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { loadShell } from '@/lib/shell'
import { sitePageMetadata } from '@/components/site/metadata'
import { codeOnItsWay, pauseAfter } from '@/features/states/codePause'
import { ConfirmEmail } from '@/features/states/ConfirmEmail'
import { safeReturnTo } from '@/lib/gorkaapi/returnTo'
import { one, type Query } from '../_lib/entryProps'

/* A one-shot flow: never a search result, and the canonical drops the query. */
export const metadata = sitePageMetadata({
  title: 'Potwierdź e-mail',
  description: 'Potwierdź adres e-mail konta GórkaGuesser kodem z wiadomości.',
  path: '/verify-email',
  noindex: true,
})

/**
 * The step after signing up with a password (`?nowe=1`): about the account somebody is signed in to, and `?callbackUrl=` is where the game
 * goes on. For somebody who is not, `?email=` names the account and `?sent=` says when its code went out, in seconds; whether an address
 * has an account at all is never said here.
 */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  const { player } = await loadShell()
  const email = one(query.email)?.trim().toLowerCase() || player?.email
  if (!email) redirect('/login?haslo=1')
  if (player?.email !== email) return <ConfirmEmail mine={false} email={email} wait={pauseAfter(Number(one(query.sent)) * 1000 || 0)} />

  const wanted = safeReturnTo(one(query.callbackUrl))
  const next = wanted === '/' ? '/home' : wanted
  if (player.verifyDaysLeft === null) redirect(next)
  const code = await prisma.user.findUnique({ where: { id: player.id }, select: { emailVerifyExpires: true } })
  return <ConfirmEmail mine fresh={one(query.nowe) === '1' ? player.username : undefined} next={next} email={email} wait={codeOnItsWay(code?.emailVerifyExpires ?? null)} />
}
