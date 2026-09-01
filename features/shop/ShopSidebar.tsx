'use client'

import type { Dispatch, SetStateAction } from 'react'
import { GGMeta, GGNum, GGSurface } from '@/components/gg'
import { CATEGORY_LABELS } from '@/features/shop/shopCatalog'
import ShopFilterPanel from '@/features/shop/ShopFilterPanel'
import type { ShopItem } from '@/features/shop/types'

interface Props {
  search: string
  setSearch: Dispatch<SetStateAction<string>>
  filterRarity: string
  setFilterRarity: Dispatch<SetStateAction<string>>
  filterCurrency: string
  setFilterCurrency: Dispatch<SetStateAction<string>>
  filterMinPrice: string
  setFilterMinPrice: Dispatch<SetStateAction<string>>
  filterMaxPrice: string
  setFilterMaxPrice: Dispatch<SetStateAction<string>>
  filterDiscount: boolean
  setFilterDiscount: Dispatch<SetStateAction<boolean>>
  filterLimited: boolean
  setFilterLimited: Dispatch<SetStateAction<boolean>>
  showUnavailable: boolean
  setShowUnavailable: Dispatch<SetStateAction<boolean>>
  openRarity: boolean
  setOpenRarity: Dispatch<SetStateAction<boolean>>
  openWaluta: boolean
  setOpenWaluta: Dispatch<SetStateAction<boolean>>
  openCena: boolean
  setOpenCena: Dispatch<SetStateAction<boolean>>
  openDodatkowe: boolean
  setOpenDodatkowe: Dispatch<SetStateAction<boolean>>
  filtersActive: boolean
  clearFilters: () => void
  subCategories: string[]
  superFiltered: ShopItem[]
  category: string
  setCategory: Dispatch<SetStateAction<string>>
}

/**
 * The desktop left column: search input, the FILTRY panel (renders
 * ShopFilterPanel), and the subcategory list with per-category counts.
 */
export default function ShopSidebar(props: Props) {
  const { search, setSearch, filtersActive, clearFilters, subCategories, superFiltered, showUnavailable, category, setCategory } = props
  return (
    <div className="hidden lg:flex flex-col gap-5 sticky top-4">
      {/* Search */}
      <input
        type="text"
        placeholder="SZUKAJ PRZEDMIOTU…"
        aria-label="Szukaj przedmiotu"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
      />

      <GGSurface tilt="l" className="overflow-hidden">
        <div className="gg-panel-head">
          <span className="font-num text-[13px] tracking-[2px] text-white">FILTRY</span>
          {filtersActive && (
            <button
              onClick={clearFilters}
              className="cursor-pointer border-0 bg-transparent font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#C2B2D8] transition-colors hover:text-[var(--gg-pink)]"
            >
              Wyczyść ✕
            </button>
          )}
        </div>
        <div className="p-3.5">
          <ShopFilterPanel {...props} />
        </div>
      </GGSurface>

      {/* Podkategorie */}
      <div className="space-y-1.5">
        <GGMeta>Podkategorie</GGMeta>
        {subCategories.map((c) => {
          const count = c === 'all'
            ? superFiltered.filter((i) => showUnavailable || i.inRotation).length
            : superFiltered.filter((i) => i.category === c && (showUnavailable || i.inRotation)).length
          return (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left font-ui text-[13px] font-bold transition-all ${
                category === c
                  ? '-rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] text-white shadow-[2px_2px_0_var(--gg-shadow)]'
                  : 'border-2 border-dashed border-[var(--gg-sketch)] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
              }`}
            >
              {CATEGORY_LABELS[c] ?? c}
              <GGNum className="text-sm">{count}</GGNum>
            </button>
          )
        })}
      </div>
    </div>
  )
}
