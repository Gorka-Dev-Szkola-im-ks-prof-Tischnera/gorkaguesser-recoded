'use client'

import { Dock, type DockTab } from '../Dock'
import { GuestIsland, Island } from '../Island'
import { useLayout } from '../useLayout'
import { openWhy, useGuestNick } from './guest'
import { useIslandUser } from './player'

/** The bar on top with the live player (or the guest) in it, for screens that are not an AppPage: Graj, a lobby, the end of a game. */
export function AppIsland() {
  const { phone } = useLayout()
  const user = useIslandUser()
  const { shown } = useGuestNick()
  return user ? <Island user={user} phone={phone} /> : <GuestIsland nick={shown} phone={phone} onLogin={() => openWhy('me')} />
}

/** The dock (phone) or the rail (computer) with a guest's locked tabs wired up. */
export function AppDock({ active }: { active?: DockTab }) {
  const { phone } = useLayout()
  const user = useIslandUser()
  return <Dock active={active} phone={phone} guest={!user} onLocked={(tab) => openWhy(tab === 'pass' ? 'pass' : 'friends')} />
}
