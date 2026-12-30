'use client'

import { useEffect, useMemo, useState } from 'react'
import { Btn } from '@/components/redesign/ui'
import { backpack } from './backpack'
import { wearable } from './goods'
import { LootShow, type Pay } from './LootShow'
import { openScene } from './lootStore'
import { itemPrize, parcelPrize } from './prizes'
import type { GiftRequest, LootItem } from './types'

/** The thing has been in the backpack since it was sent: there is nothing left to pay out. */
const pay: Pay = async () => ({ ok: true, coins: 0, gems: 0 })

/** A present from a friend, wrapped in ribbon instead of a padlock. */
export function GiftScene({ ask: { from, item, onDone }, onClose }: { ask: GiftRequest; onClose: () => void }) {
  const [thing, setThing] = useState<LootItem | null | undefined>(typeof item === 'string' ? undefined : item)
  const wanted = typeof item === 'string' ? item : null
  useEffect(() => {
    if (wanted === null) return
    let gone = false
    void backpack().then((rows) => !gone && setThing(rows.find((r) => r.item.name === wanted)?.item ?? null))
    return () => {
      gone = true
    }
  }, [wanted])
  const prizes = useMemo(() => [thing ? itemPrize(thing) : parcelPrize(wanted ?? 'Prezent')], [thing, wanted])
  if (thing === undefined) return null

  const leave = () => {
    onClose()
    onDone?.()
  }
  const next = thing && wearable(thing) ? (
    <Btn tone="l" className="cerb" data-focus onClick={() => {
      onClose()
      openScene({ kind: 'wear', ask: { item: thing, onDone } })
    }}>Załóż teraz</Btn>
  ) : undefined
  return (
    <LootShow
      kind="gift"
      hits={0}
      prizes={prizes}
      text={{
        head: ['PREZENT!'],
        sub: `Od ${from.name}`,
        tag: `Prezent od ${from.name}`,
        word: 'DLA CIEBIE',
        note: 'Podziękuj na czacie albo odwdzięcz się w sklepie.',
        kept: 'Leży w ekwipunku.',
        end: ['ODEBRANE!'],
        endSub: 'Znajdziesz to w ekwipunku',
      }}
      pay={pay}
      next={next}
      onClose={leave}
    />
  )
}
