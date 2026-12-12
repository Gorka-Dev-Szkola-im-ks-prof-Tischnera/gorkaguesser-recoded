'use client'

import { useEffect } from 'react'
import { hideShellChrome } from './shellStore'

/**
 * Mount this inside a screen that needs the whole viewport (a round in
 * progress, a lobby countdown, a fullscreen map) and the shell's HUD and/or
 * dock step aside while it is mounted. Unmounting brings them back.
 *
 *   <HideShellChrome dock />          // keep the HUD, drop the dock
 *   <HideShellChrome hud dock />      // nothing but the game
 *
 * It renders nothing, so it can sit anywhere in the screen's tree, including
 * under a transformed or tilted ancestor.
 */
export default function HideShellChrome({ hud = false, dock = false }: { hud?: boolean; dock?: boolean }) {
  useEffect(() => hideShellChrome({ hud, dock }), [hud, dock])
  return null
}
