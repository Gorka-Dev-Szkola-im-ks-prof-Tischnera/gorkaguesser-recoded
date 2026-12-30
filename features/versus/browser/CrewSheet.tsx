'use client'

import { useEffect, useState } from 'react'
import { QrCode } from '@/app/(app)/znajomi/QrCode'
import { usePlayer } from '@/components/redesign/app/player'
import { Btn, BtnLink, Sheet } from '@/components/redesign/ui'
import { plural } from '@/lib/mapCoverage'
import { copyText } from '../copyText'

/** The parts of GET /api/referrals this sheet needs. */
interface Referral {
  referralCode: string
  rewardPerReferral: { coins: number; gems: number }
  qualifyRequirements: { games: number; playtimeMs: number }
}

/** The link that brings a new person into the game, with the thank-you both get. */
export function CrewSheet({ onClose }: { onClose: () => void }) {
  const me = usePlayer()
  const [program, setProgram] = useState<Referral | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/referrals')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Referral | null) => { if (alive) setProgram(d) })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  const code = program?.referralCode ?? me?.username
  if (!code) return null
  const link = `${window.location.origin}/register/referral/${encodeURIComponent(code)}`

  return (
    <Sheet name="Zawołaj ekipę" note="Twój link polecający" onClose={onClose} width={560} footer={<><BtnLink tone="c" small href="/znajomi?tab=zapros">Program poleceń</BtnLink><Btn tone="y" data-sfx="none" onClick={() => copyText(link, 'Link skopiowany, wrzuć go ekipie')}>Skopiuj link</Btn></>}>
      <div className="wp7-wide wp7-qr">
        <QrCode value={link} size={160} label="Kod QR z Twoim linkiem polecającym" />
        <p>Wyślij link albo pokaż kod.{program && ` Gdy ktoś założy z niego konto i zagra ${program.qualifyRequirements.games} ${plural(program.qualifyRequirements.games, 'grę', 'gry', 'gier')} albo ${Math.round(program.qualifyRequirements.playtimeMs / 60_000)} minut, dostajecie po ${program.rewardPerReferral.coins} monet i ${program.rewardPerReferral.gems} diamentów.`}</p>
      </div>
      <span className="wp7-link wp7-wide">{link}</span>
    </Sheet>
  )
}
