'use client'

import type { CSSProperties } from 'react'
import { ItemArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import type { Prize } from './prizes'

/** A prize in a slot or a row: its sprite, or the thing itself as the shop draws it. */
export function PrizeIcon({ prize, size }: { prize: Prize; size: number }) {
  const me = usePlayer()
  if (prize.sprite || !prize.item) return <span aria-hidden className={`ic ${prize.sprite ?? 'a-gift'}`} />
  return <span className={`wp3-thing r-${prize.item.rarity ?? 'common'}`}><ItemArt item={prize.item} size={size} wide={false} me={me} /></span>
}

/**
 * A prize as big as the models: for things that have none, and for all of them when there is no live scene.
 * With `away` it is on its way to its slot in the tray, that far from where it hung.
 */
export function PrizePicture({ prize, y, size, away }: { prize: Prize; /** the middle, as a part of the height */ y: number; size: number; away?: { x: number; y: number } }) {
  return (
    <span aria-hidden className={`wp3-prize ${away ? 'away' : ''}`} style={{ top: `${y * 100}%`, width: size, height: size, '--tx': away && `${away.x}px`, '--ty': away && `${away.y}px` } as CSSProperties}>
      <i style={{ background: prize.reward.rgb ?? '#ff3d9a' }} />
      <PrizeIcon prize={prize} size={size} />
    </span>
  )
}
