'use client'

import { useState } from 'react'
import { openWhy } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import { Btn, BtnLink, Section, Sheet } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { count } from '@/features/people/words'
import type { ProfileWish, PublicProfileAnswer } from '@/lib/profileSocialTypes'
import { WishTile } from './Wishes'

/** The rest opens in place. */
const SHOWN = { phone: 4, computer: 8 }

interface WishesOf {
  who: PublicProfileAnswer
  /** opens the gift dialog for one of them */
  onGive: (wish: ProfileWish) => void
}

/** What somebody wishes for. Only a friend can give it; whether the server would let this one through is known before the button is there. */
function Tiles({ who, onGive, most }: WishesOf & { most: number }) {
  const friend = who.social.relation === 'friends'
  return (
    <ul className="wp6-wishes" id="wp6-wishes">
      {who.wishlist.slice(0, most).map((wish) => (
        <WishTile key={wish.id} item={wish} me={who} note={friend && !wish.giftable ? (wish.blockBadge ?? 'Niedostępne') : null}>
          {wish.ownedByViewer && <small>Masz to też</small>}
          {friend && wish.giftable && <Btn tone="y" small aria-label={`Podaruj: ${wish.name}`} onClick={() => onGive(wish)}>Podaruj</Btn>}
        </WishTile>
      ))}
    </ul>
  )
}

/** The wish list on somebody's profile. */
export function TheirWishes({ who, onGive }: WishesOf) {
  const { phone } = useLayout()
  const player = usePlayer()
  const [all, setAll] = useState(false)
  const total = who.wishlist.length
  const most = phone ? SHOWN.phone : SHOWN.computer
  return (
    <section aria-label="Lista życzeń">
      <Section name="Lista życzeń" note={total > 0 ? count(total, 'rzecz', 'rzeczy', 'rzeczy') : undefined} />
      {total === 0 ? <p className="wp6-none wp6-in">Pusta. Ten gracz niczego sobie jeszcze nie życzy.</p> : <Tiles who={who} onGive={onGive} most={all ? total : most} />}
      {total > most && <p className="wp6-foot"><Btn tone="c" small aria-expanded={all} aria-controls="wp6-wishes" onClick={() => setAll(!all)}>{all ? 'Pokaż mniej' : `Pokaż wszystko: ${total}`}</Btn></p>}
      {total > 0 && !player && <p className="wp6-none wp6-in">Prezenty daje się z konta. <button type="button" className="lnk" onClick={() => openWhy('buy')}>Zaloguj się</button></p>}
      {total > 0 && player && who.social.relation !== 'friends' && <p className="wp6-none wp6-in">Prezenty dajesz tylko znajomym.</p>}
    </section>
  )
}

/** "Podaruj" at the top: their wishes at hand, and the way to the shop for everything else. */
export function GiftSheet({ who, name, onGive, onClose }: WishesOf & { name: string; onClose: () => void }) {
  const friend = who.social.relation === 'friends'
  const total = who.wishlist.length
  return (
    <Sheet name="Prezent" note={`Dla: ${name}`} width={620} onClose={onClose} footer={friend && <><small>W sklepie przy każdej rzeczy jest „Podaruj”.</small><BtnLink tone="y" href="/shop">Do sklepu</BtnLink></>}>
      {!friend && <p className="gtxt">Prezenty dajesz tylko znajomym. Najpierw dodajcie się do ekipy.</p>}
      {friend && total === 0 && <p className="gtxt">{name} niczego sobie jeszcze nie życzy, więc wybierz coś w sklepie.</p>}
      {friend && total > 0 && <><p className="gtxt">Z listy życzeń:</p><Tiles who={who} onGive={onGive} most={total} /></>}
    </Sheet>
  )
}
