'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { QrCode } from '@/app/(app)/znajomi/QrCode'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { InviteRewards } from '@/features/pass/InviteRewards'
import { sfx } from '@/lib/redesign/sfx'
import { many } from '../words'

interface Offer {
  referralCode: string
  rewardPerReferral: { coins: number; gems: number }
  qualifyRequirements: { games: number; playtimeMs: number }
}

const never = () => () => {}
/** What only the browser knows: the address it is on (a test server hands out its own links) and whether it has a share sheet. */
const useOrigin = () => useSyncExternalStore(never, () => window.location.origin, () => '')
const useCanShare = () => useSyncExternalStore(never, () => typeof navigator.share === 'function', () => false)

/** The player's own link: as a QR code, to copy and to share, what both get for it, and who has come. */
export function InvitePanel({ onBig }: { /** shows the code big enough to be read from across a desk */ onBig: (url: string) => void }) {
  const [offer, setOffer] = useState<Offer | null>(null)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(false)
  const origin = useOrigin()
  const canShare = useCanShare()
  const link = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/referrals')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Offer) => alive && setOffer(d))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [])

  if (failed) return <div className="invite"><h2>Ściągnij ekipę</h2><p role="alert">Nie udało się wczytać Twojego linku. Odśwież stronę.</p></div>
  const url = offer && origin ? `${origin}/register/referral/${encodeURIComponent(offer.referralCode)}` : ''

  const copy = async (text?: string) => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      sfx.play('copy')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
      if (text) say(text, { sound: null })
    } catch {
      // no clipboard (http, a locked browser): the link is selected, a long press copies it
      if (link.current) window.getSelection()?.selectAllChildren(link.current)
      say('Link zaznaczony. Przytrzymaj i skopiuj.')
    }
  }
  const share = async () => {
    if (!url) return
    if (!canShare) return copy('Link skopiowany. Wklej go komuś.')
    try {
      await navigator.share({ title: 'GórkaGuesser', text: 'Zgadnij, gdzie w szkole zrobiono zdjęcie', url })
    } catch (err) {
      // closing the sheet is not a fault, anything else ends as a copied link
      if ((err as { name?: string } | null)?.name !== 'AbortError') void copy('Link skopiowany. Wklej go komuś.')
    }
  }
  const games = offer?.qualifyRequirements.games ?? 0
  const hours = Math.round((offer?.qualifyRequirements.playtimeMs ?? 0) / 3_600_000)
  return (
    <div className="invite wp9-invite">
      <h2>Ściągnij ekipę</h2>
      <div className="finv">
        <button type="button" className="qr" aria-label="Pokaż duży kod QR" aria-haspopup="dialog" onClick={() => url && onBig(url)}>{url && <QrCode value={url} size={110} label="Kod QR z Twoim linkiem" />}</button>
        <ol>
          <li><i>1</i>Pokaż kod albo wyślij link</li>
          <li><i>2</i>Zakłada konto i od razu prosi Cię o dołączenie do ekipy</li>
          <li><i>3</i>{offer ? `Gra ${games} razy albo ${hours === 1 ? 'godzinę' : `${hours} ${many(hours, 'godzinę', 'godziny', 'godzin')}`}, a Wy zgarniacie nagrodę` : 'Gra, a Wy zgarniacie nagrodę'}</li>
        </ol>
      </div>
      <div className="linkbox"><span ref={link}>{url ? url.replace(/^https?:\/\//, '') : 'Wczytuję link…'}</span><Btn tone="y" small data-sfx="none" off={!url} style={{ minWidth: 104 }} onClick={() => void copy()}>{copied ? 'Skopiowano!' : 'Kopiuj link'}</Btn></div>
      <Btn tone="cy" data-sfx="none" off={!url} wrap={{ display: 'flex', width: '100%' }} style={{ width: '100%' }} onClick={() => void share()}>Udostępnij</Btn>
      {offer && <div className="fprize"><b>Dla obojga:</b><span><span role="img" aria-label="Monety" className="ic ic-coin" />{offer.rewardPerReferral.coins}</span><span><span role="img" aria-label="Gemy" className="ic ic-gem" />{offer.rewardPerReferral.gems}</span></div>}
      <InviteRewards />
    </div>
  )
}
