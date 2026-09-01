'use client'

import type { Dispatch, SetStateAction } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ggTabClass } from '@/components/gg'
import { CATEGORY_LABELS } from '@/features/shop/shopCatalog'
import ShopFilterPanel from '@/features/shop/ShopFilterPanel'

interface Props {
  search: string
  setSearch: Dispatch<SetStateAction<string>>
  mobileFiltersOpen: boolean
  setMobileFiltersOpen: Dispatch<SetStateAction<boolean>>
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
  category: string
  setCategory: Dispatch<SetStateAction<string>>
}

/**
 * Mobile search bar + filter-toggle button + animated filter drawer (renders
 * ShopFilterPanel) + horizontal subcategory pill scroller.
 */
export default function ShopMobileControls(props: Props) {
  const { search, setSearch, mobileFiltersOpen, setMobileFiltersOpen, filtersActive, subCategories, category, setCategory } = props
  return (
    <div className="lg:hidden space-y-2">
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="SZUKAJ…"
          aria-label="Szukaj przedmiotu"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-0 flex-1 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
        />
        <button
          onClick={() => setMobileFiltersOpen((v) => !v)}
          aria-expanded={mobileFiltersOpen}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-all ${
            mobileFiltersOpen || filtersActive
              ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
              : 'border-[3px] border-dashed border-[var(--gg-sketch)] text-[var(--gg-muted)]'
          }`}
        >
          Filtry
          <span aria-hidden className="font-mono text-[11px] leading-none">{mobileFiltersOpen ? '−' : '+'}</span>
        </button>
      </div>
      <AnimatePresence>
        {mobileFiltersOpen && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] p-4">
              <ShopFilterPanel {...props} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {subCategories.map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={`${ggTabClass(category === c, 'purple', 'sm')} min-h-[36px] flex-shrink-0`}>
            {CATEGORY_LABELS[c] ?? c}
          </button>
        ))}
      </div>
    </div>
  )
}
