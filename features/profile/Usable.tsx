'use client'

import { useEffect, useRef } from 'react'
import { ThingArt } from '@/components/ItemArt'
import { say } from '@/components/redesign/app/say'
import { openChest, openDrink, useChestStore } from '@/features/loot'
import type { OwnItem } from '@/lib/profileSocialTypes'
import { call } from './api'

const isChest = ({ item }: OwnItem) => item.chestTierKey !== null
const isBoost = ({ item }: OwnItem) => item.boostKind !== null || item.category === 'boost'

/** Juice and chests from the backpack, ready to be drunk and opened. Nothing when there is none. */
export function Usable({ inventory, onDone }: { inventory: OwnItem[]; onDone: () => void }) {
  const busy = useChestStore((s) => s.busy)
  const phase = useChestStore((s) => s.phase)
  const before = useRef(phase)
  useEffect(() => {
    // a chest has just been closed: what was in it is in the backpack now
    if (before.current !== 'idle' && phase === 'idle') onDone()
    before.current = phase
  }, [phase, onDone])
  const rows = inventory.filter((row) => row.quantity > 0 && (isBoost(row) || isChest(row))).sort((a, b) => Number(isChest(a)) - Number(isChest(b)))
  if (rows.length === 0) return null

  /** The backpack says which kind of chest it is, /api/chests which one of them to open. */
  const open = async (row: OwnItem) => {
    const answer = await call<{ owned: { inventoryId: number; itemId: number }[] }>('GET', '/api/chests')
    if (!answer.ok) return say(answer.error, { bad: true })
    const mine = answer.data.owned.find((chest) => chest.itemId === row.itemId)
    if (!mine) {
      say('Tej skrzynki już nie masz.', { bad: true })
      return onDone()
    }
    await openChest('shop', mine.inventoryId)
  }

  return (
    <div className="usb" role="group" aria-label="Do użycia">
      <small className="usk">Do użycia</small>
      {rows.map((row) => {
        const verb = isChest(row) ? 'Otwórz' : 'Wypij'
        return (
          <button
            key={row.itemId}
            type="button"
            className="usi"
            aria-label={`${verb}: ${row.item.name}, masz ${row.quantity}`}
            disabled={busy}
            onClick={() => (isChest(row) ? void open(row) : openDrink({ item: row.item, quantity: row.quantity, onDone }))}
          >
            <ThingArt item={row.item} />
            <i aria-hidden>{row.quantity} szt.</i>
            <b>{row.item.name}</b>
            <em aria-hidden>{verb}</em>
          </button>
        )
      })}
    </div>
  )
}
