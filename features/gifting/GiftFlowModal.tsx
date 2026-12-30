'use client'

import { useEffect, useRef, useState } from 'react'
import { ItemArt } from '@/components/ItemArt'
import { PlayerName, PlayerTag } from '@/components/player'
import { money } from '@/components/redesign/Island'
import { Btn, BtnLink, Sheet } from '@/components/redesign/ui'
import { WordArt } from '@/components/redesign/WordArt'
import { UserAvatar } from '@/components/UserAvatar'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { ask } from '@/features/loot/ask'
import { whatItIs } from '@/features/loot/words'
import { sfx } from '@/lib/redesign/sfx'
import type { GiftItem, GiftRecipient, GiftResult } from './types'

/** The answer of GET /api/gifts/recipients: today's price, and every friend with the reason why not, if there is one. */
interface Friends {
  recipients: GiftRecipient[]
  price: number
  currency: string
  salePercent: number
}

/** From this many friends on there is a field to look for one. */
const SEARCH_FROM = 7

/**
 * Giving somebody a thing from the shop: for whom, sure?, sent. With `recipient` (a wish on somebody's profile) it starts at the second step.
 * Price and friends come from the same rules that POST /api/gifts checks (lib/gifting.ts), so whoever can be picked here can get it.
 * Put it in `overlay` of the page.
 */
export default function GiftFlowModal({ item, recipient = null, onClose, onGifted }: {
  item: GiftItem
  recipient?: GiftRecipient | null
  onClose: () => void
  onGifted?: (result: GiftResult) => void
}) {
  const app = useAppState()
  const [step, setStep] = useState<'who' | 'sure' | 'sent'>(recipient ? 'sure' : 'who')
  const [picked, setPicked] = useState(recipient)
  const [friends, setFriends] = useState<Friends | { error: string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let here = true
    void ask<Friends>(`/api/gifts/recipients?itemId=${item.id}`).then((answer) => {
      if (here) setFriends(answer.ok ? answer.data : { error: answer.error })
    })
    return () => {
      here = false
    }
  }, [item.id, attempt])

  const data = friends && !('error' in friends) ? friends : null
  const failed = friends && 'error' in friends ? friends.error : null
  const many = !!data && data.recipients.length >= SEARCH_FROM
  // what the page knew about this friend may be old: the fresh list decides
  const pal = data?.recipients.find((r) => r.id === picked?.id) ?? picked
  const price = data?.price ?? item.price
  const inCoins = (data?.currency ?? item.currency) === 'coins'
  const held = inCoins ? app.coins : app.gems
  const coin = <span aria-hidden className={`ic ${inCoins ? 'ic-coin' : 'ic-gem'} wp3-coin`} />
  const what = inCoins ? 'monet' : 'gemów'

  const move = (to: 'who' | 'sure', who: GiftRecipient | null) => {
    setPicked(who)
    setError(null)
    setStep(to)
    // the button that was pressed goes away with its step
    requestAnimationFrame(() => title.current?.focus())
  }

  const send = async () => {
    if (!pal || busy) return
    setBusy(true)
    setError(null)
    const answer = await ask<{ gift: GiftResult }>('/api/gifts', { receiverId: pal.id, itemId: item.id })
    setBusy(false)
    if (!answer.ok) {
      sfx.play('nope')
      return setError(answer.error)
    }
    const { gift } = answer.data
    app.bump(gift.spent.currency === 'coins' ? { coins: -gift.spent.amount } : { gems: -gift.spent.amount })
    void app.sync()
    sfx.play('gift')
    setStep('sent')
    onGifted?.(gift)
  }

  const retry = failed && (
    <>
      <p className="gtxt" role="alert">{failed}</p>
      <Btn tone="y" onClick={() => { setFriends(null); setAttempt(attempt + 1) }}>Spróbuj jeszcze raz</Btn>
    </>
  )

  return (
    <Sheet name="Prezent" note={item.name} onClose={onClose} width={480}>
      <div className={`gift wp3-give r-${item.rarity ?? 'common'}`}>
        {step !== 'sent' && (
          <div className="wp3-what">
            <ItemArt item={item} size={64} />
            <span className="gg-grow">
              <span className="rtape">{whatItIs(item.category, item.rarity)}</span>
              <span className="wp3-price">
                {coin}<b>{money(price)}</b>
                {data && data.salePercent > 0 && <><s><span className="sr-only">zamiast </span>{money(item.originalPrice ?? item.price)}</s><i>-{data.salePercent}%</i></>}
              </span>
            </span>
          </div>
        )}

        {step === 'who' && (
          <>
            <h2 ref={title} tabIndex={-1}>Dla kogo?</h2>
            {retry}
            {!friends && <p className="gtxt" role="status">Wczytuję znajomych...</p>}
            {data?.recipients.length === 0 && (
              <>
                <p className="gtxt">Nie masz jeszcze znajomych, a prezenty wysyła się tylko im.</p>
                <BtnLink tone="y" href="/znajomi">Znajdź znajomych</BtnLink>
              </>
            )}
            {many && (
              <label className="field">
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Szukaj znajomego" aria-label="Szukaj znajomego" autoComplete="off" spellCheck={false} />
              </label>
            )}
            {data && data.recipients.length > 0 && <div className={many ? 'wp3-found' : undefined}><FriendList friends={data.recipients} search={search} onPick={(who) => move('sure', who)} /></div>}
          </>
        )}

        {step === 'sure' && pal && (
          <>
            <h2 ref={title} tabIndex={-1}>Wysłać prezent?</h2>
            <div className="gsum">
              <small>Dla</small><b><PlayerName name={pal.displayName} nameEffect={pal.cosmetics?.nameEffect} fontName={pal.cosmetics?.fontName} /></b>
              <small>Koszt</small><b>{money(price)} {what}</b>
              <small>Twoje środki</small><b>{money(held)} {what}</b>
              <small>Saldo po prezencie</small><b>{held < price ? 'Za mało na ten prezent' : `${money(held - price)} ${what}`}</b>
            </div>
            {pal.giftable === false
              ? <p className="gtxt" role="alert">{whyNot(pal)}. Wybierz kogoś innego.</p>
              : pal.wishlisted && <p className="gtxt">Ma to na liście życzeń, więc trafisz w dziesiątkę.</p>}
            {retry}
            {error && <p className="wp3-bad" role="alert">{error}</p>}
            {!failed && (
              <div className="cta">
                {pal.giftable !== false && (held < price
                  ? <span className="btnw"><span className="btn off" role="note">Brakuje{coin}{money(price - held)}</span></span>
                  : <Btn off={!data} disabled={!data} aria-busy={busy} onClick={() => void send()}>{busy ? 'Wysyłam...' : 'Wyślij prezent'}</Btn>)}
                <button type="button" className="lnk" onClick={() => (recipient ? onClose() : move('who', null))}>{recipient ? 'Zostaw' : 'Zmień odbiorcę'}</button>
              </div>
            )}
          </>
        )}

        {step === 'sent' && pal && (
          <>
            <div className="look rcbg wp3-sent"><WordArt text="WYSŁANE!" max={48} width={280} step={35} tones={['c1', 'c0', 'c0', 'c3']} /></div>
            <p className="gtxt" role="status">Prezent wysłany. {pal.displayName} zobaczy go w powiadomieniach.</p>
            <Btn tone="y" autoFocus onClick={onClose}>Gotowe</Btn>
          </>
        )}
      </div>
    </Sheet>
  )
}

/** "Już ma", "Za wysokie wymagania: Poziom 20" */
function whyNot({ blockBadge, missing }: GiftRecipient) {
  const said = blockBadge ? blockBadge[0] + blockBadge.slice(1).toLocaleLowerCase('pl') : 'Nie można mu tego podarować'
  return missing?.length ? `${said}: ${missing.join(', ')}` : said
}

/** Wishes first, then everybody who can have it, then the rest with the reason: the order of the server. */
function FriendList({ friends, search, onPick }: { friends: GiftRecipient[]; search: string; onPick: (who: GiftRecipient) => void }) {
  const q = search.trim().toLocaleLowerCase('pl')
  const shown = friends.filter((r) => `${r.displayName} ${r.username}`.toLocaleLowerCase('pl').includes(q))
  if (!shown.length) return <p className="gtxt" role="status">Nikt taki. Sprawdź pisownię.</p>
  return (
    <ul className="glist" aria-label="Znajomi">
      {shown.map((r) => {
        const facts = [r.displayName !== r.username && `@${r.username}`, r.giftable === false ? whyNot(r) : r.wishlisted ? 'Ma to na liście życzeń' : r.level && `Poziom ${r.level}`, r.isOnline && 'Online']
        const row = (
          <>
            <UserAvatar avatarUrl={r.avatarUrl} username={r.username} size={36} frameEffect={r.cosmetics?.frameEffect} />
            <span className="gg-grow">
              <b><PlayerName name={r.displayName} nameEffect={r.cosmetics?.nameEffect} fontName={r.cosmetics?.fontName} /></b>
              <small>{facts.filter(Boolean).join(' · ')}</small>
            </span>
            <PlayerTag title={r.cosmetics?.title} className="wp3-tag" />
          </>
        )
        return <li key={r.id}>{r.giftable === false ? <div className="gp wp3-not">{row}</div> : <button type="button" className="gp" onClick={() => onPick(r)}>{row}</button>}</li>
      })}
    </ul>
  )
}
