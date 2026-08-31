'use client'

'use client'

import { toast } from 'sonner'
import type { Dispatch, SetStateAction } from 'react'
import { META_LINE, FIELD, MODAL_SCRIM, MODAL_BOX, CTA_PINK } from './styleTokens'
import type { AdminCosmetic } from './types'

/** The 'set sale' modal for one cosmetic. */
export default function CosmeticSaleModal({
  cosmetic,
  setCosmetics,
  onClose,
}: {
  cosmetic: AdminCosmetic
  setCosmetics: Dispatch<SetStateAction<AdminCosmetic[]>>
  onClose: () => void
}) {
  async function handleSetSale(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const res = await fetch(`/api/admin/cosmetics/${cosmetic.id}/sale`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ salePercent: parseInt(form.get('salePercent') as string), saleEndsAt: form.get('saleEndsAt') }),
    })
    const j = await res.json()
    if (res.ok) {
      setCosmetics((prev) => prev.map((c) => c.id === j.id ? j : c))
      onClose()
      toast.success('Wyprzedaż ustawiona')
    } else {
      toast.error(j.error)
    }
  }

  return (
    <div className={MODAL_SCRIM}>
      <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`}>
        <div className="gg-panel-head">
          <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}>Wyprzedaż</span>
          <button type="button" onClick={onClose} aria-label="Zamknij" className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]">×</button>
        </div>
        <form onSubmit={handleSetSale} className="space-y-3.5 p-5">
          <p className={META_LINE}>PRZEDMIOT: <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{cosmetic.name}</span></p>
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">ZNIŻKA (%)</span>
            <input name="salePercent" type="number" min={1} max={90} required defaultValue={20} className={FIELD} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">KONIEC WYPRZEDAŻY</span>
            <input name="saleEndsAt" type="datetime-local" required className={FIELD} />
          </label>
          <button type="submit" className={`${CTA_PINK} w-full`} style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}>Ustaw</button>
        </form>
      </div>
    </div>
  )
}
