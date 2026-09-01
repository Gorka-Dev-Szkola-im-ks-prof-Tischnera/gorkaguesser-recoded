'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGMeta } from '@/components/gg'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { ItemArt, ITEM_CARD } from '@/components/ItemArt'
import type { InventoryItem } from './types'

const BTN_ACTIVATE =
  'cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-1.5 font-display text-[11px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'

export function BoostCard({ inv, onActivated }: { inv: InventoryItem; onActivated: () => void }) {
  const [activating, setActivating] = useState(false)
  const app = useAppStateOptional()

  async function handleActivate() {
    setActivating(true)
    try {
      const res = await fetch('/api/boost/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: inv.item.id }),
      })
      const data = await res.json()
      if (res.ok) {
        const expires = new Date(data.expiresAt)
        const label = expires.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
        toast.success(
          data.extended ? `Boost przedłużony do ${label}!` : `Boost aktywowany do ${label}!`,
        )
        onActivated()
        // Refresh the navbar badge and the edge glow, which read app state, not
        // this page's `profile` fetch.
        void app?.sync()
      } else {
        // The route now refuses to let a weaker potion overwrite a stronger
        // running one, and explains why in `message`.
        toast.error(data.message ?? data.error ?? 'Nie udało się aktywować.')
      }
    } catch {
      toast.error('Błąd połączenia.')
    } finally {
      setActivating(false)
    }
  }

  return (
    <div className={`${ITEM_CARD} rotate-[0.8deg]`}>
      <ItemArt item={inv.item} />
      <span className="w-full break-words font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{inv.item.name}</span>
      <GGMeta>×{inv.quantity}</GGMeta>
      <button type="button" onClick={handleActivate} disabled={activating} className={BTN_ACTIVATE}>
        {activating ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Aktywuj'}
      </button>
    </div>
  )
}
