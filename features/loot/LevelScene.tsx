'use client'

import { useMemo, useState } from 'react'
import { money } from '@/components/redesign/Island'
import { Btn } from '@/components/redesign/ui'
import { openChest, useChestStore } from '@/features/chests/chestStore'
import type { UnlockedReward } from '@/lib/apiTypes'
import { SEASON_TRACK_LENGTH, passXpForLevel } from '@/lib/seasonPass'
import { ask } from './ask'
import { backpack } from './backpack'
import { CHEST, chestIn, wearable } from './goods'
import { LootShow, type Pay, type ShowText } from './LootShow'
import { openScene } from './lootStore'
import { levelPrize } from './prizes'
import type { LootItem } from './types'
import { many } from './words'

const WORDS = { 404: 'Tej nagrody już nie ma na karnecie.', 400: 'Tej nagrody nie da się odebrać.' }

/** A new level of the pass: no chest, the prizes come out of the light. Each of them is claimed by itself, so one that fails takes no other with it. */
export function LevelScene({ unlocked, level, onClose }: { unlocked: UnlockedReward[]; level: number; onClose: () => void }) {
  const prizes = useMemo(() => unlocked.map(levelPrize), [unlocked])
  const [missed, setMissed] = useState(0)
  const [toWear, setToWear] = useState<LootItem | null>(null)
  const [chest, setChest] = useState<{ inventoryId: number; open: string } | null>(null)
  const opening = useChestStore((s) => s.busy)

  const pay: Pay = async () => {
    const got = { coins: 0, gems: 0 }
    const left: Record<number, string> = {}
    const things: NonNullable<UnlockedReward['item']>[] = []
    for (const [k, reward] of unlocked.entries()) {
      const answer = await ask('/api/level-rewards', { rewardId: reward.id }, WORDS)
      if (answer.ok) {
        if (reward.rewardType === 'coins') got.coins += reward.rewardValue
        else if (reward.rewardType === 'gems') got.gems += reward.rewardValue
        else if (reward.item) things.push(reward.item)
      } else if (answer.status !== 409) left[k] = answer.error // 409: taken before, in another tab
    }
    setMissed(Object.keys(left).length)
    void lookAt(things)
    return { ok: true, ...got, missed: left }
  }

  /** What can be done right away with the things that have come in. */
  const lookAt = async (things: NonNullable<UnlockedReward['item']>[]) => {
    const worn = things.find(wearable)
    const box = things.map((x) => chestIn(x)).find(Boolean)
    if (worn) setToWear((await backpack()).find((r) => r.item.name === worn.name && r.item.category === worn.category)?.item ?? null)
    else if (box) {
      const chests = await ask<{ owned: { inventoryId: number; tierKey: string }[] }>('/api/chests')
      const mine = chests.ok && chests.data.owned.find((x) => x.tierKey === box)
      if (mine) setChest({ inventoryId: mine.inventoryId, open: CHEST[box].open })
    }
  }

  const from = Math.min(level, ...unlocked.map((r) => r.level))
  const text: ShowText = {
    head: ['POZIOM', `${level}!`],
    sub: 'Awans w karnecie',
    tag: from < level ? `Nagrody za poziomy ${from} do ${level}` : `Nagrody za poziom ${level}`,
    word: 'AWANS!',
    note: level < SEASON_TRACK_LENGTH ? `Kolejny poziom za ${money(passXpForLevel(level))} XP.` : 'To był ostatni poziom karnetu.',
    kept: 'Czeka na Ciebie na karnecie.',
    end: [`POZIOM ${level}`],
    endSub: missed ? `${missed} ${many(missed, 'nagroda czeka', 'nagrody czekają', 'nagród czeka')} na karnecie` : 'Gra dalej',
  }
  const next = toWear ? (
    <Btn tone="l" className="cerb" data-focus onClick={() => {
      onClose()
      openScene({ kind: 'wear', ask: { item: toWear } })
    }}>Załóż teraz</Btn>
  ) : chest ? (
    <Btn tone="y" className="cerb" data-focus aria-busy={opening} onClick={async () => {
      await openChest('shop', chest.inventoryId)
      if (useChestStore.getState().pending) onClose()
    }}>{chest.open}</Btn>
  ) : undefined

  return <LootShow kind="none" hits={0} prizes={prizes} text={text} pay={pay} next={next} onClose={onClose} />
}
