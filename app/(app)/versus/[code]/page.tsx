import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sitePageMetadata } from '@/components/site/metadata'
import { GuestPlay } from '@/features/play/GuestPlay'
import { CODE_LENGTH } from '@/features/play/room'
import { roomByCode } from '@/features/play/roomByCode'
import { auth } from '@/lib/auth'

type Props = { params: Promise<{ code: string }> }

const codeOf = async (params: Props['params']) => (await params).code.toUpperCase().slice(0, CODE_LENGTH)

/**
 * `ownImage`: the opengraph-image.tsx beside this file is a Next convention, and Next puts its address into og:image only while the metadata
 * leaves `images` unset. `noindex`: a room lives for an evening, so an invitation is never a search result, it only has to unfurl in a chat.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = await codeOf(params)
  const room = await roomByCode(code)
  return sitePageMetadata({
    title: room ? 'Zaproszono Cię do gry' : 'Pokój nie istnieje',
    description: room ? `Pokój ${code}: dołącz i zagraj w GórkaGuesser ze znajomymi.` : 'Ten pokój został zamknięty albo link jest nieprawidłowy.',
    path: `/versus/${encodeURIComponent(code)}`,
    noindex: true,
    ownImage: true,
  })
}

/** An invitation to a room. A player goes to its lobby; a guest gets the play screen with the room already in it, and signs in from there. */
export default async function InvitationPage({ params }: Props) {
  const code = await codeOf(params)
  if ((await auth())?.user) redirect(`/versus?join=${encodeURIComponent(code)}`)
  const room = await roomByCode(code)
  return <GuestPlay key={code} heading={room ? `Zaproszenie do pokoju ${code}` : 'Nie ma takiego pokoju'} code={code} room={room} atRoom />
}
