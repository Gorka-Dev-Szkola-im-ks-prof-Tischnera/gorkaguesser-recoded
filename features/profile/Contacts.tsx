'use client'

import { say } from '@/components/redesign/app/say'

/** Where to write to a player: Instagram opens, a Discord nick is copied, because there is no address for one. */
export function Contacts({ instagram, discord }: { instagram: string; discord: string }) {
  const handle = instagram.replace(/^@/, '').trim()
  if (!handle && !discord) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(discord)
      say(`Skopiowano: ${discord}`, { sound: 'copy' })
    } catch {
      say('Nie udało się skopiować. Przytrzymaj nick i skopiuj go ręcznie.', { bad: true })
    }
  }
  return (
    <ul className="wp6-contacts">
      {handle && <li><a href={`https://instagram.com/${encodeURIComponent(handle)}`} target="_blank" rel="noopener noreferrer"><small>Instagram</small>@{handle}<span className="sr-only"> (otwiera się w nowej karcie)</span></a></li>}
      {discord && <li><button type="button" onClick={() => void copy()}><small>Discord</small>{discord}<span className="sr-only"> (kopiuj nick)</span></button></li>}
    </ul>
  )
}
