'use client'

import { AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import {
  GGCurrencyIcon, GGEmptyState, GGHeading, GGIcon, GGNum, ggTabClass,
} from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import AdBanner from '@/components/ads/AdBanner'
import { adSlot } from '@/lib/adSlots'
import { GuestBuyCTA } from '@/features/shop/GuestCTAs'
import { SUPER_CATS } from '@/features/shop/shopCatalog'
import ItemPreviewModal from '@/features/shop/ItemPreviewModal'
import GiftFlowModal from '@/features/gifting/GiftFlowModal'
import { useShopData } from '@/features/shop/useShopData'
import { useShopFilters } from '@/features/shop/useShopFilters'
import ShopSidebar from '@/features/shop/ShopSidebar'
import ShopMobileControls from '@/features/shop/ShopMobileControls'
import FeaturedItemBanner from '@/features/shop/FeaturedItemBanner'
import ShopItemCard from '@/features/shop/ShopItemCard'

export default function ShopPage() {
  const {
    guest,
    balance,
    loading,
    buying,
    wishlistIds,
    previewItem,
    setPreviewItem,
    modalStartConfirm,
    openModal,
    giftItem,
    openGift,
    closeGift,
    handleGifted,
    userStats,
    countdown,
    items,
    toggleWishlist,
    handleBuy,
    handleClaim,
    handleEquip,
  } = useShopData()

  const {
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
  } = useShopFilters(items)

  const ownedItemIds = new Set(items.filter((i) => i.owned).map((i) => i.id))

  const filterPanelProps = {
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
  }

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-9 space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <GGHeading level={1} className="text-[clamp(2.125rem,4.6vw,3.25rem)]" style={{ textShadow: '3px 3px 0 var(--gg-pink)' }}>
            Sklep
          </GGHeading>
          <p className="mt-1.5 font-ui text-sm text-[var(--gg-muted)]">Codzienna rotacja · kosmetyki, ramki, motywy i tytuły</p>
        </div>
        <span className="flex-1" />
        {!loading && (
          <span
            className="inline-flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
            style={{ animation: 'ggtick 1.4s ease-in-out infinite' }}
            title="Nowe przedmioty pojawiają się codziennie o północy"
          >
            <GGIcon group="fun" name="hourglass" size={17} /> Rotacja za {countdown}
          </span>
        )}
        {guest ? (
          <GuestBuyCTA />
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]">
              <GGCurrencyIcon kind="coins" size={17} />
              <GGNum className="text-base text-[var(--gg-yellow)]">{balance.coins.toLocaleString()}</GGNum>
            </span>
            <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]">
              <GGCurrencyIcon kind="gems" size={15} />
              <GGNum className="text-base text-[var(--gg-cyan)]">{balance.gems}</GGNum>
            </span>
          </>
        )}
      </div>

      {/* Guest strip — the catalogue is open, the till is not */}
      {guest && (
        <div className="flex flex-wrap items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggArt('pixelHeart')} alt="" aria-hidden draggable={false} className="w-9 shrink-0 select-none drop-shadow-[2px_3px_0_var(--gg-shadow)]" />
          <p className="min-w-[220px] flex-1 font-ui text-sm text-[var(--gg-muted)]">
            <span className="font-bold text-[var(--gg-ink)]">Przeglądasz sklep jako gość.</span>{' '}
            Rotacja, ceny i rzadkości są prawdziwe — zakup, założenie kosmetyku i lista życzeń wymagają konta.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        </div>
      ) : (
        <>
          {/* Featured item — grain wall, floating art, die-cut discount splotch */}
          {featured && (
            <FeaturedItemBanner
              item={featured}
              guest={guest}
              buying={buying}
              wishlistIds={wishlistIds}
              setPreviewItem={setPreviewItem}
              openModal={openModal}
              openGift={openGift}
              toggleWishlist={toggleWishlist}
            />
          )}

          {/* Super-category tabs */}
          <div className="flex flex-wrap gap-2">
            {SUPER_CATS.map((sc) => (
              <button
                key={sc.key}
                onClick={() => { setSuperCat(sc.key); setCategory('all') }}
                className={ggTabClass(superCat === sc.key, 'lime')}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Sidebar + grid */}
          <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] gap-6 items-start">

            {/* ── Desktop sidebar ─────────────────────────── */}
            <ShopSidebar
              {...filterPanelProps}
              search={search}
              setSearch={setSearch}
              subCategories={subCategories}
              superFiltered={superFiltered}
              category={category}
              setCategory={setCategory}
            />

            <div className="space-y-4">
              {/* ── Mobile: search + filter toggle ────── */}
              <ShopMobileControls
                {...filterPanelProps}
                search={search}
                setSearch={setSearch}
                mobileFiltersOpen={mobileFiltersOpen}
                setMobileFiltersOpen={setMobileFiltersOpen}
                subCategories={subCategories}
                category={category}
                setCategory={setCategory}
              />

              {/* ── AD ─────────────────────────────────────────────────────────
                  Above a populated catalogue grid on a page guests can browse.
                  `hasContent` follows the *filtered* list, so a category with no
                  matches shows its empty state without a unit beside it.
                  See components/ads/AdBanner.tsx for the policy this satisfies. */}
              {filtered.length > 0 && (
                <AdBanner
                  slot={adSlot('shop')}
                  format="horizontal"
                  surface="content-listing"
                  hasContent={filtered.length > 0}
                  className="mb-4 w-full"
                />
              )}

              {/* Item grid — tilted die-cut cards */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-[18px]">
                {filtered.map((item, idx) => (
                  <ShopItemCard
                    key={item.id}
                    item={item}
                    idx={idx}
                    guest={guest}
                    balance={balance}
                    buying={buying}
                    wishlistIds={wishlistIds}
                    toggleWishlist={toggleWishlist}
                    handleClaim={handleClaim}
                    handleEquip={handleEquip}
                    openModal={openModal}
                    openGift={openGift}
                  />
                ))}
                {filtered.length === 0 && (
                  <div className="col-span-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)]">
                    <GGEmptyState
                      icon={<GGIcon group="object" name="shopping-cart" size={60} className="opacity-70" />}
                      title="półki czekają"
                      hint="Brak przedmiotów w tej kategorii"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Item preview modal */}
      <AnimatePresence>
        {previewItem && (
          <ItemPreviewModal
            item={previewItem}
            onClose={() => setPreviewItem(null)}
            onBuy={handleBuy}
            onClaim={handleClaim}
            onEquip={handleEquip}
            onGift={openGift}
            buying={buying}
            balance={balance}
            ownedItemIds={ownedItemIds}
            userStats={userStats}
            startConfirm={modalStartConfirm}
            guest={guest}
          />
        )}
      </AnimatePresence>

      {/* Gift flow — friend picker, confirmation, then the ceremony. */}
      {giftItem && (
        <GiftFlowModal
          item={giftItem}
          onClose={closeGift}
          onGifted={handleGifted}
        />
      )}
    </div>
  )
}
