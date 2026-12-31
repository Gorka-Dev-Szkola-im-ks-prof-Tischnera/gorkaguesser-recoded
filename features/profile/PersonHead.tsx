'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { PlayerTag } from '@/components/player/PlayerTag'
import { useLayout } from '@/components/redesign/useLayout'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import { Portrait } from './Portrait'
import { ProfileName } from './ProfileName'

/** Who a profile belongs to: what the shell, the first HTML and both profile answers know about a player. */
export interface Person {
  username: string
  displayName: string | null
  avatarUrl: string | null
  level: number
  cosmetics: PlayerCosmetics
  isAdmin: boolean
  isModerator: boolean
  schoolAccount: boolean
  /** "2B" */
  schoolClass: string | null
}

/** Month and year somebody signed up, "09.2025". The same on the server and in the browser. */
export const since = (iso: string) => `${iso.slice(5, 7)}.${iso.slice(0, 4)}`

/** The avatar in its frame, the name as its owner wears it, and the badges under it. */
export function PersonHead({ who, line, lineClass = '', onBrush }: {
  who: Person
  /** the black tape: nick and since when, or whether they are playing now */
  line: ReactNode
  /** `pres on` and friends put a coloured dot in front of it */
  lineClass?: string
  /** your own: opens photo and cover */
  onBrush?: () => void
}) {
  const { phone } = useLayout()
  const { frameEffect, nameEffect, fontName, title } = who.cosmetics
  const name = who.displayName || who.username
  const label = <ProfileName name={name} nameEffect={nameEffect} fontName={fontName} phone={phone} />
  const tape = line && (
    <div className="stks" style={{ rotate: phone ? '1deg' : '2deg', flex: 'none' }}>
      <span className={`tp ${lineClass}`} style={phone ? { fontSize: 12, padding: '6px 10px 3px' } : { fontSize: 14, padding: '7px 13px 4px' }}>{line}</span>
    </div>
  )
  const badges = (
    <div className="pmeta">
      {title && <span className="tagw"><PlayerTag title={title} size="md" /></span>}
      <span className="badge">LVL {who.level}</span>
      {who.isAdmin ? <span className="badge role">Admin</span> : who.isModerator && <span className="badge role">Mod</span>}
      {who.schoolClass && (
        <Link className="badge kl wp6-kl" href={`/klasy/${encodeURIComponent(who.schoolClass.toLowerCase())}`} aria-label={`Klasa ${who.schoolClass}. Zobacz tę klasę`} style={{ textDecoration: 'none' }}>Klasa {who.schoolClass}</Link>
      )}
      {who.schoolAccount && (
        <span className="badge api" role="img" aria-label="Konto połączone z GorkaAPI"><span aria-hidden className="ic ic-check" style={{ width: 15, height: 15 }} />GorkaAPI</span>
      )}
    </div>
  )

  return (
    <>
      <div className="havw">
        <Portrait avatarUrl={who.avatarUrl} username={who.username} frameEffect={frameEffect} size={phone ? 112 : 116} label={`Awatar gracza ${name}`} className="hin-a" />
        {onBrush && (
          <span className="camw"><button type="button" className="camb" aria-label="Zmień zdjęcie i cover" onClick={onBrush}><span aria-hidden className="ic ic-brush" style={{ width: 30, height: 30 }} /></button></span>
        )}
      </div>
      {phone ? (
        <div className="idn">{label}{badges}{tape}</div>
      ) : (
        <div className="wp6-idc">
          <div className="wp6-idr">{label}{tape}</div>
          {badges}
        </div>
      )}
    </>
  )
}
