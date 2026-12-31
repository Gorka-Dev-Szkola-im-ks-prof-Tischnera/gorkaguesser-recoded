'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useEffect, useOptimistic, useRef } from 'react'
import { SettingsTab } from '@/components/settings/SettingsTab'
import { NotificationsTab } from '@/features/notifications/NotificationsTab'
import { tabHref, type MeTab } from './MeTabs'
import type { OwnCover } from './ProfileFrame'
import { ProfileTab } from './ProfileTab'
import { useMyProfile } from './useMyProfile'

/**
 * /profile: your profile, your notifications, your settings. One page, so what was read once stays when the tab changes; the address
 * changes with it. The tab is drawn before the server has answered for it.
 */
export function MyProfile({ tab, cover, schoolLogin }: { tab: MeTab; cover: OwnCover | null; /** the code the school login came back with */ schoolLogin: string | null }) {
  const router = useRouter()
  const my = useMyProfile()
  const [shown, show] = useOptimistic(tab)
  const moved = useRef(false)
  const go = (id: MeTab) => {
    moved.current = true
    startTransition(() => {
      show(id)
      router.push(tabHref(id), { scroll: false })
    })
  }

  // Every tab draws the row of tabs anew. The keyboard stays on the one that was pressed.
  useEffect(() => {
    if (moved.current) document.querySelector<HTMLElement>('.wp6-tabs [aria-current]')?.focus({ preventScroll: true })
  }, [shown])

  if (shown === 'powiadomienia') return <NotificationsTab tab={shown} onTab={go} />
  if (shown === 'ustawienia') return <SettingsTab my={my} tab={shown} onTab={go} schoolLogin={schoolLogin} />
  return <ProfileTab my={my} cover={cover} tab={shown} onTab={go} />
}
