import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sitePageMetadata } from '@/components/site/metadata'
import { MyProfile } from '@/features/profile/MyProfile'
import type { MeTab } from '@/features/profile/MeTabs'
import type { OwnCover } from '@/features/profile/ProfileFrame'
import { prisma } from '@/lib/prisma'
import { loadShell } from '@/lib/shell'

type Query = Promise<Record<string, string | string[] | undefined>>

const TITLES: Record<MeTab, string> = { profil: 'Twój profil', powiadomienia: 'Powiadomienia', ustawienia: 'Ustawienia' }
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/** `?tab=powiadomienia`, `?tab=ustawienia`. The way back from the school login (`?gorkaapi=<what happened>`) ends in the settings, where the account is. */
function tabOf(query: Awaited<Query>): MeTab {
  const tab = one(query.tab)
  if (tab === 'powiadomienia' || tab === 'ustawienia') return tab
  return query.gorkaapi ? 'ustawienia' : 'profil'
}

export async function generateMetadata({ searchParams }: { searchParams: Query }): Promise<Metadata> {
  return sitePageMetadata({ title: TITLES[tabOf(await searchParams)], description: 'Twój profil, powiadomienia i ustawienia w GórkaGuesser.', path: '/profile', noindex: true })
}

/** The player's own picture on the cover, read here so the 3D one does not flash up in its place. */
async function readCover(id: number): Promise<OwnCover | null> {
  const row = await prisma.user.findUnique({ where: { id }, select: { bannerUrl: true, bannerBlurBg: true, bannerY: true } }).catch(() => null)
  return row?.bannerUrl ? { url: row.bannerUrl, whole: row.bannerBlurBg, y: row.bannerY } : null
}

export default async function ProfilePage({ searchParams }: { searchParams: Query }) {
  const [{ player }, query] = await Promise.all([loadShell(), searchParams])
  const tab = tabOf(query)
  if (!player) redirect(`/login?callbackUrl=${encodeURIComponent(tab === 'profil' ? '/profile' : `/profile?tab=${tab}`)}`)
  return <MyProfile tab={tab} cover={await readCover(player.id)} schoolLogin={one(query.gorkaapi) ?? null} />
}
