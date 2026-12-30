'use client'

import { ItemArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { money } from '@/components/redesign/Island'
import { Btn, Sheet } from '@/components/redesign/ui'
import { passXpToReach } from '@/lib/seasonPass'
import { rarityOf } from './LevelRow'
import type { Offer } from './offer'
import type { PassReward } from './types'
import { goesTo, kindOf, nameOf, postOf } from './words'

/** What lies on one level: the thing up close, what it is, and what can be done with it now. Rows that wait to be taken do not open this. */
export function LevelSheet({ level, reward: r, points, offer, onClose }: {
  level: number
  /** null while the season has nothing for this level yet */
  reward: PassReward | null
  /** the player's points this season */
  points: number
  /** put it on, drink it, open it: for a thing that is in the backpack */
  offer: Offer | null
  onClose: () => void
}) {
  const me = usePlayer()
  const lack = passXpToReach(level) - points
  const post = postOf(level)
  return (
    <Sheet
      name={`Poziom ${level}`}
      note={post ?? undefined}
      width={460}
      onClose={onClose}
      footer={offer && (
        <>
          <small>{r?.item?.chestTierKey ? 'Leży w plecaku, zamknięta.' : 'Leży w Twoim plecaku.'}</small>
          <Btn
            tone="y"
            onClick={() => {
              onClose()
              offer.run()
            }}
          >
            {offer.word}
          </Btn>
        </>
      )}
    >
      <div className={`wp5-thing ${rarityOf(r)}`}>
        {r?.item ? <ItemArt item={r.item} size={150} className="wp5-art" me={me} /> : <span aria-hidden className="wp5-art"><span className={`ic thing ${r?.type === 'coins' ? 'ic-coin' : r?.type === 'gems' ? 'ic-gem' : 'a-gift'}`} /></span>}
        {r ? (
          <>
            <b>{nameOf(r)}</b>
            <small>{kindOf(r)}</small>
            {r.description && <p>{r.description}</p>}
            {!r.claimed && <p>{goesTo(r)}</p>}
            {lack > 0 && <p>Każdy XP z gry to też punkt karnetu.</p>}
          </>
        ) : (
          <>
            <b>Nagroda w drodze</b>
            <p>Nagrodę za ten poziom ogłosimy wkrótce.</p>
          </>
        )}
        <span className={`tp ${r?.claimed ? 'wp5-ok' : ''}`}>{r?.claimed ? (r.worn ? 'Masz to na sobie' : 'Odebrane') : lack > 0 ? `Jeszcze ${money(lack)} pkt` : 'Wkrótce'}</span>
      </div>
    </Sheet>
  )
}
