import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { sitePageMetadata } from '@/components/site/metadata'
import { GuestPlay } from '@/features/play/GuestPlay'
import { invitedTo, type InviteQuery } from '@/features/play/invite'
import { loadPlay } from '@/features/play/loadPlay'
import { MODE_COOKIE, readMode } from '@/features/play/modes'
import { PlayScreen } from '@/features/play/PlayScreen'
import { roomByCode } from '@/features/play/roomByCode'
import { loadShell } from '@/lib/shell'

export const metadata = sitePageMetadata({
  title: 'Graj',
  description: 'Wybierz tryb i graj: solo, versus na żywo, puzzle dnia, szybki mecz albo spacer po mapie szkoły.',
  path: '/home',
})

/** The play screen. Public: proxy.ts lets a guest in, and they get the same screen with what works without an account. `?kod=` is an invitation to a room, `?konto=szkolne` the way back from GorkaAPI. */
export default async function HomePage({ searchParams }: { searchParams: Promise<InviteQuery & { konto?: string | string[] }> }) {
  const [{ player }, jar, query] = await Promise.all([loadShell(), cookies(), searchParams])
  const picked = jar.get(MODE_COOKIE)?.value
  const code = invitedTo(query)
  if (player && code) redirect(`/versus?join=${code}`)
  const data = player && await loadPlay(player.id, player.clan?.slug ?? null)
  if (data) return <PlayScreen data={data} start={readMode(picked, false)} hint={!picked} linked={query.konto === 'szkolne'} />
  return <GuestPlay key={code} heading="Graj jako gość" start={readMode(picked, true)} code={code} room={code ? await roomByCode(code) : undefined} />
}
