'use client'

import { create } from 'zustand'
import { say } from '@/components/redesign/app/say'
import { ask } from '@/features/loot/ask'
import type { Drop } from '@/lib/chestRoll'

/**
 * The chest that is being opened. A store, so that anything can start one (the card on the play screen, the backpack, the shop, the puzzle)
 * while one place draws it (features/loot/LootLayer.tsx, mounted by AppOver).
 *
 * The server rolls the loot in `open` and pays it out in `collect`, so what happens in between is only a show over a decided result.
 * Closing the tab in the middle loses nothing: GET /api/chests hands the same chest back as `pending`, for resume().
 */

export type ChestSource = 'daily' | 'puzzle' | 'shop'

/** The answer of POST /api/chests/open, or `pending` of GET /api/chests. */
export interface PendingChest {
  openingId: number
  tierKey: string
  tierName?: string
  hitsToOpen: number
  seed: string
  drops: Drop[]
  /** the daily chest: the day of the streak, and how many percent it added */
  streak?: number | null
  bonusPct?: number
  /** known when it was opened just now, not when it waited since an earlier visit */
  source?: ChestSource
}

/** What `collect` paid out. Zeros when it had been paid already: then only the balance has to be read again. */
export interface Collected {
  coins: number
  gems: number
  xp: number
  leveledUp: boolean
  newLevel: number | null
}

interface ChestState {
  pending: PendingChest | null
  /** `idle` while no chest is on the screen: a page reads its chests again when it comes back to this */
  phase: 'idle' | 'open' | 'collected'
  /** a request is on its way */
  busy: boolean
  /** why the last one did not open. The player has already been told on the tape */
  error: string | null
  /** 'shop' needs the row of the backpack (UserInventory.id). A chest that was left half open comes back instead of a new one. */
  openChest: (source: ChestSource, inventoryId?: number) => Promise<void>
  resume: (chest: PendingChest) => void
  /** Pays the loot out. Safe to call again after a failure. */
  collect: () => Promise<{ ok: true; got: Collected } | { ok: false; error: string }>
  dismiss: () => void
}

/** The sprite and the engine, fetched while the server rolls, so the chest is there when the answer comes. */
const warmUp = () => void import('@/lib/redesign/gg3d').catch(() => {})

export const useChestStore = create<ChestState>((set, get) => ({
  pending: null,
  phase: 'idle',
  busy: false,
  error: null,

  openChest: async (source, inventoryId) => {
    const { busy, pending, phase } = get()
    // the next chest may be asked for from the end of the one before
    if (busy || (pending && phase !== 'collected')) return
    set({ busy: true, error: null })
    warmUp()
    const answer = await ask<PendingChest>('/api/chests/open', { source, inventoryId })
    if (answer.ok) return set({ pending: { ...answer.data, source }, phase: 'open', busy: false })
    if (answer.status === 409) {
      const chests = await ask<{ pending: PendingChest | null }>('/api/chests')
      if (chests.ok && chests.data.pending) return get().resume(chests.data.pending)
    }
    say(answer.error, { bad: true })
    set({ busy: false, error: answer.error })
  },

  resume: (chest) => {
    warmUp()
    set({ pending: chest, phase: 'open', busy: false, error: null })
  },

  collect: async () => {
    const chest = get().pending
    if (!chest) return { ok: false, error: 'Nie ma tu skrzynki do odebrania.' }
    const answer = await ask<Collected>('/api/chests/collect', { openingId: chest.openingId })
    // 409: an earlier request, or another tab, has already put it on the account
    if (!answer.ok && answer.status !== 409) return { ok: false, error: answer.error }
    if (get().pending === chest) set({ phase: 'collected' })
    return { ok: true, got: answer.ok ? answer.data : { coins: 0, gems: 0, xp: 0, leveledUp: false, newLevel: null } }
  },

  dismiss: () => set({ pending: null, phase: 'idle', error: null }),
}))

/** Opens a chest from any event handler. */
export const openChest = (source: ChestSource, inventoryId?: number) => useChestStore.getState().openChest(source, inventoryId)
