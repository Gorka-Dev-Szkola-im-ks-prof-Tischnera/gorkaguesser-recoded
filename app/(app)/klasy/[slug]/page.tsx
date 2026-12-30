import type { Metadata } from 'next'
import { cache } from 'react'
import { sitePageMetadata } from '@/components/site/metadata'
import { ClassScreen } from '@/features/clans/ClassScreen'
import { prisma } from '@/lib/prisma'

type Props = { params: Promise<{ slug: string }> }

const nameOf = cache(async (slug: string) => (await prisma.clan.findUnique({ where: { slug }, select: { name: true } }))?.name ?? null)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const name = await nameOf(slug)
  return sitePageMetadata({
    title: name ? `Klasa ${name}` : 'Klasa',
    description: 'Punkty, nagrody i gracze jednej klasy w GórkaGuesser.',
    path: `/klasy/${slug}`,
    noindex: true,
  })
}

/** /klasy/<slug>: one class. Signed in only (proxy.ts). */
export default async function ClassPage({ params }: Props) {
  const { slug } = await params
  return <ClassScreen slug={slug} name={await nameOf(slug)} />
}
