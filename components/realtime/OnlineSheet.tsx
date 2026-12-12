'use client'

import ShellSheet from '@/components/shell/ShellSheet'
import { closeShellSheet, useOpenShellSheet } from '@/components/shell/shellStore'
import { OnlineList } from './OnlineList'

/**
 * The "Online" sheet: friends first with what they are doing, then everyone
 * else, with "Wyzwij" and, from a lobby, "Zaproś".
 *
 * Opened by the "● N" control next to the bell in the HUD
 * (OnlineHudButton.tsx) through the shell's sheet store, as
 * `openShellSheet('online')`. It is rendered here, by RealtimeProvider, straight
 * under the (app) layout and not inside the HUD: the HUD is a sticky z-50
 * stacking context, so a fixed sheet drawn from inside it would sit under the
 * dock. A navigation closes it (ShellOverlays), and so does a tap on a player
 * in the list.
 */
export default function OnlineSheet() {
  const open = useOpenShellSheet() === 'online'

  return (
    <ShellSheet open={open} onClose={closeShellSheet} title="Online" accent="var(--gg-lime)">
      <OnlineList active={open} onNavigate={closeShellSheet} className="pb-[calc(1rem+env(safe-area-inset-bottom))]" />
    </ShellSheet>
  )
}
