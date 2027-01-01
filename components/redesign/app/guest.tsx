'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { onSignedIn } from '@/features/auth/gorkaapi/enter'
import { useDialog } from '../useDialog'
import { GorkaButton } from './GorkaButton'
import { BtnLink } from '../ui'
import { Over } from './Over'

/**
 * Playing without an account. Solo and a Versus room with a code are open, the ranking and the shop can be looked at, and everything else
 * opens one sheet that says why it needs an account: openWhy('puzzle'). Nothing a guest sees is a dead button.
 */
export const WHY = {
  pass: ['Karnet', 'ic-star', 'Punkty karnetu zbierasz z każdej gry, ale muszą wpaść na czyjeś konto.'],
  friends: ['Znajomi', 'ic-peace', 'Zapraszasz, wyzywasz i widzisz, kto gra. Ekipa musi wiedzieć, że to Ty.'],
  puzzle: ['Puzzle dnia', 'ic-puzzle', 'Jedna układanka na dobę i wspólna tabela wyników. Trzeba się pod nim podpisać.'],
  quick: ['Szybki mecz', 'ic-bolt', 'Rywala dobieramy po ELO, a ELO ma tylko konto.'],
  explore: ['Eksploruj', 'ic-compass', 'Spacer po szkole w 360, piętro po piętrze. Wejdziesz po zalogowaniu.'],
  money: ['Monety i gemy', 'ic-coin', 'Wpadają za gry na koncie. Jako gość grasz bez nagród.'],
  buy: ['Zakupy', 'ic-cart', 'Oglądać możesz do woli. Kupiona rzecz musi trafić na czyjeś konto.'],
  class: ['Klasy', 'ic-fist', 'Twoje gry liczą się dla klasy, kiedy wiemy, że jesteś z Górki.'],
  rank: ['Miejsce w rankingu', 'ic-trophy', 'Wynik gościa zostaje tylko u Ciebie. Na koncie liczy się każda gra.'],
  me: ['Twoje konto', 'j-ghost', 'Poziom, ramki, tytuły i statystyki. Zakładasz je w minutę.'],
} as const satisfies Record<string, readonly [string, string, string]>
export type WhyId = keyof typeof WHY

const useWhy = create<{ why: WhyId | null }>(() => ({ why: null }))

/** Opens the sheet "Tylko na koncie". */
export const openWhy = (why: WhyId) => useWhy.setState({ why })
export const closeWhy = () => useWhy.setState({ why: null })

/** Once, in the shell. */
export function GuestSheet() {
  const why = useWhy((s) => s.why)
  const pathname = usePathname()
  useEffect(() => closeWhy, [pathname])
  useEffect(onSignedIn, [])
  return why && <Why why={why} back={pathname} />
}

function Why({ why, back }: { why: WhyId; back: string }) {
  const ref = useDialog(closeWhy)
  const [name, icon, text] = WHY[why]
  const to = back.startsWith('/guest-game') ? '/home' : back
  return (
    <Over layer="guest" solid>
      <div className="shade" onClick={closeWhy} style={{ zIndex: 70 }} />
      <div ref={ref} className="gsheet" role="dialog" aria-modal="true" aria-label={`${name}: zaloguj się`}>
        <div className="gsheetc" style={{ paddingBottom: 'calc(18px + var(--safe-b, 0px))' }}>
          <button type="button" className="xbtn" aria-label="Zamknij" onClick={closeWhy}>X</button>
          <div className="gshead"><span aria-hidden className="gsic"><span className={`ic ${icon}`} /><i className="ic j-lock" /></span><span className="gg-grow"><small>Tylko na koncie</small><h2>{name}</h2></span></div>
          <p className="gtxt">{text}</p>
          <GorkaButton returnTo={to} />
          <BtnLink tone="y" href={`/register?callbackUrl=${encodeURIComponent(to)}`} wrap={{ display: 'flex' }} style={{ width: '100%' }}>Załóż konto</BtnLink>
          <div className="gslinks"><Link className="lnk" href={`/login?haslo=1&callbackUrl=${encodeURIComponent(to)}`}>Mam konto na hasło</Link><button type="button" className="lnk" onClick={closeWhy}>Gram dalej jako gość</button></div>
        </div>
      </div>
    </Over>
  )
}

/* ---------------------------------------------------------------- the nick, kept in this browser, so the next visit and the other screens know it */

const NICK = 'gg_guest_nick'
const NUMBER = 'gg_guest_no'
const readers = new Set<() => void>()
let nick: { typed: string; no: number } | null = null
const NOBODY = { typed: '', no: 0 }

function read() {
  if (nick) return nick
  let typed = ''
  let no = 0
  try {
    typed = localStorage.getItem(NICK) ?? ''
    no = Number(localStorage.getItem(NUMBER)) || 0
    if (!no) {
      no = 1000 + Math.floor(Math.random() * 9000)
      localStorage.setItem(NUMBER, String(no))
    }
  } catch {
    // a private window: a new number every time
    no ||= 1000 + Math.floor(Math.random() * 9000)
  }
  return (nick = { typed, no })
}

function subscribe(tell: () => void) {
  readers.add(tell)
  return () => {
    readers.delete(tell)
  }
}

export function setGuestNick(name: string) {
  const typed = name.replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 16)
  nick = { ...read(), typed }
  try {
    localStorage.setItem(NICK, typed)
  } catch {
    // a private window
  }
  readers.forEach((tell) => tell())
}

const DICE = ['Kanapka', 'Spóźniony', 'Duch z P3', 'Dzwonek', 'Zguba', 'Plecak', 'Kredka', 'Ławka', 'Korytarz', 'Okienko']
/** "Kanapka 42" */
export const rollGuestNick = () => setGuestNick(`${DICE[Math.floor(Math.random() * DICE.length)]} ${10 + Math.floor(Math.random() * 90)}`)

/** `typed` is what is in the field, `shown` what others see: "Gość 4821" until something is typed. */
export function useGuestNick() {
  const { typed, no } = useSyncExternalStore(subscribe, read, () => NOBODY)
  return { typed, shown: typed.trim() || (no ? `Gość ${no}` : 'Gość') }
}
