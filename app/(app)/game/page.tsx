import type { Metadata } from 'next'
import { SoloGame } from '@/features/game/SoloGame'

export const metadata: Metadata = { title: 'Solo' }

/** /game: the solo game of a signed-in player (guests play /guest-game). `?ustawienia=1` opens the settings before it starts. */
export default async function GamePage({ searchParams }: { searchParams: Promise<{ ustawienia?: string }> }) {
  return <SoloGame setup={(await searchParams).ustawienia === '1'} />
}
