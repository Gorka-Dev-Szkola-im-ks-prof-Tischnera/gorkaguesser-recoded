'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import SettingsSheet from '@/components/settings/SettingsSheet'
import { clearStoredReferral } from '@/features/auth/referralCode'
import { useVersusSession } from '@/features/versus/versusSocket'
import MoreSheet from './MoreSheet'
import { closeShellSheet, hideShellChrome } from './shellStore'
import type { Viewer } from './navItems'

/**
 * The shell's sheets, mounted once by the (app) layout next to AppDocks, at
 * the top of the tree where no ancestor can become their containing block.
 * Open them with `openShellSheet('settings' | 'more')` or
 * `openSettingsSheet()` from components/settings.
 *
 * A navigation closes whatever is open: the links inside close it themselves,
 * this catches the browser back button and anything that routes from code.
 *
 * It also holds the one automatic chrome rule: while the player is seated in a
 * versus room and looking at /versus (lobby, round, results), the dock steps
 * aside, the same as a screen rendering `<HideShellChrome dock />`. The versus
 * screens all live on one route and switch phase in place, so the route alone
 * cannot say whether a match is on.
 */
export default function ShellOverlays({ viewer }: { viewer: Viewer }) {
  const pathname = usePathname()

  useEffect(() => {
    closeShellSheet()
  }, [pathname])

  // An invite kept in this browser (features/auth/referralCode.ts) has done
  // its job once somebody is signed in here: credited to the account the
  // sign-up created, or irrelevant to one that already existed. The popup
  // sign-in clears it on success, but the full-page one (every phone, and a
  // blocked popup) comes back through a server redirect with no client code in
  // between, so the code used to stay behind for a week and ride along on the
  // next sign-up from this browser, crediting the inviter for somebody else.
  // The first signed-in page clears it instead.
  useEffect(() => {
    if (viewer.isAuthenticated) clearStoredReferral()
  }, [viewer.isAuthenticated])

  const seatedInVersus = useVersusSession((s) => s.inRoom)
  const inMatch = seatedInVersus && (pathname === '/versus' || pathname.startsWith('/versus/'))
  useEffect(() => (inMatch ? hideShellChrome({ dock: true }) : undefined), [inMatch])

  return (
    <>
      <SettingsSheet />
      <MoreSheet viewer={viewer} />
    </>
  )
}
