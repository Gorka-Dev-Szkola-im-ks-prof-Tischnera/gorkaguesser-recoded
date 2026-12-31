'use client'

import Link from 'next/link'
import { useEffect, useRef, type ReactNode } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { usePlayer } from '@/components/redesign/app/player'
import { useLayout } from '@/components/redesign/useLayout'
import { Contents } from './Contents'
import { CONTACT_MAIL, DISCORD, PAGE_ROW, READ_PAGES, type Mark, type ReadPageId } from './pages'

/**
 * A page to read: the row with the other pages, the text, and the strip with every link at the end. The text itself is server-rendered
 * and passed through, so it is all in the first HTML: for people without scripts, for Ctrl+F and for search engines.
 *
 * `contents` becomes a card next to the text on a computer; on a phone only the long pages with rules have it (`fold`), above the text.
 * `aside` is for a page that has something better to say in that card. A phone does not show it.
 */
export function ReadPage({
  page,
  lead,
  contents,
  more,
  aside,
  asideName,
  overlay,
  back,
  children,
}: {
  page: ReadPageId
  /** goes above the contents on a phone */
  lead?: ReactNode
  contents?: { name: string; marks: Mark[]; numbered?: boolean; fold?: boolean }
  /** what the card on a computer says under the contents */
  more?: ReactNode
  aside?: ReactNode
  asideName?: string
  overlay?: ReactNode
  back?: string | false
  children: ReactNode
}) {
  const { name, title, look, icon, tape, max } = READ_PAGES[page]
  const { phone } = useLayout()
  useHash(phone)
  const card = contents ? (
    <div className="gsh gside">
      <nav aria-label={contents.name}>
        <h2>{contents.name}</h2>
        <Contents marks={contents.marks} numbered={contents.numbered} />
      </nav>
      {more}
    </div>
  ) : aside
  return (
    <AppPage
      name={name}
      title={title}
      look={look}
      icon={icon}
      tape={tape}
      max={[max[0], max[1]]}
      back={back}
      overlay={overlay}
      aside={card && <aside className="aside wp12-aside" aria-label={asideName}>{card}</aside>}
    >
      <span id="gora" className="wp12-top" />
      <PageRow page={page} />
      <div className="gar">
        {lead}
        {contents?.fold && phone && (
          <nav className="gwr" aria-label={contents.name}>
            <details className="gde">
              <summary><b>{contents.name}</b></summary>
              <Contents marks={contents.marks} numbered={contents.numbered} />
            </details>
          </nav>
        )}
        {children}
        {contents && <a className="lnk lt wp12-up" href="#gora">Na górę</a>}
      </div>
      <Strip />
    </AppPage>
  )
}

/**
 * Turns the row so the current page is in the middle of it. On a computer it fits and nothing moves. Adding a place needs an account, so a guest
 * finds it only where the pages tell about it.
 */
function PageRow({ page }: { page: ReadPageId }) {
  const row = useRef<HTMLDivElement>(null)
  const { phone } = useLayout()
  const player = usePlayer()
  useEffect(() => {
    const el = row.current
    const on = el?.querySelector<HTMLElement>('.on')
    if (el && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2
  }, [page, phone])
  return (
    <nav className={`gnav ${phone ? 'stick' : ''}`} aria-label="Strony o grze">
      <div className="chips" ref={row}>
        {PAGE_ROW.filter((p) => player || p.id !== 'place').map((p) => (
          <span key={p.id} className={`chw ${p.id === page ? 'on' : ''}`}>
            <Link className="chip" href={p.href} aria-current={p.id === page ? 'page' : undefined}>{p.name}</Link>
          </span>
        ))}
      </div>
    </nav>
  )
}

const STRIP: { name: string; links: { href: string; name: string; away?: boolean }[] }[] = [
  { name: 'Gra', links: [{ href: '/o-nas', name: 'O grze' }, { href: '/jak-grac', name: 'Jak grać' }, { href: '/tryby', name: 'Tryby gry' }, { href: '/changelog', name: 'Nowości' }, { href: '/submit-location', name: 'Dodaj miejsce' }, { href: '/branding', name: 'Logo i kolory' }] },
  { name: 'Pomoc', links: [{ href: '/faq', name: 'Pytania' }, { href: '/contact', name: 'Kontakt' }, { href: `mailto:${CONTACT_MAIL}`, name: CONTACT_MAIL }, { href: DISCORD, name: 'Discord', away: true }] },
  { name: 'Zasady', links: [{ href: '/regulamin', name: 'Regulamin' }, { href: '/privacy', name: 'Prywatność' }, { href: '/cookies', name: 'Cookies' }, { href: '/dostepnosc', name: 'Dostępność' }] },
]

function Strip() {
  return (
    <footer className="gft">
      <div className="gftc">
        {/* eslint-disable-next-line @next/next/no-img-element -- one small file, already the right size */}
        <img src="/gg/r/brand/logo.webp" alt="GórkaGuesser" />
        {STRIP.map((c) => (
          <div key={c.name}>
            <b>{c.name}</b>
            {c.links.map((l) => (l.away || l.href.startsWith('mailto:') ? <a key={l.href} href={l.href} {...(l.away ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.name}</a> : <Link key={l.href} href={l.href}>{l.name}</Link>))}
          </div>
        ))}
      </div>
      <p>GórkaGuessera robi Górka Dev, zespół uczniów Szkoły Górki. Wszystkie zdjęcia powstały w szkole.</p>
    </footer>
  )
}

/**
 * An address with a part of the page in it. The browser finds the part by itself, but not when the layout changes once the real window is
 * known, and it leaves a question folded when the address points at the fold itself.
 */
function useHash(phone: boolean) {
  useEffect(() => {
    const go = () => {
      const to = document.getElementById(window.location.hash.slice(1))
      if (!to) return
      const fold = to.closest('details')
      if (fold) fold.open = true
      to.scrollIntoView()
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [phone])
}
