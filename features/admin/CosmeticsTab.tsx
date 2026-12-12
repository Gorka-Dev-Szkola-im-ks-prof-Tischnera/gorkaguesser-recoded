'use client'

import { useCallback, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGCurrencyIcon, GGEmptyState } from '@/components/gg'
import { META_LINE, CTA_LIME, SKETCH_BTN } from './styleTokens'
import type { AdminCosmetic } from './types'
import CosmeticFormModal from './CosmeticFormModal'
import CosmeticSaleModal from './CosmeticSaleModal'
import StepUpField, { EMPTY_STEP_UP, type StepUpValue } from './StepUpField'
import { STEP_UP_PHRASES } from './stepUpPhrases'

/** The 'Kosmetyki' tab: shop-reset button and the cosmetics grid, delegating its two modals. */
export default function CosmeticsTab({
  cosmetics,
  setCosmetics,
}: {
  cosmetics: AdminCosmetic[]
  setCosmetics: Dispatch<SetStateAction<AdminCosmetic[]>>
}) {
  const [showAddCosmetic, setShowAddCosmetic] = useState(false)
  const [editingCosmetic, setEditingCosmetic] = useState<AdminCosmetic | null>(null)
  const [saleTarget, setSaleTarget] = useState<AdminCosmetic | null>(null)
  const [resettingShop, setResettingShop] = useState(false)
  // The reset is a step-up action, like the season reset: the route checks
  // the admin's own password (400 without one), or for a GorkaAPI-only
  // account a fresh login plus a typed phrase.
  const [showShopReset, setShowShopReset] = useState(false)
  const [shopStepUp, setShopStepUp] = useState<StepUpValue>(EMPTY_STEP_UP)
  const [shopResetError, setShopResetError] = useState<string | null>(null)
  const onShopStepUp = useCallback((v: StepUpValue) => { setShopStepUp(v); setShopResetError(null) }, [])

  async function handleShopReset(e: FormEvent) {
    e.preventDefault()
    if (!shopStepUp.ready) { setShopResetError('Najpierw potwierdź reset.'); return }
    setResettingShop(true)
    setShopResetError(null)
    try {
      const res = await fetch('/api/admin/shop-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: shopStepUp.password, phrase: shopStepUp.phrase }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success('Rotacja sklepu zresetowana. Nowa półka wylosuje się przy następnym otwarciu sklepu.')
        setShopStepUp(EMPTY_STEP_UP)
        setShowShopReset(false)
      } else {
        const msg = typeof j.error === 'string' ? j.error : 'Błąd resetowania'
        setShopResetError(msg)
        toast.error(msg)
      }
    } catch {
      setShopResetError('Błąd połączenia')
      toast.error('Błąd połączenia')
    } finally {
      setResettingShop(false)
    }
  }

  async function handleSoftDelete(id: number) {
    const res = await fetch(`/api/admin/cosmetics/${id}`, { method: 'DELETE' })
    if (res.ok) {
      setCosmetics((prev) => prev.map((c) => c.id === id ? { ...c, isActive: false } : c))
      toast.success('Dezaktywowano')
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => { setEditingCosmetic(null); setShowAddCosmetic(true) }}
          className={`${CTA_LIME} -rotate-1`}
        >
          + Nowy przedmiot
        </button>
        <button
          type="button"
          aria-expanded={showShopReset}
          aria-controls="gg-shop-reset"
          onClick={() => { setShowShopReset((v) => !v); setShopResetError(null) }}
          className={SKETCH_BTN}
        >
          <GGIcon group="ui" name="refresh" size={14} />
          Resetuj rotację sklepu
        </button>
        <span className="ml-auto gg-meta">
          <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{cosmetics.length}</span> PRZEDMIOTÓW
        </span>
      </div>

      {showShopReset && (
        <form id="gg-shop-reset" onSubmit={handleShopReset} className="gg-surface flex flex-wrap items-end gap-3 p-3.5">
          <div className="min-w-[200px] flex-1">
            <StepUpField
              phrase={STEP_UP_PHRASES.shopReset}
              value={shopStepUp}
              onChange={onShopStepUp}
              invalid={!!shopResetError}
              errorId="shop-reset-error"
            />
          </div>
          <button type="submit" disabled={resettingShop || !shopStepUp.ready} className={`${CTA_LIME} min-h-11`}>
            {resettingShop && <Loader2 className="h-4 w-4 animate-spin" />}
            Losuj nową półkę
          </button>
          {shopResetError && (
            <p id="shop-reset-error" role="alert" className="w-full font-ui text-[12px] font-bold text-[var(--gg-pink)]">
              {shopResetError}
            </p>
          )}
        </form>
      )}

      {/* Add/Edit modal */}
      {(showAddCosmetic || editingCosmetic) && (
        <CosmeticFormModal
          cosmetic={editingCosmetic}
          setCosmetics={setCosmetics}
          onClose={() => { setShowAddCosmetic(false); setEditingCosmetic(null) }}
        />
      )}

      {/* Sale modal */}
      {saleTarget && (
        <CosmeticSaleModal
          cosmetic={saleTarget}
          setCosmetics={setCosmetics}
          onClose={() => setSaleTarget(null)}
        />
      )}

      {/* Cosmetics list */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cosmetics.map((c, i) => (
          <div
            key={c.id}
            className={`gg-surface flex flex-col gap-2.5 p-3.5 ${!c.isActive ? 'opacity-60' : ''}`}
            style={{ transform: `rotate(${i % 2 ? 0.5 : -0.5}deg)` }}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] shadow-[2px_2px_0_var(--gg-shadow)]">
                {c.imageUrl ? (
                  <Image src={c.imageUrl} alt={c.name} width={36} height={36} className="object-contain" unoptimized />
                ) : (
                  <span className="text-xl">{c.icon}</span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{c.name}</span>
                <span className="mt-1 flex flex-wrap items-center gap-1">
                  <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">{c.category}</span>
                  {c.onSale && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-1.5 py-px font-mono text-[11px] font-bold tracking-[1px] text-white">-{c.salePercent}%</span>}
                  {c.isDailyFree && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">Gratis</span>}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
              <span className="font-num text-[15px] text-[var(--gg-ink)] tabular-nums">{c.price}</span>
              <GGCurrencyIcon kind={c.currency === 'gems' ? 'gems' : 'coins'} size={14} />
              <span className={META_LINE}>{c.itemType}</span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => { setEditingCosmetic(c); setShowAddCosmetic(false) }}
                title="Edytuj"
                className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
              >
                <GGIcon group="fun" name="paintbrush" size={18} alt="Edytuj" />
              </button>
              <button
                type="button"
                onClick={() => setSaleTarget(c)}
                title="Ustaw wyprzedaż"
                className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
              >
                <GGIcon group="fun" name="gift" size={18} alt="Ustaw wyprzedaż" />
              </button>
              {c.isActive && (
                <button
                  type="button"
                  onClick={() => handleSoftDelete(c.id)}
                  title="Ukryj w sklepie"
                  className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                >
                  <GGIcon group="fun" name="cross" size={18} alt="Ukryj w sklepie" />
                </button>
              )}
            </div>
          </div>
        ))}
        {cosmetics.length === 0 && (
          <div className="gg-sketch sm:col-span-2 lg:col-span-3">
            <GGEmptyState
              className="py-11"
              icon={<GGIcon group="fun" name="paintbrush" size={44} className="opacity-60" />}
              title="brak kosmetyków"
              hint="DODAJ PIERWSZY PRZEDMIOT"
            />
          </div>
        )}
      </div>
    </>
  )
}
