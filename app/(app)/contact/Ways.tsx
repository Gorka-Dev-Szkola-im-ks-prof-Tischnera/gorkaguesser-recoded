'use client'

import type { CSSProperties } from 'react'
import { say } from '@/components/redesign/app/say'
import { CONTACT_MAIL, DISCORD } from '@/components/site/pages'

const colour = (c: string) => ({ '--c': c }) as CSSProperties

/** The other two ways to reach us: next to the page on a computer, above it on a phone. */
export function Ways() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_MAIL)
      say('Adres skopiowany', { sound: 'copy' })
    } catch {
      say(`Nie udało się skopiować. Adres to ${CONTACT_MAIL}`, { bad: true })
    }
  }
  const [name, host] = CONTACT_MAIL.split('@')
  return (
    <div className="gtw wp12-ways">
      <a className="gct" href={DISCORD} target="_blank" rel="noopener noreferrer" style={colour('#22c9e0')}>
        <span aria-hidden className="ic i-chat" />
        <b>Discord</b>
        <small>Tu najszybciej nas złapiesz<span className="sr-only"> (otwiera się w nowej karcie)</span></small>
      </a>
      <button type="button" className="gct" data-sfx="none" onClick={copy} style={colour('#ffd02e')}>
        <span aria-hidden className="ic j-point" />
        <b>E-mail</b>
        <small>{name}@<wbr />{host}</small>
        <small>Kliknij, żeby skopiować</small>
      </button>
    </div>
  )
}
