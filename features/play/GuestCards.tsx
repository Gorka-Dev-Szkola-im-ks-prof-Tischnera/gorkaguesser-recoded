'use client'

import Link from 'next/link'
import { useState, type RefObject } from 'react'
import { openWhy, rollGuestNick, setGuestNick, useGuestNick } from '@/components/redesign/app/guest'
import { CODE_LENGTH } from './room'
import type { RoomState } from './useRoomCode'
import { letGo } from './usePlay'

/** The guest's nick: typed, or drawn with the dice. Kept in this browser. */
export function NickField() {
  const { typed, shown } = useGuestNick()
  const [rolls, setRolls] = useState(0)
  return (
    <div className="gnick">
      <span aria-hidden className="ic j-ghost" />
      <label className="gg-grow">
        <small>Twój nick</small>
        <input
          type="text"
          value={typed}
          onChange={(e) => setGuestNick(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          maxLength={16}
          placeholder={shown}
          autoComplete="nickname"
          enterKeyHint="done"
          spellCheck={false}
        />
      </label>
      <button type="button" className={`gdice ${rolls ? (rolls % 2 ? 'ra' : 'rb') : ''}`} aria-label="Wylosuj nick" onClick={(e) => { letGo(e); rollGuestNick(); setRolls(rolls + 1) }}><span aria-hidden className="ic j-dice" /></button>
    </div>
  )
}

/** What is known about the room, in words: the colour of the boxes says it too, but not alone. It has one line, so a long nick gives way to the rest. */
export function RoomLine({ room, shy }: { room: RoomState; shy: boolean }) {
  const line = (text: string, host?: string) => <p id="plroom" className="groom" role="status">{host && <><span>{host}</span> · </>}{text}</p>
  if (room === 'look') return line('Szukam pokoju…')
  if (room === 'none') return line('Nie ma takiego pokoju. Sprawdź kod.')
  if (room === 'unknown') return line('Kod jest. Naciśnij DOŁĄCZ.')
  if (room === '') return line(shy ? 'Najpierw wpisz kod pokoju' : 'Kod ma osoba, która założyła pokój')
  const { host, mode, players, seats, state } = room
  if (state === 'playing') return line('Gra już trwa, poczekaj na następną')
  return line(state === 'full' ? `Pokój pełny, ${players} z ${seats} osób` : `${mode} · ${players} z ${seats} osób`, host)
}

/** Six boxes over one real field, so typing, pasting a code or the whole link, and a screen reader all work as in any other. */
export function CodeField({ code, room, shy, field, onType, onEnter }: { code: string; room: RoomState; shy: boolean; field: RefObject<HTMLInputElement | null>; onType: (text: string) => void; onEnter: () => void }) {
  const look = shy ? 'shy' : ''
  const known = typeof room === 'object' ? (room.state === 'open' ? 'ok' : 'bad') : room === 'none' ? 'bad' : ''
  return (
    <label className={`gcode ${known} ${look}`}>
      <span aria-hidden className="gcells">{Array.from({ length: CODE_LENGTH }, (_, k) => <i key={k} className={code[k] ? 'has' : k === code.length ? 'now' : ''}>{code[k]}</i>)}</span>
      <input
        ref={field}
        type="text"
        value={code}
        onChange={(e) => onType(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.currentTarget.blur()
          onEnter()
        }}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        enterKeyHint="go"
        spellCheck={false}
        aria-label={`Kod pokoju, ${CODE_LENGTH} znaków`}
        aria-describedby="plroom"
        aria-invalid={known === 'bad' || undefined}
      />
    </label>
  )
}

export function RankNote({ short }: { short?: boolean }) {
  return (
    <button type="button" className="gnote2" onClick={() => openWhy('rank')}>
      <span aria-hidden className="ic ic-trophy" />
      {short ? <span>Do rankingu? <b>Zaloguj się</b></span> : <span>Wynik gościa nie trafia do rankingu. <b>Zaloguj się</b>, a będzie się liczył.</span>}
    </button>
  )
}

/** What an account has and a guest has not, where a player has their statistics. */
export function PerksRail() {
  return (
    <button type="button" className="rail r plrail" aria-label="Z kontem masz ranking, poziomy, monety i klasę. Zaloguj się" onClick={() => openWhy('me')}>
      <svg aria-hidden className="stk" width="120" height="380" viewBox="0 0 120 380"><polygon points="9,10 112,3 119,184 115,377 6,373 1,190" fill="#141118" /></svg>
      <span aria-hidden style={{ position: 'absolute', inset: '16px 0 10px', display: 'flex', flexDirection: 'column' }}>
        <span className="gperh">Z kontem</span>
        {[['ic-trophy', 'Ranking'], ['a-xp', 'Poziomy'], ['ic-coin', 'Monety'], ['ic-fist', 'Klasa']].map(([icon, name]) => <span key={name} className="gper"><span className={`ic ${icon}`} /><small>{name}</small></span>)}
      </span>
    </button>
  )
}

const ABOUT = { href: '/o-nas', name: 'Co to za gra?' }
const HOW = { href: '/jak-grac', name: 'Jak grać' }
const CONTACT = { href: '/contact', name: 'Kontakt' }
const FAQ = { href: '/faq', name: 'FAQ' }
const TERMS = { href: '/regulamin', name: 'Regulamin' }
const PRIVACY = { href: '/privacy', name: 'Prywatność' }

const smallLink = ({ href, name }: typeof ABOUT) => <Link key={href} href={href}>{name}</Link>

/** The small links around the dock. `all` for the front page, where a parent looks for the rules and a search engine for the rest of the site. */
export function GuestLinks({ phone, all }: { phone: boolean; all: boolean }) {
  const corners = [[ABOUT], [HOW, CONTACT], [TERMS, FAQ], [PRIVACY]]
  return (
    <nav aria-label="Więcej o grze" className={`glink pllinks ${phone ? '' : 'col'} ${all ? 'all' : ''}`}>
      {!all
        ? (phone ? [ABOUT, CONTACT] : [ABOUT, HOW, CONTACT]).map(smallLink)
        : phone
          ? corners.map((links) => <span key={links[0].href}>{links.map(smallLink)}</span>)
          : [ABOUT, CONTACT, HOW, TERMS, FAQ, PRIVACY].map(smallLink)}
    </nav>
  )
}
