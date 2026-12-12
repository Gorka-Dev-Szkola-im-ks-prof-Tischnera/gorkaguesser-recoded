'use client'

import { useCallback, useMemo, useState } from 'react'
import { GGIcon, GGShowMore, useCollapsedList } from '@/components/gg'
import AdSlot from '@/components/ads/AdSlot'
import GiftFlowModal from '@/features/gifting/GiftFlowModal'
import { useShopData, type ShopState } from '@/features/shop/useShopData'
import { ShopFront } from '@/features/shop/ShopFront'
import { SHOP_PANEL_ID, ShopTabs, ShopToolbar } from '@/features/shop/ShopControls'
import ShopItemCard from '@/features/shop/ShopItemCard'
import BundleCard from '@/features/shop/BundleCard'
import { BundleDetail, ItemDetail } from '@/features/shop/ItemDetail'
import { ShopSheet } from '@/features/shop/ShopSheet'
import { TryOn } from '@/features/shop/TryOn'
import { GuestBuyCTA } from '@/features/shop/GuestCTAs'
import {
  SHOP_TABS, effectivePrice, matchesOwnFilter, matchesSearch, sortItems, tabItems,
  type OwnFilter, type ShopTabKey, type SortKey,
} from '@/features/shop/shopCatalog'
import { DESKTOP_QUERY, HOVER_QUERY, useMediaQuery } from '@/features/shop/shopUi'
import type { ShopBundle, ShopItem, ShopSelection } from '@/features/shop/types'
import '@/features/shop/shop.css'

/*
 * /shop: a game store, not a table.
 *
 * Top: the shop front on the dark wall (sign, season, wallet) and today's
 * rotation with a live countdown. Then the type tabs, and per tab the shelf:
 * "Stała oferta", what is in the shop today, and what is out of rotation with
 * "Wraca za ~N dni". "Zestawy" is its own tab.
 *
 * Every item opens the try-on: the player's own avatar, nick, tag and theme
 * with the item applied. On a phone that is a bottom sheet; from 1024 px the
 * page splits in two and the try-on sits sticky on the right, following the
 * hovered or selected card. Guests see all of it read-only, with sign-in CTAs.
 */

const GRID_PREVIEW = { mobile: 4, desktop: 6 }

function Shelf({
  title,
  hint,
  items,
  shop,
  selectedId,
  onOpen,
  onHover,
  collapse,
  resetKey,
  id,
}: {
  title: string
  hint?: string
  items: ShopItem[]
  shop: ShopState
  selectedId: number | null
  onOpen: (item: ShopItem) => void
  onHover?: (item: ShopItem | null) => void
  collapse?: boolean
  resetKey: string
  id: string
}) {
  const list = useCollapsedList(items, { ...GRID_PREVIEW, resetKey })
  const shown = collapse ? list.visible : items
  if (items.length === 0) return null
  return (
    <section className="gg-shelf" aria-labelledby={`${id}-h`}>
      <header className="gg-shelf__head">
        <h3 id={`${id}-h`} className="gg-shelf__title">{title}</h3>
        <span className="gg-shelf__count">{items.length}</span>
        {hint && <span className="gg-shelf__hint">{hint}</span>}
      </header>
      <div id={id} className="gg-shop-grid">
        {shown.map((item, i) => (
          <ShopItemCard
            key={item.id}
            item={item}
            me={shop.me}
            guest={shop.guest}
            resetAt={shop.resetAt}
            selected={selectedId === item.id}
            index={i}
            onOpen={onOpen}
            onHover={onHover}
          />
        ))}
      </div>
      {collapse && list.hidden > 0 && (
        <GGShowMore expanded={list.expanded} hidden={list.hidden} onToggle={list.toggle} controls={id} label="Pokaż wszystkie" />
      )}
    </section>
  )
}

/** Empty, error and "nothing matches" states. Copy stays at 13 px or more. */
function EmptyShelf({
  icon,
  title,
  hint,
  action,
  role,
}: {
  icon: React.ReactNode
  title: string
  hint: string
  action?: React.ReactNode
  role?: 'alert' | 'status'
}) {
  return (
    <div className="gg-shop-empty" role={role}>
      <span className="gg-shop-empty__icon" aria-hidden>{icon}</span>
      <p className="gg-shop-empty__title">{title}</p>
      <p className="gg-shop-empty__hint">{hint}</p>
      {action}
    </div>
  )
}

function GridSkeleton() {
  return (
    <div className="gg-shop-grid" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => <span key={i} className="gg-shop-card gg-shop-card--ghost" />)}
    </div>
  )
}

export default function ShopPage() {
  const shop = useShopData()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const canHover = useMediaQuery(HOVER_QUERY)

  const [tab, setTab] = useState<ShopTabKey>('wszystko')
  const [sort, setSort] = useState<SortKey>('polecane')
  const [own, setOwn] = useState<OwnFilter>('wszystkie')
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<ShopSelection | null>(null)
  const [hovered, setHovered] = useState<ShopSelection | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [giftItem, setGiftItem] = useState<ShopItem | null>(null)

  const { items, bundles } = shop
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const bundlesById = useMemo(() => new Map(bundles.map((b) => [b.id, b])), [bundles])

  const open = useCallback((sel: ShopSelection) => {
    setSelection(sel)
    setHovered(null)
    if (!isDesktop) setSheetOpen(true)
  }, [isDesktop])
  const openItem = useCallback((item: ShopItem) => open({ kind: 'item', id: item.id }), [open])
  const openBundle = useCallback((b: ShopBundle) => open({ kind: 'bundle', id: b.id }), [open])
  const closeSheet = useCallback(() => setSheetOpen(false), [])

  const hoverOn = canHover && isDesktop
  const hoverItem = useCallback((item: ShopItem | null) => setHovered(item ? { kind: 'item', id: item.id } : null), [])
  const hoverBundle = useCallback((b: ShopBundle | null) => setHovered(b ? { kind: 'bundle', id: b.id } : null), [])

  const openGift = useCallback((item: ShopItem) => {
    if (shop.guest) { shop.goLogin(); return }
    setSheetOpen(false)
    setGiftItem(item)
  }, [shop])

  function changeTab(key: ShopTabKey) {
    setTab(key)
    setHovered(null)
  }

  function clearFilters() {
    setOwn('wszystkie')
    setQuery('')
  }

  // ── What the current tab shows ──────────────────────────────────────────
  const tabDef = SHOP_TABS.find((t) => t.key === tab) ?? SHOP_TABS[0]
  const inTab = tabDef.categories && tabDef.categories.length === 0 ? [] : tabItems(tabDef, items)
  const filtered = inTab.filter((i) => matchesOwnFilter(i, own) && matchesSearch(i, query))
  const standing = sortItems(filtered.filter((i) => i.rotation === 'stala'), sort)
  const today = sortItems(filtered.filter((i) => i.rotation === 'dzis'), sort)
  const todayAll = sortItems(filtered.filter((i) => i.rotation !== 'poza'), sort)
  const away = sortItems(filtered.filter((i) => i.rotation === 'poza'), sort)
  const filtersOn = own !== 'wszystkie' || query.trim() !== ''

  const counts = useMemo(() => {
    const out: Partial<Record<ShopTabKey, number>> = {}
    for (const t of SHOP_TABS) {
      if (t.key === 'zestawy') out[t.key] = bundles.filter((b) => !b.ownedAll).length
      else out[t.key] = tabItems(t, items).filter((i) => i.rotation !== 'poza').length
    }
    return out
  }, [items, bundles])

  // ── Selection → the item or bundle to show ──────────────────────────────
  const resolve = (sel: ShopSelection | null) =>
    !sel ? null
    : sel.kind === 'item' ? (itemsById.has(sel.id) ? { kind: 'item' as const, item: itemsById.get(sel.id)! } : null)
    : (bundlesById.has(sel.id) ? { kind: 'bundle' as const, bundle: bundlesById.get(sel.id)! } : null)
  const selected = resolve(selection)
  const asideShows = resolve(hoverOn ? hovered ?? selection : selection)
  const selectedItemId = selection?.kind === 'item' ? selection.id : null
  const selectedBundleId = selection?.kind === 'bundle' ? selection.id : null

  function renderDetail(target: NonNullable<ReturnType<typeof resolve>>, compact: boolean) {
    return target.kind === 'item'
      ? <ItemDetail key={`i${target.item.id}`} item={target.item} shop={shop} compact={compact} onGift={openGift} />
      : <BundleDetail key={`b${target.bundle.id}`} bundle={target.bundle} shop={shop} compact={compact} />
  }

  // ── Body of the tab panel ───────────────────────────────────────────────
  let panel: React.ReactNode
  if (shop.failed) {
    panel = (
      <EmptyShelf
        role="alert"
        icon={<GGIcon group="ui" name="bubble-alert" size={56} />}
        title="sklep nie odpowiada"
        hint="Nie udało się wczytać półek. Sprawdź połączenie i spróbuj jeszcze raz."
        action={<button type="button" className="gg-shop-btn gg-shop-btn--go" onClick={shop.retry}>Spróbuj ponownie</button>}
      />
    )
  } else if (shop.loading) {
    panel = <GridSkeleton />
  } else if (tab === 'zestawy') {
    panel = bundles.length === 0 ? (
      <EmptyShelf icon={<GGIcon group="fun" name="gift" size={56} />} title="zestawy w drodze" hint="Na razie nie ma żadnego zestawu. Zajrzyj tu w kolejnym tygodniu sezonu." />
    ) : (
      <>
        <p className="gg-shop-intro">Kilka rzeczy, które do siebie pasują, taniej niż osobno. Płacisz tylko za to, czego jeszcze nie masz.</p>
        <div className="gg-bundle-grid">
          {bundles.map((b, i) => (
            <BundleCard
              key={b.id}
              bundle={b}
              me={shop.me}
              selected={selectedBundleId === b.id}
              index={i}
              onOpen={openBundle}
              onHover={hoverOn ? hoverBundle : undefined}
            />
          ))}
        </div>
      </>
    )
  } else if (inTab.length === 0) {
    panel = (
      <EmptyShelf icon={<GGIcon group="object" name="shopping-cart" size={56} />} title="półki czekają" hint="Tego rodzaju przedmiotów jeszcze nie ma w sklepie." />
    )
  } else {
    const onHover = hoverOn ? hoverItem : undefined
    const nothing = filtered.length === 0
    const teaser = tab === 'wszystko' && !filtersOn ? bundles.filter((b) => !b.ownedAll).slice(0, 3) : []
    panel = (
      <>
        <ShopToolbar guest={shop.guest} own={own} onOwn={setOwn} sort={sort} onSort={setSort} query={query} onQuery={setQuery} />
        {nothing ? (
          <EmptyShelf
            role="status"
            icon={<GGIcon group="fun" name="target" size={56} />}
            title="nic tu nie pasuje"
            hint={own === 'posiadane' || own === 'zalozone' ? 'Nie masz jeszcze nic z tej półki.' : 'Zmień filtr albo wpisz coś innego.'}
            action={<button type="button" className="gg-shop-btn gg-shop-btn--ghost" onClick={clearFilters}>Wyczyść filtry</button>}
          />
        ) : tab === 'wszystko' ? (
          <>
            {teaser.length > 0 && (
              <section className="gg-shelf" aria-labelledby="gg-teaser-h">
                <header className="gg-shelf__head">
                  <h3 id="gg-teaser-h" className="gg-shelf__title">Zestawy</h3>
                  <span className="gg-shelf__hint">taniej w komplecie</span>
                  <button type="button" className="gg-shelf__more" onClick={() => changeTab('zestawy')}>Wszystkie</button>
                </header>
                <div className="gg-bundle-rail">
                  {teaser.map((b, i) => (
                    <BundleCard key={b.id} bundle={b} me={shop.me} selected={selectedBundleId === b.id} index={i} onOpen={openBundle} onHover={hoverOn ? hoverBundle : undefined} />
                  ))}
                </div>
              </section>
            )}
            <Shelf id="gg-shelf-dzis" title="W sklepie dziś" hint="rotacja" items={today} shop={shop} selectedId={selectedItemId} onOpen={openItem} onHover={onHover} resetKey={`${tab}-dzis`} />
            <Shelf id="gg-shelf-stala" title="Stała oferta" hint="zawsze w sklepie" items={standing} shop={shop} selectedId={selectedItemId} onOpen={openItem} onHover={onHover} resetKey={`${tab}-stala`} />
            <Shelf id="gg-shelf-poza" title="Poza rotacją" hint="wrócą w kolejnych dniach" items={away} shop={shop} selectedId={selectedItemId} onOpen={openItem} onHover={onHover} collapse resetKey={`${tab}-poza-${own}-${query}`} />
          </>
        ) : (
          <>
            <Shelf id="gg-shelf-dzis" title="W sklepie dziś" items={todayAll} shop={shop} selectedId={selectedItemId} onOpen={openItem} onHover={onHover} resetKey={`${tab}-dzis`} />
            <Shelf id="gg-shelf-poza" title="Poza rotacją" hint="wrócą w kolejnych dniach" items={away} shop={shop} selectedId={selectedItemId} onOpen={openItem} onHover={onHover} collapse resetKey={`${tab}-poza-${own}-${query}`} />
          </>
        )}
      </>
    )
  }

  return (
    <div className="gg-shop">
      <ShopFront
        guest={shop.guest}
        loading={shop.loading || (shop.signedIn && !shop.wardrobe)}
        balance={shop.balance}
        season={shop.season}
        items={items}
        resetAt={shop.resetAt}
        me={shop.me}
        selectedId={selectedItemId}
        onOpen={openItem}
        onHover={hoverOn ? hoverItem : undefined}
      />

      <div className="gg-shop__wrap">
        {shop.guest && (
          <div className="gg-shop-guest">
            <p>
              <strong>Przeglądasz sklep jako gość.</strong> Rotacja, ceny i przymierzalnia działają naprawdę. Kupowanie i zakładanie wymaga konta.
            </p>
            <GuestBuyCTA label="Zaloguj się" />
          </div>
        )}

        {/* One ad at most, after the rotation and never inside the try-on. */}
        <AdSlot placement="shop" hasContent={items.length > 0} className="w-full" />

        <div className="gg-shop__cols">
          <div className="gg-shop__main" onMouseLeave={hoverOn ? () => setHovered(null) : undefined}>
            <ShopTabs value={tab} counts={counts} onChange={changeTab} />
            <div id={SHOP_PANEL_ID} role="tabpanel" aria-labelledby={`gg-shop-tab-${tab}`} className="gg-shop__panel">
              {panel}
            </div>
          </div>

          {isDesktop && (
            <aside className="gg-shop__aside" aria-label="Przymierzalnia">
              {asideShows ? (
                renderDetail(asideShows, false)
              ) : (
                <div className="gg-detail">
                  <TryOn me={shop.me} base={shop.baseLook} pieces={[]} />
                  <div className="gg-detail__body">
                    <h2 className="gg-detail__name">Przymierzalnia</h2>
                    <p className="gg-detail__desc">
                      {shop.guest
                        ? 'Najedź na przedmiot albo go kliknij, żeby zobaczyć, jak wygląda na profilu. Kupowanie wymaga konta.'
                        : 'Najedź na przedmiot albo go kliknij, a zobaczysz go na swoim awatarze, nicku i profilu, zanim go kupisz.'}
                    </p>
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>

      {!isDesktop && sheetOpen && selected && (
        <ShopSheet label={selected.kind === 'item' ? selected.item.name : selected.bundle.name} onClose={closeSheet}>
          {renderDetail(selected, true)}
        </ShopSheet>
      )}

      {giftItem && (
        <GiftFlowModal
          item={{
            ...giftItem,
            price: effectivePrice(giftItem),
            originalPrice: giftItem.onSale ? giftItem.price : null,
            salePercent: giftItem.onSale ? giftItem.salePercent : 0,
          }}
          onClose={() => setGiftItem(null)}
          onGifted={(g) => shop.setBalance(g.balance)}
        />
      )}
    </div>
  )
}
