'use client'

import { useEffect, type ReactNode } from 'react'
import SessionProvider from '@/components/SessionProvider'
import AppStateProvider from '@/features/app-state/AppStateProvider'
import { clearStoredReferral } from '@/features/auth/referralCode'
import type { ShellData } from '@/lib/shellTypes'
import { AppOver } from './AppOver'
import { GuestSheet } from './guest'
import { PlayerProvider } from './player'

/**
 * Around every page of a route group: who is playing, their live numbers, and the sheet that tells a guest why something needs an account.
 * The page itself draws the wall, the island and the dock (AppPage, or Screen with AppIsland and AppDock), so this has no look of its own.
 * `data` comes from loadShell() in the group's layout. `bare` leaves out what can turn up over a page (AppOver): for signing in and for
 * pages somebody banned can see.
 */
export function AppShell({ data, bare, children }: { data: ShellData; bare?: boolean; children: ReactNode }) {
  const signedIn = !!data.player
  // An invite kept in this browser (features/auth/referralCode.ts) has done its job once somebody is signed in: credited to the account the
  // sign-up created, or irrelevant to one that already existed. The full-page sign-in (every phone, and a blocked popup) comes back through
  // a server redirect with no client code in between, so the first signed-in page clears it instead.
  useEffect(() => {
    if (signedIn) clearStoredReferral()
  }, [signedIn])
  return (
    <SessionProvider>
      <AppStateProvider {...data.seed}>
        <PlayerProvider player={data.player} season={data.season}>
          {children}
          {!bare && <AppOver />}
          {!signedIn && <GuestSheet />}
        </PlayerProvider>
      </AppStateProvider>
    </SessionProvider>
  )
}
