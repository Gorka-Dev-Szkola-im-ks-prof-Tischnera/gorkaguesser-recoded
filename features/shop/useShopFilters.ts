'use client'

import { useState } from 'react'
import { effectivePrice, superCatItems } from '@/features/shop/shopCatalog'
import type { ShopItem } from '@/features/shop/types'

/**
 * All catalogue filter/search/category/collapsible-section state plus the
 * superCatItems → applyFilters → sort pipeline, the featured-item pick,
 * filtersActive, and clearFilters.
 */
export function useShopFilters(items: ShopItem[]) {
  const [superCat, setSuperCat] = useState('all')
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [filterRarity, setFilterRarity] = useState('all')
  const [filterCurrency, setFilterCurrency] = useState('all')
  const [filterMinPrice, setFilterMinPrice] = useState('')
  const [filterMaxPrice, setFilterMaxPrice] = useState('')
  const [filterDiscount, setFilterDiscount] = useState(false)
  const [filterLimited, setFilterLimited] = useState(false)
  const [showUnavailable, setShowUnavailable] = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // Collapsible sidebar sections
  const [openRarity, setOpenRarity] = useState(true)
  const [openWaluta, setOpenWaluta] = useState(true)
  const [openCena, setOpenCena] = useState(true)
  const [openDodatkowe, setOpenDodatkowe] = useState(false)

  const superFiltered = superCatItems(superCat, items)
  const subCategories = ['all', ...Array.from(new Set(superFiltered.map((i) => i.category)))]

  const applyFilters = (list: ShopItem[]) => {
    let out = list
    if (!showUnavailable) out = out.filter((i) => i.inRotation)
    if (search.trim()) {
      const q = search.toLowerCase()
      out = out.filter((i) => i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
    }
    if (filterRarity !== 'all') out = out.filter((i) => i.rarity === filterRarity)
    if (filterCurrency !== 'all') out = out.filter((i) => i.currency === filterCurrency)
    const minP = parseInt(filterMinPrice)
    const maxP = parseInt(filterMaxPrice)
    if (!isNaN(minP) && minP > 0) out = out.filter((i) => effectivePrice(i) >= minP)
    if (!isNaN(maxP) && maxP > 0) out = out.filter((i) => effectivePrice(i) <= maxP)
    if (filterDiscount) out = out.filter((i) => i.onSale)
    if (filterLimited) out = out.filter((i) => i.isLimitedEdition)
    // Sort: unclaimed daily-free → available → locked → unavailable → claimed daily-free
    const sortWeight = (i: ShopItem) => {
      if (i.isDailyFree && !i.dailyFreeClaimed) return 0
      if (i.isDailyFree && i.dailyFreeClaimed) return 4
      if (i.inRotation && !i.isLocked) return 1
      if (i.inRotation && i.isLocked) return 2  // in rotation but requirements not met
      return 3                                    // not in rotation = niedostępne
    }
    return [...out].sort((a, b) => sortWeight(a) - sortWeight(b))
  }

  const filtered = applyFilters(category === 'all' ? superFiltered : superFiltered.filter((i) => i.category === category))
  const featured = superFiltered.find((i) => i.onSale && i.inRotation) ?? superFiltered.find((i) => i.inRotation)
  const filtersActive = !!(search || filterRarity !== 'all' || filterMinPrice || filterMaxPrice || filterCurrency !== 'all' || filterDiscount || filterLimited || showUnavailable)

  function clearFilters() {
    setSearch('')
    setFilterRarity('all')
    setFilterMinPrice('')
    setFilterMaxPrice('')
    setFilterCurrency('all')
    setFilterDiscount(false)
    setFilterLimited(false)
    setShowUnavailable(false)
  }

  return {
    superCat, setSuperCat,
    category, setCategory,
    search, setSearch,
    filterRarity, setFilterRarity,
    filterCurrency, setFilterCurrency,
    filterMinPrice, setFilterMinPrice,
    filterMaxPrice, setFilterMaxPrice,
    filterDiscount, setFilterDiscount,
    filterLimited, setFilterLimited,
    showUnavailable, setShowUnavailable,
    mobileFiltersOpen, setMobileFiltersOpen,
    openRarity, setOpenRarity,
    openWaluta, setOpenWaluta,
    openCena, setOpenCena,
    openDodatkowe, setOpenDodatkowe,
    superFiltered,
    subCategories,
    filtered,
    featured,
    filtersActive,
    clearFilters,
  }
}
