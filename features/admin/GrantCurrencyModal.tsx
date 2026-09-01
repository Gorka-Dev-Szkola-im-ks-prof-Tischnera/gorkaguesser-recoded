'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGCurrencyIcon } from '@/components/gg'
import { MODAL_SCRIM, MODAL_BOX, FIELD, SKETCH_BTN, CTA_YELLOW } from './styleTokens'
import type { AdminUser } from './types'

/** The 'Dodaj walutę' modal — rendered outside <Tabs> so it survives a tab switch. */
export default function GrantCurrencyModal({
  user,
  onClose,
  onGranted,
}: {
  user: AdminUser
  onClose: () => void
  onGranted: (coins: number, gems: number) => void
}) {
  const [grantCoins, setGrantCoins] = useState('')
  const [grantGems, setGrantGems] = useState('')
  const [granting, setGranting] = useState(false)

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault()
    const coins = parseInt(grantCoins) || 0
    const gems = parseInt(grantGems) || 0
    if (coins === 0 && gems === 0) { toast.error('Podaj przynajmniej jedną wartość'); return }
    setGranting(true)
    try {
      const res = await fetch(`/api/admin/users/${user.id}/grant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coins: coins || undefined, gems: gems || undefined }),
      })
      const j = await res.json()
      if (res.ok) {
        onGranted(j.coins, j.gems)
        toast.success(`Dodano ${coins > 0 ? `${coins} monet ` : ''}${gems > 0 ? `${gems} gemów ` : ''}dla ${user.username}`)
        onClose()
      } else {
        toast.error(j.error)
      }
    } finally {
      setGranting(false)
    }
  }

  return (
    <div className={MODAL_SCRIM}>
      <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`}>
        <div className="gg-panel-head">
          <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-yellow)' }}>Dodaj walutę</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleGrant} className="space-y-3.5 p-5">
          <div className="flex flex-wrap items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] pb-3">
            <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{user.username}</span>
            <span className="inline-flex items-center gap-1">
              <GGCurrencyIcon kind="coins" size={14} />
              <span className="font-num text-[15px] text-[var(--gg-yellow)] tabular-nums">{user.coins.toLocaleString()}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <GGCurrencyIcon kind="gems" size={14} />
              <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{user.gems}</span>
            </span>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">MONETY (MOŻE BYĆ UJEMNA)</span>
            <input
              type="number"
              placeholder="0"
              value={grantCoins}
              onChange={(e) => setGrantCoins(e.target.value)}
              className={FIELD}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">GEMY (MOŻE BYĆ UJEMNA)</span>
            <input
              type="number"
              placeholder="0"
              value={grantGems}
              onChange={(e) => setGrantGems(e.target.value)}
              className={FIELD}
            />
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className={`${SKETCH_BTN} flex-1 justify-center`}>
              Anuluj
            </button>
            <button type="submit" disabled={granting} className={`${CTA_YELLOW} flex-1`}>
              {granting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zatwierdź'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
