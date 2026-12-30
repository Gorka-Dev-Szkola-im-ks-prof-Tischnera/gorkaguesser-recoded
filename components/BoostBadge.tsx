'use client'

import { usePathname } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Over } from '@/components/redesign/app/Over'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { secondsTo, useSecond } from '@/features/loot/useSecond'
import { clock, times } from '@/features/loot/words'

const watchPage = (tell: () => void) => {
  const watch = new MutationObserver(tell)
  watch.observe(document.body, { childList: true, subtree: true })
  return () => watch.disconnect()
}

/**
 * The island on top: a loot screen has its own over the page's. Null when there is none. Undefined while it is still the server's HTML
 * (the zoom is a variable in it, see useLayout): React would find something in there that it has not put there, and draw the page again.
 */
const topIsland = () => {
  const last = [...document.getElementsByClassName('isl')].at(-1)
  return last?.closest('[style*="var(--gg-zoom"]') ? undefined : (last ?? null)
}

const PLAYING = /^\/(game|versus)(\/|$)/

/**
 * The small carton with the time left, for as long as a boost runs: at the island of whatever screen is on top, and in a game, which has no
 * island, under the score. AppOver draws it once for every page. A screen reader finds it with the hour it ends, so nothing is said every second.
 */
export default function BoostBadge() {
  const { xpBoost, coinsBoost } = useAppState()
  return xpBoost.active || coinsBoost.active ? <Cartons /> : null
}

function Cartons() {
  const { xpBoost, coinsBoost } = useAppState()
  const now = useSecond()
  const island = useSyncExternalStore(watchPage, topIsland, () => null)
  const playing = PLAYING.test(usePathname())
  const live = [
    { id: 'xp', boost: xpBoost, art: 'a-pxp', what: 'XP' },
    { id: 'coins', boost: coinsBoost, art: 'a-pco', what: 'monet' },
  ].filter(({ boost }) => boost.active && secondsTo(boost.endsAt, now) > 0)
  if (!live.length || !now || island === undefined) return null

  const cartons = (
    <div className={`wp3-boosts ${island ? '' : 'game'}`}>
      {live.map(({ id, boost, art, what }) => (
        <span key={id} className="bchip show" role="img" aria-label={`Działa boost ${times(boost.multiplier)} ${what}, do ${new Date(boost.endsAt ?? 0).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`}>
          <i />
          <span className={`ic ${art}`} />
          <b>{times(boost.multiplier)}{id === 'xp' && <span> XP</span>}</b>
          <span className="bt">{clock(secondsTo(boost.endsAt, now))}</span>
        </span>
      ))}
    </div>
  )
  if (island) return createPortal(cartons, island)
  return playing ? <Over layer="dock">{cartons}</Over> : null
}
