'use client'

import { create } from 'zustand'
import type { Drop } from '@/lib/chestRoll'

/**
 * Chest ceremony state.
 *
 * A store rather than a React context, deliberately. The ceremony renders
 * inside `AppDocks`, but the things that *start* one — a daily-chest card on
 * the home page, a chest in the backpack, a shop purchase — live all over the
 * app. A context would have to wrap the entire (app) tree just so those could
 * reach it; a store lets any component call `useChestStore.getState().openChest()`
 * with no provider at all, the same way the versus socket works.
 *
 * The server rolls the loot at `open` and only credits it at `collect`, so
 * everything here is theatre over a decided result — which is what makes it
 * safe. Closing the tab mid-ceremony loses nothing: the opening is on the row
 * and `GET /api/chests` hands it back as `pending`.
 */

export interface PendingChest {
  openingId: number
  tierKey: string
  tierName?: string
  hitsToOpen: number
  seed: string
  drops: Drop[]
}

export type ChestPhase = 'idle' | 'cracking' | 'burst' | 'collected'

interface ChestState {
  pending: PendingChest | null
  phase: ChestPhase
  hits: number
  error: string | null
  busy: boolean
  /**
   * Roll a chest. `inventoryId` is required for a shop chest.
   *
   * "puzzle" is the crate a finished daily jigsaw earns. It is a separate source
   * rather than a second daily so the two are capped independently by the
   * unique index on (userId, source, dayKey).
   */
  openChest: (source: 'daily' | 'puzzle' | 'shop', inventoryId?: number) => Promise<void>
  /** Resume a ceremony the server already rolled. */
  resume: (chest: PendingChest) => void
  /** One click on the lid. */
  strike: () => void
  /** Bank the loot. Resolves to the drops that were credited. */
  collect: () => Promise<Drop[] | null>
  dismiss: () => void
}

export const useChestStore = create<ChestState>((set, get) => ({
  pending: null,
  phase: 'idle',
  hits: 0,
  error: null,
  busy: false,

  openChest: async (source, inventoryId) => {
    if (get().busy || get().pending) return
    set({ busy: true, error: null })
    try {
      const res = await fetch('/api/chests/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, inventoryId }),
      })
      const data = await res.json()
      if (!res.ok) {
        set({ error: typeof data?.error === 'string' ? data.error : 'Nie udało się otworzyć skrzynki' })
        return
      }
      set({ pending: data as PendingChest, hits: 0, phase: 'cracking' })
    } catch {
      set({ error: 'Brak połączenia' })
    } finally {
      set({ busy: false })
    }
  },

  resume: (chest) => set({ pending: chest, hits: 0, phase: 'cracking', error: null }),

  strike: () => {
    const { pending, hits, phase } = get()
    if (!pending || phase !== 'cracking') return
    const next = hits + 1
    set({ hits: next, phase: next >= pending.hitsToOpen ? 'burst' : 'cracking' })
  },

  collect: async () => {
    const pending = get().pending
    if (!pending) return null
    set({ busy: true })
    try {
      const res = await fetch('/api/chests/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ openingId: pending.openingId }),
      })
      const data = await res.json()
      // A 409 means it was already banked — from the player's point of view
      // that is a success, not something to shout about.
      if (!res.ok && res.status !== 409) {
        set({ error: typeof data?.error === 'string' ? data.error : 'Nie udało się odebrać nagrody' })
        return null
      }
      set({ phase: 'collected' })
      return pending.drops
    } catch {
      set({ error: 'Brak połączenia' })
      return null
    } finally {
      set({ busy: false })
    }
  },

  dismiss: () => set({ pending: null, phase: 'idle', hits: 0, error: null }),
}))

/** Imperative entry point for anything that wants to pop a chest open. */
export function openChest(source: 'daily' | 'shop', inventoryId?: number) {
  return useChestStore.getState().openChest(source, inventoryId)
}
