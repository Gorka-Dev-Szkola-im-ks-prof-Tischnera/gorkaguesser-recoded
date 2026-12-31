'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { useNews } from '@/components/redesign/app/player'
import { useLayout } from '@/components/redesign/useLayout'
import { many } from '@/features/people/words'

export type MeTab = 'profil' | 'powiadomienia' | 'ustawienia'
const TABS: readonly { id: MeTab; name: string }[] = [
  { id: 'profil', name: 'Profil' },
  { id: 'powiadomienia', name: 'Powiadomienia' },
  { id: 'ustawienia', name: 'Ustawienia' },
]
export const tabHref = (id: MeTab) => (id === 'profil' ? '/profile' : `/profile?tab=${id}`)

/** The three parts of your own page. Each has an address of its own, so the back button goes from one to the other. */
export function MeTabs({ tab, onPick }: { tab: MeTab; onPick: (id: MeTab) => void }) {
  const { phone } = useLayout()
  const news = useNews()
  const row = useRef<HTMLElement>(null)

  // On a narrow phone the three do not fit next to each other: the open one is never the one that is cut off.
  useEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('.on')
    if (row.current && on) row.current.scrollLeft = on.offsetLeft + on.offsetWidth - row.current.clientWidth + 14
  }, [tab, phone])

  return (
    <div className={phone ? 'stick' : undefined}>
      <nav ref={row} className="chips wp6-tabs" aria-label="Twoje konto">
        {TABS.map(({ id, name }) => (
          <span key={id} className={`chw ${id === tab ? 'on' : ''}`}>
            <Link
              className="chip"
              href={tabHref(id)}
              scroll={false}
              aria-current={id === tab ? 'page' : undefined}
              onNavigate={(e) => {
                e.preventDefault()
                if (id !== tab) onPick(id)
              }}
            >
              {name}
              {id === 'powiadomienia' && news > 0 && <i>{news > 99 ? '99+' : news}<span className="sr-only"> {many(news, 'nowe', 'nowe', 'nowych')}</span></i>}
            </Link>
          </span>
        ))}
      </nav>
    </div>
  )
}
