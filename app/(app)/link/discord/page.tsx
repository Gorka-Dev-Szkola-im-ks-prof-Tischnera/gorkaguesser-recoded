import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { findLinkByToken, ownerOfDiscordId } from '@/lib/bot/linkRequests'
import { BtnLink } from '@/components/redesign/ui'
import { DeadEnd, Ways } from '@/features/states/DeadEnd'
import LinkConsent from './LinkConsent'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Połącz z Discordem', robots: { index: false, follow: false } }

interface Props {
  searchParams: Promise<{ token?: string }>
}

/**
 * Kept out of the component body deliberately: reading the clock during render
 * is exactly what react-hooks/purity forbids, and hoisting it says the same
 * thing more plainly anyway.
 */
function hasExpired(at: Date): boolean {
  return at.getTime() < Date.now()
}

/**
 * The website half of the Discord link handshake.
 *
 * The bot can prove which Discord account asked; only a signed-in session here
 * can prove which GorkaGuesser account agrees. This page is the one place both
 * proofs exist at once, which is why it is deliberately NOT in the proxy's
 * public allow-list: an anonymous click has to go through /login and come back,
 * carrying its ?token= with it.
 */
export default async function LinkDiscordPage({ searchParams }: Props) {
  const session = await auth()
  const { token = '' } = await searchParams

  // The proxy redirects anonymous visitors to /login, so a missing session here
  // would mean something upstream changed. Fail visibly rather than rendering a
  // consent form nobody is signed in to give.
  if (!session?.user?.id) {
    return (
      <Stop words={['ZALOGUJ', 'SIĘ']} label="Zaloguj się" way={{ href: `/login?callbackUrl=${encodeURIComponent(`/link/discord?token=${token}`)}`, text: 'Zaloguj się' }}>
        Żeby połączyć konto z Discordem, trzeba być zalogowanym w grze.
      </Stop>
    )
  }

  const userId = parseInt(session.user.id)

  if (!token.trim()) {
    return <Stop words={['BRAK', 'KODU']} label="Brak kodu">Ten link jest niepełny. Wpisz <Command>/link</Command> na Discordzie, a dostaniesz nowy.</Stop>
  }

  const request = await findLinkByToken(token)

  if (request?.consumedAt) {
    return request.userId === userId ? (
      <Stop words={['JUŻ', 'POŁĄCZONE']} label="Już połączone" icon="ic-check">To konto z Discorda jest już połączone z Twoim kontem w grze.</Stop>
    ) : (
      <Stop words={['KOD', 'ZUŻYTY']} label="Kod zużyty">Ktoś już użył tego kodu. Wpisz <Command>/link</Command> na Discordzie, a dostaniesz nowy.</Stop>
    )
  }

  if (!request || hasExpired(request.expiresAt)) {
    return <Stop words={['KOD', 'WYGASŁ']} label="Kod wygasł">Kod działa 15 minut. Wpisz <Command>/link</Command> na Discordzie, a dostaniesz nowy.</Stop>
  }

  const [owner, me] = await Promise.all([
    ownerOfDiscordId(request.discordId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { username: true, discordId: true, discordTag: true },
    }),
  ])

  // Someone else already holds this Discord account. Refusing is the whole
  // point of the unique index: quietly moving a verified identity between
  // accounts is worse than a dead end with instructions.
  if (owner && owner.id !== userId) {
    return (
      <Stop words={['KONTO', 'ZAJĘTE']} label="Konto zajęte">
        To konto z Discorda jest już połączone z kontem <b>{owner.username}</b>. Wpisz <Command>/unlink</Command> na Discordzie, a potem spróbuj jeszcze raz.
      </Stop>
    )
  }

  return (
    <LinkConsent
      token={token}
      discordTag={request.discordTag || request.discordId}
      username={me?.username ?? session.user.name ?? ''}
      // A different Discord account already on this profile means the confirm
      // is a replacement, not a first link: say so before it happens.
      replacing={me?.discordId && me.discordId !== request.discordId ? me.discordTag || me.discordId : null}
    />
  )
}

/** The ways this can end before anybody is asked anything. */
function Stop({ words, label, icon = 'i-alert', way = { href: '/home', text: 'Wróć do gry' }, children }: { words: string[]; label: string; icon?: string; way?: { href: string; text: string }; children: ReactNode }) {
  return (
    <DeadEnd icon={icon} words={words} label={label} plain tint="friends" tape="Discord" text={children}>
      <Ways><BtnLink tone="y" href={way.href}>{way.text}</BtnLink></Ways>
    </DeadEnd>
  )
}

/** Something to type on Discord. */
const Command = ({ children }: { children: ReactNode }) => <code className="wp11-cmd">{children}</code>
