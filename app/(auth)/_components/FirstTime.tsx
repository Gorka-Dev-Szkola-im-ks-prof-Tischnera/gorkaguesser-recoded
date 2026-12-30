'use client'

import Link from 'next/link'
import { Sheet } from '@/components/redesign/ui'

/** A checked invite: the code to carry through the sign-up, who sent it, and what both of them get. */
export interface Invite {
  code: string
  name: string
  coins: number
  gems: number
}

const STEPS = [
  ['Kliknij przycisk', 'Otworzy się GorkaAPI, szkolne logowanie Górki.'],
  ['Wpisz kod z poczty', 'Przyjdzie na Twój szkolny mail.'],
  ['Wybierz nick i graj', 'Konto w grze robi się samo.'],
]

const PERKS = [
  ['ic-trophy', 'Ranking'],
  ['ic-coin', 'Monety'],
  ['ic-star', 'Karnet'],
  ['ic-fist', 'Klasa'],
  ['ic-cart', 'Ramki'],
  ['ic-peace', 'Ekipa'],
]

const REASONS = [
  ['Uczciwy ranking', 'Szkolny mail to dowód, że jesteś z Górki. Grają tylko nasi.'],
  ['Jedno hasło mniej', 'Logujesz się tym samym kontem co w innych szkolnych aplikacjach. Masz już GorkaAPI? Ten sam przycisk.'],
  ['Gra nie widzi hasła', 'Od GorkaAPI dostaje tylko nick, imię i nazwisko, klasę i adres.'],
]

export function InviteNote({ invite }: { invite: Invite }) {
  return (
    <div className="wp11-inv">
      <span aria-hidden className="ic a-gift" />
      <p>
        <b>Zaprasza Cię {invite.name}</b>
        Zagraj 10 gier albo godzinę, a oboje dostaniecie {invite.coins} monet i {invite.gems} gemów.
      </p>
    </div>
  )
}

/** What happens after the press, before the press. */
export function Steps() {
  return (
    <ol className="lsteps">
      {STEPS.map(([title, text], k) => <li key={title}><i aria-hidden>{k + 1}</i><span><b>{title}</b><small>{text}</small></span></li>)}
    </ol>
  )
}

/** The same with pictures, on GorkaAPI's own page. */
export function StepByStep({ url }: { url: string }) {
  return <a className="lnk wp11-help" href={url} target="_blank" rel="noopener noreferrer">Pokaż krok po kroku<span className="sr-only"> (pomoc GorkaAPI, otworzy się w nowej karcie)</span></a>
}

export function Perks() {
  return (
    <ul className="lperks wp11-perks" aria-label="Co daje konto">
      {PERKS.map(([icon, name]) => <li key={name}><span><i aria-hidden className={`ic ${icon}`} />{name}</span></li>)}
    </ul>
  )
}

export function WhySchoolSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet name="Dlaczego szkolny mail?" onClose={onClose} width={520}>
      <ol className="lsteps wp11-why">
        {REASONS.map(([title, text], k) => <li key={title}><i aria-hidden>{k + 1}</i><span><b>{title}</b><small>{text}</small></span></li>)}
      </ol>
    </Sheet>
  )
}

/** Without a school address there is only the contact form, unless this server takes password accounts too (`classic`). */
export function NoSchoolMail({ classic, onWhy }: { classic: boolean; onWhy: () => void }) {
  return (
    <p className="lnote wp11-ask">
      <span>{classic ? 'Coś nie działa?' : 'Nie masz szkolnego maila?'} <Link href="/contact?kategoria=konto">Napisz do nas</Link></span>
      <button type="button" className="lnk" aria-haspopup="dialog" data-sfx="open" onClick={onWhy}>Dlaczego szkolny mail?</button>
    </p>
  )
}
