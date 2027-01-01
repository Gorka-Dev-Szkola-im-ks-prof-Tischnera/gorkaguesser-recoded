import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { loadShell } from '@/lib/shell'
import { sitePageMetadata } from '@/components/site/metadata'
import { codeOnItsWay } from '@/features/states/codePause'
import { ConfirmEmail } from '@/features/states/ConfirmEmail'

/* A screen about one account: never a search result, but a full card in case
   the link gets pasted somewhere. */
export const metadata = sitePageMetadata({
  title: 'Potwierdź e-mail',
  description: 'Potwierdź adres e-mail, żeby dalej grać w GórkaGuessera.',
  path: '/verify-required',
  noindex: true,
})

/** Where proxy.ts sends an account whose address nobody has confirmed for three days. */
export default async function VerifyRequiredPage() {
  // The address out of the database. The one in the session is as old as the sign-in, and it may have been changed since.
  const { player } = await loadShell()
  if (!player) redirect('/login')
  // Confirmed already, or an account that has no address to confirm.
  if (!player.email || player.verifyDaysLeft === null) redirect('/home')
  const code = await prisma.user.findUnique({ where: { id: player.id }, select: { emailVerifyExpires: true } })
  return <ConfirmEmail mine locked={player.verifyDaysLeft === 0} email={player.email} wait={codeOnItsWay(code?.emailVerifyExpires ?? null)} />
}
