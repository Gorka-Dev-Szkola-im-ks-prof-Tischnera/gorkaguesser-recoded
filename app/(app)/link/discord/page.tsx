import Link from 'next/link'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { hashToken } from '@/lib/botAuth'
import { GGButton, GGHeading, GGMeta, GGSurface } from '@/components/gg'
import LinkConsent from './LinkConsent'

export const dynamic = 'force-dynamic'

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
      <Shell title="Zaloguj się">
        <p className="m-0 text-[15px] text-[var(--gg-ink)]">
          Aby połączyć konto Discord, musisz być zalogowany.
        </p>
        <GGButton as={Link} href={`/login?callbackUrl=${encodeURIComponent(`/link/discord?token=${token}`)}`} className="mt-5">
          Zaloguj się
        </GGButton>
      </Shell>
    )
  }

  const userId = parseInt(session.user.id)

  if (!token.trim()) {
    return (
      <Shell title="Brak kodu">
        <p className="m-0 text-[15px] text-[var(--gg-ink)]">
          Ten link jest niekompletny. Wpisz <code className="font-mono font-bold">/link</code> na
          Discordzie, żeby dostać nowy.
        </p>
      </Shell>
    )
  }

  const request = await prisma.discordLinkRequest.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      discordId: true,
      discordTag: true,
      consumedAt: true,
      expiresAt: true,
      userId: true,
    },
  })

  const expired = !request || hasExpired(request.expiresAt)

  if (request?.consumedAt) {
    const mine = request.userId === userId
    return (
      <Shell title={mine ? 'Już połączone' : 'Kod zużyty'}>
        <p className="m-0 text-[15px] text-[var(--gg-ink)]">
          {mine
            ? 'To konto Discord jest już połączone z Twoim kontem GorkaGuesser.'
            : 'Ten kod został już wykorzystany. Wpisz /link na Discordzie, żeby dostać nowy.'}
        </p>
        <GGButton as={Link} href="/home" className="mt-5">
          Wróć do gry
        </GGButton>
      </Shell>
    )
  }

  if (expired) {
    return (
      <Shell title="Kod wygasł">
        <p className="m-0 text-[15px] text-[var(--gg-ink)]">
          Kod jest ważny 15 minut. Wpisz <code className="font-mono font-bold">/link</code> na
          Discordzie, żeby dostać nowy.
        </p>
        <GGButton as={Link} href="/home" className="mt-5">
          Wróć do gry
        </GGButton>
      </Shell>
    )
  }

  const [owner, me] = await Promise.all([
    prisma.user.findUnique({
      where: { discordId: request.discordId },
      select: { id: true, username: true },
    }),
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
      <Shell title="Konto zajęte">
        <p className="m-0 text-[15px] text-[var(--gg-ink)]">
          To konto Discord jest już połączone z kontem{' '}
          <strong className="font-display uppercase">{owner.username}</strong>. Wpisz{' '}
          <code className="font-mono font-bold">/unlink</code> na Discordzie, a potem spróbuj
          ponownie.
        </p>
        <GGButton as={Link} href="/home" className="mt-5">
          Wróć do gry
        </GGButton>
      </Shell>
    )
  }

  return (
    <LinkConsent
      token={token}
      discordTag={request.discordTag || request.discordId}
      username={me?.username ?? session.user.name ?? ''}
      // A different Discord account already on this profile means the confirm
      // is a replacement, not a first link — say so before it happens.
      replacing={me?.discordId && me.discordId !== request.discordId ? me.discordTag || me.discordId : null}
    />
  )
}

/** Shared frame for the terminal states above, so they all look like one page. */
function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[560px] px-4 py-10">
      <GGSurface tilt="l" className="p-6 sm:p-8">
        <GGMeta className="mb-2">Discord</GGMeta>
        <GGHeading level={2} className="mb-4">
          {title}
        </GGHeading>
        {children}
      </GGSurface>
    </div>
  )
}
