'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { openWhy } from '@/components/redesign/app/guest'
import { money } from '@/components/redesign/Island'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { amount } from '@/features/shop/shopCatalog'
import { COIN_PICKUPS, COIN_PRICE, type CoinOffer, type MyCoinOrder } from '@/lib/apiTypes'
import { COIN_TONES } from './CoinBanner'
import { Coin3d } from './Coin3d'
import type { Coin } from './useCoin'
import { CAME, isReachable, leftWord, PICKUPS, stillNeeds, trackOf } from './words'

/** The name of a step. Focus goes to it when the step changes, because the button that was pressed is gone. */
function StepName({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  const name = useRef<HTMLHeadingElement>(null)
  useEffect(() => name.current?.focus({ preventScroll: true }), [])
  return <h2 ref={name} tabIndex={-1} aria-label={label} className={`wp4-step ${className ?? ''}`}>{children}</h2>
}

/** How much of one currency there is, and what is missing. Only what was earned by playing counts. */
function Part({ kind, offer, purse }: { kind: 'coins' | 'gems'; offer: CoinOffer; purse: number }) {
  const price = COIN_PRICE[kind]
  const have = offer.mine?.[kind] ?? 0
  const enough = have >= price
  const note = !offer.mine ? (kind === 'coins' ? 'monet' : 'gemów') : enough ? 'masz' : `brakuje ${money(price - have)}`
  return (
    <div className={enough ? 'okk' : ''}>
      <span aria-hidden className={`ic ${kind === 'coins' ? 'ic-coin' : 'ic-gem'}`} />
      <span className="gg-grow"><b>{money(price)}</b><span className="klbar"><u style={{ width: `${Math.min(100, Math.round((have / price) * 100))}%` }} /></span></span>
      <small>{note}{offer.mine && !enough && purse > have && <><br />liczy się {money(have)}</>}</small>
    </div>
  )
}

function About({ offer, prize, onOrder, onClose }: { offer: CoinOffer; prize: boolean; onOrder: () => void; onClose: () => void }) {
  const { coins, gems } = useAppState()
  const { state, left, total, mine } = offer
  const needs = stillNeeds(offer)
  return (
    <>
      <StepName>GorkaCoin</StepName>
      <p className="gtxt">Moneta, którą trzymasz w ręku: druk 3D, własny numer i kod QR z tyłu. Jest ich {total} i więcej nie będzie.</p>
      <div className="cbf">
        <div><b>36 mm</b><small>średnicy</small></div>
        <div><b>4 mm</b><small>grubości</small></div>
        <div><b>{left}</b><small>{leftWord(left)}</small></div>
      </div>
      <ul className="cbhow">
        <li><span aria-hidden className="ic ic-cart" />Zamawiasz tutaj, po jednej na osobę</li>
        <li><span aria-hidden className="ic i-chat" />Odzywamy się na Discordzie albo Instagramie</li>
        <li><span aria-hidden className="ic j-point" />Odbierasz ją w szkole, z ręki do ręki</li>
      </ul>
      {state === 'sell' && (
        <>
          <div className="cbpay"><Part kind="coins" offer={offer} purse={coins} /><Part kind="gems" offer={offer} purse={gems} /></div>
          <p className="cbrule">Liczą się monety i gemy z grania. Te z reklam wydasz na wszystko inne.</p>
        </>
      )}
      <div className="cta">
        {state !== 'sell' ? (
          prize
            ? <><BtnLink tone="y" href="/leaderboard?okres=miesiac">Ranking miesiąca</BtnLink><small>W sklepie już nie ma. Pierwsze miejsce w miesiącu dalej dostaje swoją.</small></>
            : <><Btn tone="y" data-sfx="none" onClick={onClose}>Zamknij</Btn><small>W sklepie już nie ma.</small></>
        ) : !mine ? (
          <><Btn onClick={() => openWhy('buy')}>Zaloguj się i zamów</Btn><small>Monety i gemy zbierasz na koncie</small></>
        ) : needs ? (
          <><BtnLink tone="y" href="/earn">Skąd wziąć więcej</BtnLink><small>Brakuje {amount(needs)}</small></>
        ) : (
          <><Btn onClick={onOrder}>Zamawiam</Btn><small>Zapłacisz dopiero w następnym kroku</small></>
        )}
      </div>
    </>
  )
}

/** Where to write and when to look for the player. For a new order it is also the one place that asks: it shows what will be paid and what stays. */
function Contact({ coin, order, onDone, onBack }: { coin: Coin; /** one that exists already: only the contact changes */ order: MyCoinOrder | null; onDone: () => void; onBack?: () => void }) {
  const { phone } = useLayout()
  const { coins, gems } = useAppState()
  const { form, error, busy } = coin
  const typing = {
    autoComplete: 'off', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, enterKeyHint: 'done', 'aria-describedby': 'wp4-miss',
    // "Gotowe" on the phone's keyboard puts it away. It never orders: that takes the green button.
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (phone && e.key === 'Enter') e.currentTarget.blur()
    },
  } as const
  return (
    <>
      <StepName>Jak Cię znaleźć?</StepName>
      <p className="gtxt">Wystarczy jedno. Zobaczy to tylko osoba, która wydaje monety.</p>
      <div className="twof">
        <label className="fl"><span>Discord</span><span className="field"><input {...typing} type="text" value={form.discord} maxLength={37} placeholder="nick na Discordzie" onChange={(e) => coin.write({ discord: e.target.value })} /></span></label>
        <label className="fl"><span>Instagram</span><span className="field"><i aria-hidden>@</i><input {...typing} type="text" value={form.instagram} maxLength={30} placeholder="nick" onChange={(e) => coin.write({ instagram: e.target.value.replace(/^\s*@/, '') })} /></span></label>
      </div>
      <div className="cbwhen">
        <span id="wp4-when">Kiedy najłatwiej Cię złapać</span>
        <div className="cbch" role="group" aria-labelledby="wp4-when">
          {COIN_PICKUPS.map((id) => <button key={id} type="button" className={form.pickup === id ? 'on' : ''} aria-pressed={form.pickup === id} onClick={() => coin.write({ pickup: id })}>{PICKUPS[id].name}</button>)}
        </div>
      </div>
      {!order && (
        <div className="cbsum">
          <div><small>Płacisz</small><b><span role="img" aria-label="monety" className="ic ic-coin" />{money(COIN_PRICE.coins)}</b><b><span role="img" aria-label="gemy" className="ic ic-gem" />{money(COIN_PRICE.gems)}</b></div>
          <div><small>Zostanie Ci</small><b><span role="img" aria-label="monety" className="ic ic-coin" />{money(Math.max(0, coins - COIN_PRICE.coins))}</b><b><span role="img" aria-label="gemy" className="ic ic-gem" />{money(Math.max(0, gems - COIN_PRICE.gems))}</b></div>
        </div>
      )}
      <p id="wp4-miss" className="codemsg wp4-miss" role="alert">{error}</p>
      <div className="cta">
        <Btn tone="l" data-sfx="none" off={busy} onClick={() => void (order ? coin.save(order.id) : coin.order()).then((ok) => ok && onDone())}>{order ? 'Zapisz' : 'Kupuję monetę'}</Btn>
        {onBack && <button type="button" className="lnk" onClick={onBack}>Wróć</button>}
      </div>
    </>
  )
}

function Ordered({ coin, order, onContact, onClose }: { coin: Coin; order: MyCoinOrder; onContact: () => void; onClose: () => void }) {
  const { phone } = useLayout()
  const mine = order.status === 'done'
  const { word, said } = mine ? { word: 'TWOJA!', said: 'Moneta jest Twoja' } : CAME[order.source]
  return (
    <>
      <StepName className="cbdone" label={said}><WordArt text={word} max={phone ? 40 : 54} width={phone ? 208 : 360} tones={COIN_TONES} step={32} /></StepName>
      <ol className="cbtr" aria-label="Co dalej">
        {trackOf(order).map((stop) => <li key={stop.name} className={stop.at} aria-current={stop.at === 'on' ? 'step' : undefined}><i aria-hidden /><span><b>{stop.name}</b><small>{stop.text}</small></span></li>)}
      </ol>
      <div className="cta">
        <Btn tone="y" data-sfx="none" onClick={onClose}>Super</Btn>
        {!mine && <button type="button" className="lnk" onClick={onContact}>Zmień kontakt</button>}
        {!mine && order.source === 'shop' && <button type="button" className="lnk" data-sfx="none" onClick={() => void coin.cancel(order).then((ok) => ok && onClose())}>Anuluj i oddaj monety</button>}
      </div>
    </>
  )
}

const STEPS = ['Moneta', 'Kontakt', 'Odbiór']

/** The coin up close: what it is, where to find the buyer, and what happens next. Goes into the `overlay` of the page. */
export function CoinBox({ coin, offer, prize, onClose }: { coin: Coin; offer: CoinOffer; prize: boolean; onClose: () => void }) {
  const { phone } = useLayout()
  const ref = useDialog(onClose)
  const inside = useRef<HTMLDivElement>(null)
  const [asking, setAsking] = useState(false)
  const { order } = offer
  const nowhere = !!order && order.status === 'new' && !isReachable(order)
  const step = asking || nowhere ? 2 : order ? 3 : 1

  // On a phone the coin takes the first third: the next step begins where its text does.
  const seen = useRef(step)
  useEffect(() => {
    if (seen.current === step) return
    seen.current = step
    inside.current?.scrollTo({ top: inside.current.querySelector<HTMLElement>('.cbxr')?.offsetTop ?? 0 })
  }, [step])

  return (
    <>
      <div className="shade" style={{ zIndex: 60 }} onClick={onClose} />
      <div ref={ref} className="cbx" role="dialog" aria-modal="true" aria-label="GorkaCoin">
        <div ref={inside} className="cbxc">
          <div className="cbxl">
            <span aria-hidden className="dprays" />
            <Coin3d number={order?.serial} />
            <span aria-hidden className="cbxh">{phone ? 'Obróć ją palcem' : 'Złap i obróć'}</span>
          </div>
          <div className="cbxr">
            <ol className="cbst" aria-label="Kroki">
              {STEPS.map((name, k) => <li key={name} className={k + 1 === step ? 'on' : k + 1 < step ? 'was' : ''} aria-current={k + 1 === step ? 'step' : undefined}><i>{k + 1}</i>{name}</li>)}
            </ol>
            {step === 1 && <About offer={offer} prize={prize} onOrder={() => setAsking(true)} onClose={onClose} />}
            {step === 2 && <Contact coin={coin} order={order} onDone={() => setAsking(false)} onBack={asking ? () => setAsking(false) : undefined} />}
            {step === 3 && order && (
              <Ordered
                coin={coin}
                order={order}
                onClose={onClose}
                onContact={() => {
                  coin.refill(order)
                  setAsking(true)
                }}
              />
            )}
          </div>
        </div>
        <button type="button" className="xbtn" aria-label="Zamknij" data-sfx="none" onClick={onClose}>X</button>
      </div>
    </>
  )
}
