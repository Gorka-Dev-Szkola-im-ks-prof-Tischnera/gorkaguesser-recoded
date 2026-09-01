'use client'

import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { GG_RARITY, GGCurrencyIcon } from '@/components/gg'
import { RARITY_KEYS } from '@/features/shop/shopCatalog'

function FilterSection({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div>
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="mb-2 flex w-full cursor-pointer items-center justify-between py-1 font-mono text-[9px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
      >
        {title}
        <span aria-hidden className="font-mono text-[11px] leading-none">{open ? '−' : '+'}</span>
      </button>
      {open && children}
    </div>
  )
}

interface Props {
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
}

/**
 * The filter sidebar's contents — rarity swatches, currency pills, price range
 * inputs, extra-toggle switches, clear-filters button. A pure props-in
 * component rendered once for desktop (ShopSidebar) and once for the mobile
 * drawer (ShopMobileControls) off the SAME lifted state from useShopFilters.
 */
export default function ShopFilterPanel({
  filterRarity, setFilterRarity,
  filterCurrency, setFilterCurrency,
  filterMinPrice, setFilterMinPrice,
  filterMaxPrice, setFilterMaxPrice,
  filterDiscount, setFilterDiscount,
  filterLimited, setFilterLimited,
  showUnavailable, setShowUnavailable,
  openRarity, setOpenRarity,
  openWaluta, setOpenWaluta,
  openCena, setOpenCena,
  openDodatkowe, setOpenDodatkowe,
  filtersActive,
  clearFilters,
}: Props) {
  return (
    <div className="space-y-4">
      {/* Rarity — hard checkbox squares in the rarity colour */}
      <FilterSection title="Rzadkość" open={openRarity} onToggle={() => setOpenRarity((v) => !v)}>
        <div className="flex flex-col gap-[7px]">
          {[{ key: 'all', label: 'Wszystkie', colour: 'var(--gg-ink)' },
            ...RARITY_KEYS.map((k) => ({ key: k as string, label: GG_RARITY[k].label, colour: GG_RARITY[k].bg }))
          ].map(({ key, label, colour }) => {
            const on = filterRarity === key
            return (
              <button
                key={key}
                onClick={() => setFilterRarity(key)}
                aria-pressed={on}
                className="flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
              >
                <span
                  aria-hidden
                  className="h-[15px] w-[15px] flex-none border-[3px] border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{ background: on ? colour : 'transparent' }}
                />
                <span
                  className="font-ui text-[13px] font-bold"
                  style={{ color: on ? colour : 'var(--gg-meta)' }}
                >
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      </FilterSection>

      {/* Currency */}
      <FilterSection title="Waluta" open={openWaluta} onToggle={() => setOpenWaluta((v) => !v)}>
        <div className="flex flex-wrap gap-2">
          {([
            { key: 'all', label: 'Obie', kind: null },
            { key: 'coins', label: 'Monety', kind: 'coins' as const },
            { key: 'gems', label: 'Gemy', kind: 'gems' as const },
          ]).map(({ key, label, kind }) => {
            const on = filterCurrency === key
            return (
              <button
                key={key}
                onClick={() => setFilterCurrency(key)}
                aria-pressed={on}
                className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-all ${
                  on
                    ? 'border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                    : 'border-2 border-dashed border-[var(--gg-sketch)] text-[var(--gg-muted)] hover:text-[var(--gg-pink)]'
                }`}
              >
                {kind && <GGCurrencyIcon kind={kind} size={13} />}
                {label}
              </button>
            )
          })}
        </div>
      </FilterSection>

      {/* Price */}
      <FilterSection title="Cena" open={openCena} onToggle={() => setOpenCena((v) => !v)}>
        <div className="flex gap-2 items-center">
          <input
            type="number"
            min={0}
            placeholder="0"
            aria-label="Cena od"
            value={filterMinPrice}
            onChange={(e) => setFilterMinPrice(e.target.value)}
            className="w-full border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2 py-1.5 text-center font-mono text-[11px] font-bold text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
          />
          <span className="shrink-0 font-mono text-[11px] text-[var(--gg-meta)]">—</span>
          <input
            type="number"
            min={0}
            placeholder="5000"
            aria-label="Cena do"
            value={filterMaxPrice}
            onChange={(e) => setFilterMaxPrice(e.target.value)}
            className="w-full border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2 py-1.5 text-center font-mono text-[11px] font-bold text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
          />
        </div>
      </FilterSection>

      {/* Additional — the design's dotted toggle buttons */}
      <FilterSection title="Dodatkowe" open={openDodatkowe} onToggle={() => setOpenDodatkowe((v) => !v)}>
        <div className="flex flex-col gap-2">
          {[
            { label: 'Tylko przecenione', state: filterDiscount, set: setFilterDiscount },
            { label: 'Tylko limitowane', state: filterLimited, set: setFilterLimited },
            { label: 'Pokaż niedostępne', state: showUnavailable, set: setShowUnavailable },
          ].map(({ label, state, set }) => (
            <button
              key={label}
              type="button"
              role="switch"
              aria-checked={state}
              onClick={() => set(!state)}
              className={`inline-flex cursor-pointer items-center gap-2 px-2.5 py-[7px] text-left font-mono text-[9px] font-bold uppercase tracking-[1px] transition-all ${
                state
                  ? '-rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                  : 'border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
              }`}
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 flex-none border-2"
                style={{
                  borderColor: state ? '#141118' : 'var(--gg-sketch)',
                  background: state ? '#141118' : 'transparent',
                }}
              />
              {label}
            </button>
          ))}
        </div>
      </FilterSection>

      {filtersActive && (
        <button
          onClick={clearFilters}
          className="w-full cursor-pointer border-2 border-dashed border-[var(--gg-pink)] py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-colors hover:bg-[var(--gg-pink)] hover:text-white"
        >
          Wyczyść filtry ✕
        </button>
      )}
    </div>
  )
}
