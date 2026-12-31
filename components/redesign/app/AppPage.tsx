'use client'

import { useRouter } from 'next/navigation'
import type { ComponentProps } from 'react'
import { GamePage } from '../GamePage'
import { openWhy, useGuestNick } from './guest'
import { useIslandUser } from './player'
import { useKeys } from './useKeys'

type Props = Omit<ComponentProps<typeof GamePage>, 'user' | 'nick' | 'onLogin' | 'onLocked' | 'bump' | 'server'> & {
  /** where Escape goes; the play screen when left out, `false` for a page that uses Escape itself */
  back?: string | false
}

/**
 * GamePage with the app filled in: the player or the guest on the island, their live purse, the sheet for guests, and Escape back to Graj.
 * Every page with a title and a sheet of paper is one of these. It must be under <AppShell> (every route group's layout has it).
 */
export function AppPage({ back = '/home', ...page }: Props) {
  const router = useRouter()
  const user = useIslandUser()
  const { shown } = useGuestNick()
  useKeys({ Escape: () => (back === false ? false : router.push(back)) })
  return <GamePage {...page} user={user} nick={shown} onLogin={() => openWhy('me')} onLocked={(tab) => openWhy(tab === 'pass' ? 'pass' : 'friends')} />
}
