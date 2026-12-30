'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ItemArt, ThingArt } from '@/components/ItemArt'
import { money } from '@/components/redesign/Island'
import { Btn } from '@/components/redesign/ui'
import { Fitting, Stamp, type Me } from './Fitting'
import { isSeenOnPlayer, withOn } from './look'
import {
  amount, asPrice, availability, bundleRarity, cost, dayName, dealOf, isPast, isSupply, kindOf, lacksPolish, missingFor, needsOf, priceOf, RARITY_NAME, rarityOf,
  type Deal, type Need, type Rarity,
} from './shopCatalog'
import type { Price, ShopBundle, ShopData, ShopItem, UserStats } from './types'
import { bundleKey, itemKey, type Shop } from './useShop'

/** Icon and number, once for each currency that is asked for. */
const Sum = ({ coins, gems }: Price) => (
  <>
    {coins > 0 && <span className="wp4-sum"><span role="img" aria-label="monety" className="ic ic-coin" />{money(coins)}</span>}
    {gems > 0 && <span className="wp4-sum"><span role="img" aria-label="gemy" className="ic ic-gem" />{money(gems)}</span>}
  </>
)

/** A button that cannot do anything now says why. */
const Off = ({ children }: { children: ReactNode }) => <span className="btnw"><span className="btn off" role="note">{children}</span></span>

function Short({ missing, price }: { missing: Price; price: Price }) {
  return (
    <>
      <Off>Brakuje<Sum {...missing} /></Off>
      <span className="wp4-way">
        <small>Cena: {cost(price)}</small>
        <Link href="/earn" className="lnk">{missing.coins && missing.gems ? 'Skąd wziąć więcej' : missing.coins ? 'Skąd wziąć monety' : 'Skąd wziąć gemy'}</Link>
      </span>
    </>
  )
}

/** "poziom 10, seria 7 dni": the same in a sentence, only what is still ahead. */
const ahead = (needs: readonly Need[]) => needs.filter((need) => !need.met).map(({ text }) => text.charAt(0).toLowerCase() + text.slice(1)).join(', ')

const Needs = ({ needs }: { needs: readonly Need[] }) => (
  <ul className="wp4-needs" aria-label="Czego potrzebujesz">
    {needs.map((need) => <li key={need.text} className={need.met ? 'met' : ''}><span role="img" aria-label={need.met ? 'masz' : 'jeszcze nie'} className={`ic ${need.met ? 'ic-check' : 'a-lock'}`} />{need.text}</li>)}
  </ul>
)

function kept(item: ShopItem): string {
  if (item.category === 'sticker') return 'W kolekcji. Naklejki się nie zakłada, wysyłasz ją na czacie.'
  if (item.category === 'unlock') return 'Odblokowane. Ustawisz to w swoim profilu.'
  return 'Posiadane. Znajdziesz to w ekwipunku.'
}

/** What one can do with the thing now: exactly one main button, or the reason why there is none. */
function Action({ item, deal, shop }: { item: ShopItem; deal: Deal; shop: Shop }) {
  const { busy } = shop
  const mine = isSupply(item) ? item.quantity : 0
  const price = asPrice(item)
  const main = () => {
    switch (deal.is) {
      case 'free': return <Btn tone="l" data-sfx="none" off={busy} onClick={() => void shop.claim(item)}>Odbierz za darmo</Btn>
      case 'buy': return (
        <>
          <Btn data-sfx="none" off={busy} onClick={() => void shop.buy(item)}>Kup za<Sum {...price} /></Btn>
          {item.onSale && <small className="wp4-sale">Dziś -{item.salePercent}%<br />zamiast {money(item.price)}</small>}
        </>
      )
      case 'taken': return <small>Odebrane. Jutro znowu.</small>
      case 'short': return <Short missing={deal.missing} price={price} />
      case 'locked': return <><Off>Jeszcze nie</Off><small>Cena: {cost(price)}</small><Needs needs={deal.needs} /></>
      case 'later': return <><Off>Dziś poza rotacją</Off><small className="wp4-sale">{item.nextReturnAt && (item.returnsInDays ?? 0) > 1 && <>Około {dayName(item.nextReturnAt)}<br /></>}Cena: {cost(price)}</small></>
      case 'past': return <><Off>Niedostępne</Off><small>Z karnetu i sklepu tamtego sezonu</small></>
      case 'wear': return <><Btn tone="y" onClick={() => shop.wear(item)}>Załóż</Btn><small>Posiadane</small></>
      case 'worn': return <><Btn tone="c" data-sfx="none" off={busy} onClick={() => void shop.takeOff(item)}>Zdejmij</Btn><small>Założone</small></>
      case 'kept': return <small>{kept(item)}</small>
    }
  }
  return (
    <div className="cta">
      {main()}
      {mine > 0 && <><Btn tone="y" off={busy} onClick={() => void shop.use(item)}>{item.category === 'boost' ? 'Wypij' : 'Otwórz'}</Btn><small>Masz: {money(mine)}</small></>}
    </div>
  )
}

/** The picture and the words scroll when the window is short; what one can do stays in sight. */
function Panel({ rarity, head, can, said, children }: {
  rarity: Rarity
  head: ReactNode
  /** what the main button does now */
  can: string
  /** read out after a purchase */
  said: string | null
  children: ReactNode
}) {
  const foot = useRef<HTMLDivElement>(null)
  const could = useRef(can)
  // "Kup za 250" is gone once it is bought. For whoever pressed it with a key the way goes on from "Załóż", or from the top of the fitting room
  // when there is nothing more to do here, but never from the top of the page.
  useLayoutEffect(() => {
    if (could.current === can) return
    could.current = can
    if (document.activeElement && document.activeElement !== document.body) return
    const next = foot.current?.querySelector<HTMLElement>('button, a') ?? foot.current?.closest<HTMLElement>('[tabindex="-1"]')
    next?.focus({ preventScroll: true })
  }, [can])
  return (
    <div className={`try wp4-try r-${rarity}`}>
      <div className="wp4-body">{head}</div>
      <div ref={foot} className="wp4-foot">{children}</div>
      <p role="status" className="sr-only">{said}</p>
    </div>
  )
}

/** "Kupione: Ramka Cyrkla" */
const heard = (word: string | null, name: string) => word && `${word === 'ODEBRANE!' ? 'Odebrane' : 'Kupione'}: ${name}`

/** The rarity's colour and name, what it is, and how long it is here. */
function About({ rarity, kind, name, text, children }: { rarity: Rarity; kind: string; name: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="tinfo">
      <span className="rtape">{RARITY_NAME[rarity]} · {kind}</span>
      <h2>{name}</h2>
      <p>{text}</p>
      {children}
    </div>
  )
}

export function ItemPanel({ item, me, shop, data, onGift }: { item: ShopItem; me: Me; shop: Shop; data: ShopData; onGift: (item: ShopItem) => void }) {
  const first = item.requiresItemId ? shop.items.find((x) => x.id === item.requiresItemId) ?? null : null
  const deal = dealOf(item, shop.purse, data.userStats, first)
  const rarity = rarityOf(item)
  const here = availability(item, data)
  const stamp = shop.stamp?.key === itemKey(item.id) ? shop.stamp.word : null
  const forSale = !isPast(item) && !item.isDailyFree && priceOf(item) > 0
  const wished = shop.wished.has(item.id)
  // The button lists them when it is they that stop it. Before that, on a thing that is away or for a guest, it is good to know.
  const later = item.owned || isPast(item) || deal.is === 'locked' ? '' : ahead(needsOf(item, data.userStats))
  // The levels are those of the newest track, and for a few days that may be the one that has not begun.
  const track = data.newSeason && data.newSeason.key !== data.season?.key ? 'W karnecie nowego sezonu' : 'W karnecie'
  return (
    <Panel
      rarity={rarity}
      can={deal.is}
      said={heard(stamp, item.name)}
      head={
        <>
          {isSeenOnPlayer(item.category)
            ? <Fitting me={me} now={shop.look} then={item.isEquipped ? shop.look : withOn(shop.look, item)} theme={item.category === 'profile_theme'} stamp={stamp} />
            : <div className="wp4-room"><div className={`look rcbg ${item.category === 'guess_pin' ? 'pvmap' : ''}`} role="img" aria-label={`${kindOf(item)}: ${item.name}`}><span className="big wp4-big"><ThingArt item={item} me={me} /></span><Stamp word={stamp} /></div></div>}
          <About rarity={rarity} kind={kindOf(item)} name={item.name} text={<>{item.description}{!item.owned && !!item.passLevel && <b> {track} na poziomie {item.passLevel}.</b>}</>}>
            <span className={`avail ${here.tone}`}>{here.text}</span>
            {later && <p className="wp4-also">Wymaga: {later}.</p>}
            {lacksPolish(item) && <p className="wp4-also">Ten krój nie ma polskich liter: ą, ę, ł i reszta rysują się zapasowym krojem.</p>}
          </About>
        </>
      }
    >
      <Action item={item} deal={deal} shop={shop} />
      {forSale && (
        <div className="cta2">
          {item.inRotation && <button type="button" className="lnk" onClick={() => onGift(item)}><span aria-hidden className="ic i-gift" /><span>Podaruj<span className="wp4-wide"> znajomemu</span></span></button>}
          {(!item.owned || isSupply(item)) && <button type="button" className={`lnk ${wished ? 'on' : ''}`} aria-pressed={wished} data-sfx={wished ? 'off' : 'on'} onClick={() => void shop.wish(item)}><span aria-hidden className={`ic j-heart ${wished ? '' : 'wp4-dim'}`} />{wished ? 'Na liście życzeń' : 'Dodaj do życzeń'}</button>}
        </div>
      )}
    </Panel>
  )
}

/** What still stands between the player and the pieces they lack: one that is locked keeps the whole bundle from being bought. */
function bundleNeeds(bundle: ShopBundle, items: readonly ShopItem[], stats: UserStats): Need[] {
  const wanted = bundle.items.filter((piece) => !piece.owned).flatMap((piece) => items.find((item) => item.id === piece.id && item.isLocked) ?? [])
  const needs = wanted.flatMap((item) => needsOf(item, stats).filter((need) => !need.met))
  return needs.filter((need, k) => needs.findIndex((other) => other.text === need.text) === k)
}

export function BundlePanel({ bundle, me, shop, data }: { bundle: ShopBundle; me: Me; shop: Shop; data: ShopData }) {
  const needs = shop.purse ? bundleNeeds(bundle, shop.items, data.userStats) : []
  const rarity = bundleRarity(bundle)
  const stamp = shop.stamp?.key === bundleKey(bundle.id) ? shop.stamp.word : null
  const have = bundle.items.length - bundle.missingCount
  const missing = shop.purse && missingFor(bundle.price, shop.purse)
  const saved = { coins: bundle.fullPrice.coins - bundle.price.coins, gems: bundle.fullPrice.gems - bundle.price.gems }
  return (
    <Panel
      rarity={rarity}
      can={bundle.ownedAll ? 'kept' : 'buy'}
      said={heard(stamp, bundle.name)}
      head={
        <>
          <Fitting me={me} now={shop.look} then={bundle.items.reduce(withOn, shop.look)} theme={bundle.items.some((x) => x.category === 'profile_theme')} stamp={stamp} />
          <About rarity={rarity} kind="Zestaw" name={bundle.name} text={bundle.description}>
            <ul className="wp4-parts" aria-label="W zestawie">
              {bundle.items.map((piece) => (
                <li key={piece.id} className={`r-${rarityOf(piece)}`}>
                  <ItemArt item={piece} size={40} me={me} />
                  <span className="gg-grow"><b>{piece.name}</b><small>{kindOf(piece)}</small></span>
                  {piece.owned ? <span className="wp4-has"><span aria-hidden className="ic ic-check" />Masz</span> : <Sum {...asPrice({ ...piece, onSale: false, salePercent: 0 })} />}
                </li>
              ))}
            </ul>
            {!bundle.ownedAll && (have > 0 || bundle.discountPercent === 0) && (
              <p className="wp4-also">
                {have > 0 && `Płacisz tylko za to, czego jeszcze nie masz (${have} z ${bundle.items.length} już masz). `}
                {bundle.discountPercent === 0 && `Zniżka ${bundle.maxDiscountPercent}% działa, gdy brakuje Ci co najmniej dwóch rzeczy z zestawu.`}
              </p>
            )}
          </About>
        </>
      }
    >
      <div className="cta">
        {bundle.ownedAll ? <small>Masz cały zestaw</small> : needs.length > 0 ? (
          <><Off>Jeszcze nie</Off><small>Cena: {cost(bundle.price)}</small><Needs needs={needs} /></>
        ) : missing ? <Short missing={missing} price={bundle.price} /> : (
          <>
            <Btn data-sfx="none" off={shop.busy} onClick={() => void shop.buyBundle(bundle)}>{have ? 'Dokup za' : 'Kup za'}<Sum {...bundle.price} /></Btn>
            {bundle.discountPercent > 0 && <small>Taniej o {bundle.discountPercent}%, oszczędzasz {amount(saved)}</small>}
          </>
        )}
      </div>
    </Panel>
  )
}
