'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { AppPage } from '@/components/redesign/app/AppPage'
import { openWhy, useGuestNick } from '@/components/redesign/app/guest'
import { say } from '@/components/redesign/app/say'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Btn, Tape } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import { CoinBanner } from '@/features/coin/CoinBanner'
import { CoinBox } from '@/features/coin/CoinBox'
import { useCoin } from '@/features/coin/useCoin'
import { GiftFlowModal } from '@/features/loot'
import type { CoinOffer } from '@/lib/apiTypes'
import { sfx } from '@/lib/redesign/sfx'
import { Categories, type CategoryCount } from './Categories'
import type { Me } from './Fitting'
import { BundlePanel, ItemPanel } from './Panels'
import { countOf, Shelves, useShelves } from './Shelves'
import { BUNDLES, CATEGORIES, categoryFrom, filtersOn, inCategory, isDone, NO_FILTER, priceOf, shelfOf, sortItems, type Category, type Filter, type SortId } from './shopCatalog'
import { TimeLeft } from './TimeLeft'
import { Sorting, Tools, ToolsButton } from './Tools'
import type { ShopData, ShopItem } from './types'
import { useAddress } from './useAddress'
import { bundleKey, itemKey, useShop } from './useShop'

const ALL = CATEGORIES[0]

/** What an address asks for. A thing opens in its own category, so its card is near the top. */
function wanted(query: URLSearchParams, listing: ShopData | null): { category: Category | null; chosen: string | null; coin: boolean } {
  const cat = query.get('cat') ?? query.get('category')
  const id = Number(query.get('item'))
  const item = id ? [...(listing?.items ?? []), ...(listing?.past ?? [])].find((x) => x.id === id) : undefined
  const bundle = listing?.bundles.find((x) => x.id === query.get('zestaw'))
  return {
    category: cat ? categoryFrom(cat) : item ? categoryFrom(item.category) : bundle ? categoryFrom(BUNDLES) : null,
    chosen: item ? itemKey(item.id) : bundle ? bundleKey(bundle.id) : null,
    coin: query.get('moneta') === '1',
  }
}

/** The fitting room on a phone: a torn sheet from the bottom. */
function PhoneRoom({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useDialog(onClose)
  return (
    <>
      <div className="shade" onClick={onClose} />
      <div ref={ref} className="sheetup wp4-up" role="dialog" aria-modal="true" aria-label="Przymierzalnia">
        <button type="button" className="xbtn" aria-label="Zamknij" data-sfx="none" onClick={onClose}>X</button>
        {children}
      </div>
    </>
  )
}

/** The shelves turn over at midnight UTC: whoever is looking gets the new ones, also after the computer was asleep. */
function useNewRotation(resetAt: string | undefined, refresh: () => void) {
  useEffect(() => {
    if (!resetAt) return
    const at = Date.parse(resetAt) + 1000
    let told = false
    const look = () => {
      if (told || document.visibilityState !== 'visible' || Date.now() < at) return
      told = true
      refresh()
      say('Nowa rotacja jest już na półkach', { sound: null })
    }
    const timer = window.setTimeout(look, Math.max(0, at - Date.now()))
    document.addEventListener('visibilitychange', look)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [resetAt, refresh])
}

/** /shop: shelves on the left (all there is on a phone), the fitting room on the right. The page brings everything it shows from the server. */
export function ShopScreen({ listing, wishes, coin: offer, prize, now }: {
  /** null when it could not be read */
  listing: ShopData | null
  wishes: number[]
  coin: CoinOffer | null
  /** the first place of this month gets a GorkaCoin */
  prize: boolean
  now: number
}) {
  const { phone, zoom } = useLayout()
  const guestNick = useGuestNick().shown
  const shop = useShop(listing, wishes)
  const { player, items, past, bundles, purse, refresh } = shop
  const query = useSearchParams()
  const [start] = useState(() => wanted(query, listing))
  const [category, setCategory] = useState(start.category ?? ALL)
  const [chosen, setChosen] = useState(start.chosen)
  const [sort, setSort] = useState<SortId>('polecane')
  const [filter, setFilter] = useState<Filter>(NO_FILTER)
  const [tools, setTools] = useState(false)
  const [run, setRun] = useState(0)
  const [gift, setGift] = useState<ShopItem | null>(null)
  const coin = useCoin(offer)
  const [coinOpen, setCoinOpen] = useState(start.coin)
  const [done] = useState(() => new Set((listing?.items ?? []).filter(isDone).map((item) => item.id)))

  const write = useAddress((link) => {
    const to = wanted(link, listing)
    if (to.category) setCategory(to.category)
    if (to.chosen) setChosen(to.chosen)
    if (to.coin) setCoinOpen(true)
  })
  useNewRotation(listing?.resetAt, refresh)
  // so that the till rings with the first purchase too
  useEffect(() => sfx.warm(['buy', 'claim', 'count', 'gift']), [])

  const shelfTop = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLElement>(null)
  const find = useRef<HTMLSpanElement>(null)

  const me = useMemo<Me>(
    () => (player ? { username: player.username, displayName: player.displayName, avatarUrl: player.avatarUrl } : { username: guestNick, displayName: guestNick, avatarUrl: null }),
    [player, guestNick],
  )
  const live = listing?.season?.key
  const shelves = useShelves({ items, past, bundles, wished: shop.wished, category, filter, sort, done, live })

  const counts = useMemo(() => {
    const sorted = sortItems(items, 'polecane', done)
    return Object.fromEntries(CATEGORIES.map((c): [string, CategoryCount] => {
      if (c.id === BUNDLES) return [c.id, { count: bundles.length, first: null }]
      const all = sorted.filter((item) => inCategory(c, item))
      const here = all.filter((item) => shelfOf(item, live) !== 'poza')
      const example = [here, all].flatMap((list) => list.find((item) => item.category === c.holds?.[0]) ?? list[0] ?? [])
      return [c.id, { count: here.length + (c.holds ? 0 : bundles.length), first: example[0] ?? null }]
    }))
  }, [items, bundles, done, live])

  // The room on a computer is never empty: it starts with the first thing on the shelves.
  const [first] = useState(() => {
    const item = shelves.season[0] ?? shelves.today[0] ?? shelves.always[0] ?? shelves.away[0]
    return item ? itemKey(item.id) : null
  })
  const shown = chosen ?? (phone ? null : first)
  const item = shown ? items.find((x) => itemKey(x.id) === shown) ?? past.find((x) => itemKey(x.id) === shown) : undefined
  const bundle = shown ? bundles.find((x) => bundleKey(x.id) === shown) : undefined

  // A link to one thing: its card may stand far below. Only the shelves move: scrollIntoView would push the whole screen up as well.
  const zoomed = useRef(zoom)
  useEffect(() => {
    const shelf = document.getElementById('tresc')
    const card = start.chosen && document.querySelector('.itw.on')
    if (!shelf || !card) return
    const [view, box] = [shelf.getBoundingClientRect(), card.getBoundingClientRect()]
    if (box.top < view.top || box.bottom > view.bottom) shelf.scrollTop += (box.top + box.height / 2 - view.top - view.height / 2) / zoomed.current
  }, [start])

  const pick = useCallback((key: string, byKey: boolean) => {
    setChosen(key)
    if (phone) sfx.play('open')
    else if (byKey) room.current?.focus({ preventScroll: true })
    write({ item: key.startsWith('i') ? key.slice(1) : null, zestaw: key.startsWith('b') ? key.slice(1) : null, cat: category.id })
    // `write` is new on every render and always does the same
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a stable function keeps two hundred cards from being drawn again
  }, [phone, category.id])

  function close() {
    sfx.play('close')
    setChosen(null)
    write({ item: null, zestaw: null, cat: category === ALL ? null : category.id })
  }

  function openCoin(open: boolean) {
    // the button that opens it has the sound of opening already
    if (!open) sfx.play('close')
    setCoinOpen(open)
    write({ moneta: open ? 1 : null })
  }

  /** Back to where the first shelf begins, under the strip that stays on a phone. */
  function toTop() {
    const scroller = document.getElementById('tresc')
    const top = shelfTop.current
    if (!scroller || !top) return
    const under = phone ? 70 + (top.previousElementSibling?.getBoundingClientRect().height ?? 0) / zoom : 0
    const y = (top.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / zoom + scroller.scrollTop - under
    if (scroller.scrollTop > y) scroller.scrollTop = phone ? y : 0
  }

  function show(next: Category) {
    setCategory(next)
    setRun((n) => n + 1)
    write({ cat: next === ALL && !chosen ? null : next.id })
    toTop()
  }
  function order(next: SortId) {
    setSort(next)
    setRun((n) => n + 1)
  }
  function toggleTools() {
    if (tools) {
      setFilter(NO_FILTER)
      find.current?.querySelector('button')?.focus()
    }
    setTools(!tools)
  }
  useKeys({
    '/': () => {
      if (!tools) toggleTools()
      else document.querySelector<HTMLInputElement>('.wp4-tools input')?.focus()
    },
  }, !phone && !!listing)

  const button = listing && <span ref={find} className="wp4-findw"><ToolsButton open={tools} count={filtersOn(filter)} onPress={toggleTools} /></span>
  const panel = listing && (item
    ? <ItemPanel key={shown} item={item} me={me} shop={shop} data={listing} onGift={(it) => (player ? setGift(it) : openWhy('buy'))} />
    : bundle ? <BundlePanel key={shown} bundle={bundle} me={me} shop={shop} data={listing} /> : null)

  return (
    <AppPage
      name="Sklep"
      title="SKLEP"
      icon="ic-cart"
      look="shop"
      active="shop"
      tape={listing ? <>Nowa rotacja za <TimeLeft until={listing.resetAt} now={now} /></> : 'Nowa rotacja co noc'}
      aside={!phone && (
        <>
          {button}
          {panel && (
            <aside
              ref={room}
              className="aside wp4-aside"
              aria-label="Przymierzalnia"
              tabIndex={-1}
              onKeyDown={(e) => {
                if (e.key !== 'Escape') return
                e.preventDefault()
                document.querySelector<HTMLElement>('.itw.on .it')?.focus()
              }}
            >
              <span aria-hidden className="wp4-name"><Tape style={{ fontSize: 14, padding: '6px 14px 3px' }}>Przymierzalnia</Tape></span>
              {panel}
            </aside>
          )}
        </>
      )}
      overlay={(
        <>
          {phone && panel && <PhoneRoom onClose={close}>{panel}</PhoneRoom>}
          {gift && <GiftFlowModal item={{ ...gift, price: priceOf(gift), originalPrice: gift.onSale ? gift.price : null }} onClose={() => setGift(null)} onGifted={refresh} />}
          {coinOpen && coin.offer && <CoinBox coin={coin} offer={coin.offer} prize={prize} onClose={() => openCoin(false)} />}
        </>
      )}
    >
      {phone && button}
      {listing ? (
        <>
          <div className={phone ? 'stick' : undefined}><Categories value={category} counts={counts} me={me} onPick={show} /></div>
          <div ref={shelfTop} aria-busy={shop.refreshing}>
            {tools ? (
              <div
                onKeyDown={(e) => {
                  if (e.key !== 'Escape') return
                  e.preventDefault()
                  toggleTools()
                }}
              >
                <Tools filter={filter} sort={sort} guest={!player} found={countOf(shelves)} onFilter={setFilter} onSort={order} />
              </div>
            ) : category.holds && counts[category.id].count > 2 && <Sorting all={false} value={sort} onPick={order} />}
            <Shelves
              key={category.id}
              shelves={shelves}
              data={listing}
              category={category}
              filter={filter}
              run={run}
              now={now}
              me={me}
              purse={purse}
              chosen={shown}
              top={coin.offer && <CoinBanner offer={coin.offer} guest={!player} prize={prize} covered={coinOpen} onOpen={() => openCoin(true)} />}
              onPick={pick}
              onAll={() => show(ALL)}
              onClear={() => setFilter(NO_FILTER)}
            />
          </div>
        </>
      ) : (
        <div className="empty">
          <span aria-hidden className="ic a-bag wp4-none" />
          <b>Półki się nie wczytały</b>
          <p>Sprawdź połączenie i spróbuj jeszcze raz.</p>
          <Btn tone="y" small off={shop.refreshing} onClick={refresh}>Spróbuj ponownie</Btn>
        </div>
      )}
    </AppPage>
  )
}
