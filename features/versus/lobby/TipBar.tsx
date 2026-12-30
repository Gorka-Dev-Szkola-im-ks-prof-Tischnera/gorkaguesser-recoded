import { useState } from 'react'
import { HOST_TIP, MODE_TIPS, PLAYER_TIP, POWER_UP_TIPS, ROUND_TIPS } from '@/lib/tips'
import type { Gamemode } from '@/lib/versusTypes'

/** Something to read while people gather: one tip about the mode, one about this room, then the rest. */
export function TipBar({ gamemode, isHost, powerUps }: { gamemode: Gamemode; isHost: boolean; powerUps: boolean }) {
  const [at, setAt] = useState(0)
  const tips = [MODE_TIPS[gamemode], isHost ? HOST_TIP : PLAYER_TIP, ...(powerUps ? POWER_UP_TIPS : []), ...ROUND_TIPS]
  const k = at % tips.length
  return (
    <div className="rww wp7-tip"><button type="button" className="tipbar" onClick={() => setAt(k + 1)} aria-label={`Wskazówka: ${tips[k]} Kliknij po następną.`}>
      <span aria-hidden className="tipq">?</span>
      <span className="gg-grow"><small>Wskazówka {k + 1} z {tips.length}</small><span className="tipt">{tips[k]}</span></span>
      <em aria-hidden>›</em>
    </button></div>
  )
}
