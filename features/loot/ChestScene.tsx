'use client'

import { useMemo, useState } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { useChestStore, type PendingChest } from '@/features/chests/chestStore'
import { ask } from './ask'
import { backpack } from './backpack'
import { CHEST, tierOf, wearable } from './goods'
import { LootShow, type Pay, type ShowText } from './LootShow'
import { openScene } from './lootStore'
import { dropPrizes } from './prizes'
import type { LootItem } from './types'
import { many } from './words'

/** What the server says after it has paid. */
interface After {
  /** chests in the backpack, by the kind */
  chests: { inventoryId: number; tierKey: string; quantity: number }[]
  /** the account level this chest has lifted the player to */
  risen: number | null
}

/** What it is called, what is said about it before and after. */
function textOf(chest: PendingChest, after: After | null): ShowText {
  const tier = tierOf(chest.tierKey)
  const c = CHEST[tier]
  const n = chest.drops.length
  const things = chest.drops.some((d) => d.kind === 'item')
  const xp = chest.drops.some((d) => d.kind === 'xp')
  const same = after?.chests.filter((x) => x.tierKey === chest.tierKey).reduce((sum, x) => sum + x.quantity, 0)
  const day = chest.streak ?? 0
  const inside = `${n} ${many(n, 'rzecz', 'rzeczy', 'rzeczy')} w środku`
  const text: ShowText = {
    head: c.words,
    // 042 is on the plate of the silver one
    sub: !chest.source ? 'Najpierw ta, która czekała' : tier === 'gold' ? 'Najlepszy łup w szkole' : tier === 'silver' ? `Szafka 042 · ${inside}` : inside,
    tag: c.name,
    word: tier === 'gold' ? 'O KURCZĘ!' : 'TWÓJ ŁUP',
    note: things ? 'Monety i gemy lecą do portfela, reszta do ekwipunku.' : xp ? 'Monety i gemy lecą do portfela, XP do poziomu i karnetu.' : 'Wszystko leci do portfela.',
    kept: 'Skrzynka poczeka, łup nie przepadnie.',
    end: ['ODEBRANE!'],
    endSub: 'Wszystko jest na koncie',
  }
  if (chest.source === 'daily') {
    text.head = ['SKRZYNKA', 'DNIA']
    text.tag = 'Skrzynka dnia'
    text.sub = day > 1 ? `Seria ${day} dni · łup +${chest.bonusPct ?? 0}%` : 'Pierwszy dzień serii'
    text.endSub = `Następna skrzynka jutro · seria ${day + 1} dni`
  } else if (chest.source === 'puzzle') {
    text.head = ['SKRZYNKA', 'ZA PUZZLE']
    text.tag = 'Skrzynka za puzzle'
    text.endSub = 'Następna jutro, za nowe puzzle'
  } else if (same !== undefined) {
    text.endSub = same ? `${many(same, 'Została', 'Zostały', 'Zostało')} Ci ${same} ${many(same, c.one, c.few, c.lots)}` : `To była Twoja ostatnia ${c.one}`
  }
  if (after?.risen) text.endSub = `Awans! Masz już poziom ${after.risen}`
  return text
}

/** One chest, from the padlock to the purse. `useChestStore` says which. */
export function ChestScene({ chest }: { chest: PendingChest }) {
  const { level, experience } = useAppState()
  const [before] = useState({ level, experience })
  const { collect, openChest, dismiss, busy } = useChestStore()
  const [after, setAfter] = useState<After | null>(null)
  /** the things among the loot, with their looks: a drop knows only the number */
  const [things, setThings] = useState<Record<number, LootItem>>({})
  const prizes = useMemo(() => dropPrizes(chest, before, things), [chest, before, things])

  const pay: Pay = async () => {
    const paid = await collect()
    if (!paid.ok) return paid
    const { coins, gems, leveledUp, newLevel } = paid.got
    void ask<{ owned: After['chests'] }>('/api/chests').then((x) => setAfter({ chests: x.ok ? x.data.owned : [], risen: leveledUp ? newLevel : null }))
    if (chest.drops.some((d) => d.itemId !== null)) void backpack().then((rows) => setThings(Object.fromEntries(rows.map((r) => [r.item.id, r.item]))))
    return { ok: true, coins, gems }
  }

  const toWear = chest.drops.map((d) => (d.itemId === null ? undefined : things[d.itemId])).find((x) => x && wearable(x))
  const another = after?.chests.find((x) => x.tierKey === chest.tierKey) ?? after?.chests[0]
  const next = toWear ? (
    <Btn tone="l" className="cerb" data-focus onClick={() => {
      dismiss()
      openScene({ kind: 'wear', ask: { item: toWear } })
    }}>Załóż teraz</Btn>
  ) : another ? (
    <Btn tone="y" className="cerb" data-focus aria-busy={busy} onClick={() => void openChest('shop', another.inventoryId)}>{another.tierKey === chest.tierKey ? 'Otwórz następną' : CHEST[tierOf(another.tierKey)].open}</Btn>
  ) : undefined

  return <LootShow kind={CHEST[tierOf(chest.tierKey)].kind} hits={chest.hitsToOpen} prizes={prizes} text={textOf(chest, after)} pay={pay} next={next} onClose={dismiss} />
}
