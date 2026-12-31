'use client'

import { useState, type CSSProperties } from 'react'
import { PlayerName } from '@/components/player'
import { ProfileCover } from '@/components/redesign/ProfileCover'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import { Choice } from '@/features/versus/Choice'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import { getProfileCover, START_COVER } from '@/lib/redesign/profileCovers'

/** Who is in front of the mirror. */
export interface Me {
  username: string
  displayName: string
  avatarUrl: string | null
}

export type Place = 'profil' | 'ranking' | 'lobby' | 'czat'
const PLACES = [
  { value: 'profil', name: 'Profil', seen: 'na Twoim profilu' },
  { value: 'ranking', name: 'Ranking', seen: 'w rankingu' },
  { value: 'lobby', name: 'Lobby', seen: 'w lobby' },
  { value: 'czat', name: 'Czat', seen: 'na czacie' },
] as const

/** Fonts whose letters take more room than the usual ones, and how many times as much. */
const WIDE: Record<string, number> = {
  'Press Start 2P': 1.7, 'Rubik Mono One': 1.45, Monoton: 1.35, Orbitron: 1.35, Silkscreen: 1.3, Bungee: 1.25, Nunito: 1.12, 'Permanent Marker': 1.12, Cinzel: 1.1,
}

const Nick = ({ me, look, small }: { me: Me; look: PlayerCosmetics; small?: boolean }) => (
  // how many characters of the usual width: a long nick is drawn smaller, so that all of it can be seen
  <span className={`plate wp4-nick ${small ? 'sm' : ''}`} style={{ '--n': me.displayName.length * (WIDE[look.fontName ?? ''] ?? 1) } as CSSProperties}><PlayerName name={me.displayName} nameEffect={look.nameEffect} fontName={look.fontName} className="nk" /></span>
)

const Face = ({ me, look, size, small }: { me: Me; look: PlayerCosmetics; size: number; small?: boolean }) => (
  <span className={`fav ${small ? 'sm' : ''}`}><UserAvatar avatarUrl={me.avatarUrl} username={me.username} size={size} frameEffect={look.frameEffect} /></span>
)

function Tag({ look, small }: { look: PlayerCosmetics; small?: boolean }) {
  if (look.title) return <TitleBadge name={look.title.name} icon={look.title.icon} effect={look.title.effect} size={small ? 'sm' : 'md'} />
  return small ? null : <span className="tg tg-plain"><span>Bez tytułu</span></span>
}

/** The theme behind the player: its colours, and in a row or on a card its cover as well. */
function Ground({ look, cover }: { look: PlayerCosmetics; cover?: boolean }) {
  const { id } = getProfileCover(look.themeName)
  const themed = id !== START_COVER.id
  return <span className="th th-dark">{themed && <i className={`thbg thb-${id}`} />}{themed && cover && <i className={`cvs cv-${id}`} />}</span>
}

function Scene({ place, me, look, theme }: { place: Place; me: Me; look: PlayerCosmetics; theme: boolean }) {
  const { phone } = useLayout()
  switch (place) {
    case 'profil':
      return (
        <>
          <Ground look={look} />
          {theme && <ProfileCover theme={look.themeName} height={phone ? 176 : 200} style={{ top: 'auto', bottom: 0 }} />}
          <Face me={me} look={look} size={theme ? 52 : 78} />
          <span className="col"><Nick me={me} look={look} /><span className="slip wp4-slip"><Tag look={look} /></span></span>
        </>
      )
    case 'ranking':
      return (
        <>
          <Ground look={{ ...look, themeName: null }} />
          <span className="pvrows">
            <span className="pvr"><i>11</i><span className="rav av-2" /><b>miki_pl</b><em>24 310</em></span>
            <span className="pvr me">
              <Ground look={look} cover />
              <i>12</i><Face me={me} look={look} size={34} small />
              <span className="pvn"><Nick me={me} look={look} small /><Tag look={look} small /></span>
              <em>23 870</em>
            </span>
            <span className="pvr"><i>13</i><span className="rav av-5" /><b>Kuba_Gra</b><em>23 105</em></span>
          </span>
        </>
      )
    case 'lobby':
      return (
        <>
          <Ground look={{ ...look, themeName: null }} />
          <span className="pvghost"><span className="rav av-1" /></span>
          <span className="pvlob"><Ground look={look} cover /><Face me={me} look={look} size={43} /><Nick me={me} look={look} small /><Tag look={look} small /><span className="pvrd">Gotowy</span></span>
          <span className="pvghost"><span className="rav av-3" /></span>
        </>
      )
    case 'czat':
      return (
        <>
          <Ground look={{ ...look, themeName: null }} />
          <span className="pvchat">
            <span className="msg"><span className="rav av-1" /><span className="bub"><small>zuzka.exe</small>ktoś widział salę 12?</span></span>
            <span className="msg mine"><Face me={me} look={look} size={29} small /><span className="bub"><Nick me={me} look={look} small /><span className="pvsay">drugie piętro, obok WC</span></span></span>
          </span>
        </>
      )
  }
}

/** "KUPIONE!" over the picture, for as long as the till rings. */
export function Stamp({ word }: { word: string | null }) {
  const { phone } = useLayout()
  return word && <span aria-hidden className="got"><WordArt text={word} max={phone ? 46 : 42} width={phone ? 300 : 250} tones={['c1', 'c0', 'c0', 'c3']} step={35} /></span>
}

/**
 * The player with something new on, in the four places where others will see it: their profile, a row of the ranking, a card in a lobby and a
 * line of chat. Drawn by the same renderers as those places.
 */
export function Fitting({ me, now, then, theme, stamp }: {
  me: Me
  /** what they wear today, and what they would wear */
  now: PlayerCosmetics
  then: PlayerCosmetics
  /** a theme is being tried on: the profile shows its whole cover */
  theme: boolean
  stamp: string | null
}) {
  const [place, setPlace] = useState<Place>('profil')
  const [before, setBefore] = useState(false)
  const look = before ? now : then
  const full = theme && place === 'profil'
  return (
    <>
      <Choice cls="seg sf" label="Gdzie to widać" options={PLACES} value={place} onPick={setPlace} />
      <div className={`wp4-room ${full ? 'wp4-tall' : ''}`}>
        <div className={`look ${full ? 'lkt' : ''}`} role="img" aria-label={`Podgląd ${PLACES.find((p) => p.value === place)?.seen}: ${before ? 'tak wyglądasz teraz' : 'tak będziesz wyglądać'}`}>
          <Scene place={place} me={me} look={look} theme={full} />
          <Stamp word={stamp} />
        </div>
        {now !== then && !stamp && <button type="button" className={`wp4-cmp ${before ? 'on' : ''}`} onClick={() => setBefore(!before)}>{before ? 'Z tym' : 'Teraz'}</button>}
      </div>
    </>
  )
}
