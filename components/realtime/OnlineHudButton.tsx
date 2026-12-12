'use client'

import { openShellSheet } from '@/components/shell/shellStore'
import { useRealtimeStore } from './realtimeStore'

/**
 * Past this the number would push the bell, so it reads "999+". The label
 * says the same, since it has to start with the visible text.
 */
const SHOWN_MAX = 999

/**
 * "● 3 online": the HUD's way into the online list, next to the bell. It
 * replaced the floating "Online" tab, which sat over page content at the
 * bottom left at every width.
 *
 * Signed-in only (the realtime store is enabled by RealtimeProvider, which the
 * (app) layout mounts for signed-in players only), and only while the socket
 * is connected and the server has sent a number: a count from before a
 * dropped connection would be stale. The number is the server's per-viewer
 * count, so it already leaves out hidden players (showOnline off) and anyone
 * blocked either way, and it updates live with every `presence:count`.
 *
 * Tapping it opens the "Online" sheet (OnlineSheet.tsx, rendered by
 * RealtimeProvider). Below 640 px only the dot and the number show
 * (`.gg-hud-online-word` in components/shell/shell.css), so the phone row
 * still fits at 360 px; the aria-label starts with the visible text.
 */
export default function OnlineHudButton() {
  const enabled = useRealtimeStore((s) => s.enabled)
  const connected = useRealtimeStore((s) => s.connected)
  const count = useRealtimeStore((s) => s.count)

  if (!enabled || !connected || count === null) return null

  const shown = count > SHOWN_MAX ? `${SHOWN_MAX}+` : String(count)

  return (
    <button
      type="button"
      onClick={() => openShellSheet('online')}
      aria-haspopup="dialog"
      aria-label={`${shown} online, pokaż kto gra`}
      title="Kto gra teraz"
      className="gg-hud-online"
    >
      <span className="gg-hud-online-face">
        <span aria-hidden className="gg-hud-online-dot" />
        <span className="gg-hud-online-num">{shown}</span>
        <span className="gg-hud-online-word">online</span>
      </span>
    </button>
  )
}
