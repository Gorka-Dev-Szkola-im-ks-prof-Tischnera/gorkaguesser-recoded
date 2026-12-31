'use client'

import { money } from '@/components/redesign/Island'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { amount } from '@/features/shop/shopCatalog'
import { COIN_PRICE, type CoinOffer } from '@/lib/apiTypes'
import { Coin3d } from './Coin3d'
import { isReachable, leftWord, stillNeeds } from './words'

export const COIN_TONES = ['c1', 'c0', 'c0', 'c3']

/** What stands under the price, and what the button says. */
function saying(offer: CoinOffer, guest: boolean, prize: boolean): { line: string; button: string; tone: 'y' | 'l' } {
  const { state, order } = offer
  if (state === 'wait' && order) {
    return isReachable(order)
      ? { line: `${order.source === 'shop' ? 'Zamówiona' : 'Czeka na Ciebie'}. Odezwiemy się i umówimy odbiór w szkole.`, button: 'Co z moją monetą', tone: 'l' }
      : { line: 'Czeka na Ciebie! Napisz tylko, jak Cię znaleźć.', button: 'Zostaw kontakt', tone: 'l' }
  }
  if (state === 'have') return { line: order?.serial ? `Masz ją. Numer ${order.serial} jest Twój.` : 'Masz ją.', button: 'Zobacz', tone: 'y' }
  if (state === 'out') return { line: 'Sklepowe rozeszły się co do jednej.', button: prize ? 'Skąd jeszcze' : 'Zobacz', tone: 'y' }
  if (guest) return { line: 'Jedna na osobę, do kupienia na koncie.', button: 'Zobacz', tone: 'y' }
  const needs = stillNeeds(offer)
  return needs ? { line: `Brakuje Ci ${amount(needs)}.`, button: 'Zobacz', tone: 'y' } : { line: 'Stać Cię. Jedna na osobę.', button: 'Zamów', tone: 'y' }
}

/** The real coin at the top of the shop. */
export function CoinBanner({ offer, guest, prize, covered, onOpen }: { offer: CoinOffer; guest: boolean; prize: boolean; /** its box is open over it */ covered: boolean; onOpen: () => void }) {
  const { phone } = useLayout()
  const { line, button, tone } = saying(offer, guest, prize)
  const enough = (kind: 'coins' | 'gems') => ((offer.mine?.[kind] ?? 0) >= COIN_PRICE[kind] ? 'okk' : 'nok')
  return (
    <section className={`gcb gc-${offer.state}`} aria-label="GorkaCoin, prawdziwa moneta">
      <div className="gcbc">
        <span aria-hidden className="dprays" />
        <Coin3d number={offer.order?.serial} still={covered} />
        <div className="gcbt">
          <span className="gctag">{phone ? 'Do ręki, w szkole' : 'Prawdziwa · odbiór w szkole'}</span>
          <h2 aria-label="GorkaCoin"><WordArt className="sm" text="GORKACOIN" max={phone ? 40 : 54} width={phone ? 208 : 360} tones={COIN_TONES} step={32} enter="" /></h2>
          {offer.state === 'sell' && (
            <div className="gcp">
              <span className={guest ? 'okk' : enough('coins')}><span role="img" aria-label="monety" className="ic ic-coin" />{money(COIN_PRICE.coins)}</span>
              <i>+</i>
              <span className={guest ? 'okk' : enough('gems')}><span role="img" aria-label="gemy" className="ic ic-gem" />{money(COIN_PRICE.gems)}</span>
            </div>
          )}
          <p>{line}</p>
          <Btn tone={tone} data-sfx="open" onClick={onOpen}>{button}</Btn>
        </div>
        <span className="gcl"><b>{offer.left}</b><small>{leftWord(offer.left)}</small></span>
      </div>
    </section>
  )
}
