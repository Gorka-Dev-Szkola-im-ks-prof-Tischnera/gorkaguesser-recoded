import Link from 'next/link'
import type { ReactNode } from 'react'
import { panelCounts } from './load/counts'
import { NavTab, NavTabs } from './NavTabs'
import { EDITORS, tabHref, tabsFor, type EditorHref, type PanelBase, type Tab, type TabId } from './tabs'

/** What waits behind a tab, said after its number. */
const WAITS: Partial<Record<TabId, string>> = { monety: 'do wydania', zgłoszenia: 'do rozpatrzenia', wiadomości: 'otwarte' }

/**
 * The frame of the admin panel, of the moderators' panel and of the editors: where one can go on the left, the name on top, and one part
 * that scrolls. `wide` is for an editor that fills the window with a map.
 */
export async function AdminFrame({ base, isAdmin, open, title, note, actions, wide, children }: { base: PanelBase; isAdmin: boolean; open: TabId | EditorHref; title: string; note: string; /** links next to the title */ actions?: ReactNode; wide?: boolean; children: ReactNode }) {
  const counts = await panelCounts(isAdmin)
  const who = base === '/admin' ? 'Panel admina' : 'Panel moderatora'
  const tabs = tabsFor(base, isAdmin)
  const tab = (t: Tab) => <NavTab key={t.id} href={tabHref(base, t.id)} name={t.name} on={t.id === open} waits={counts[t.id]} what={WAITS[t.id]} />
  return (
    <div className="adm">
      <div className="wp13-frame">
        <nav className="aside2" aria-label={who}>
          <div className="brand">GórkaGuesser<small>{who.toLowerCase()}</small></div>
          <NavTabs open={open}>
            {tabs.filter((t) => !t.rare).map(tab)}
            <hr />
            {tabs.filter((t) => t.rare).map(tab)}
            {EDITORS.filter((x) => isAdmin || x.staff).map((x) => <NavTab key={x.href} href={x.href} name={x.name} on={x.href === open} />)}
            {base === '/moderate' && isAdmin && <NavTab href="/admin" name="Panel admina" on={false} />}
          </NavTabs>
          <Link href="/home" className="wp13-back">Wróć do gry</Link>
        </nav>
        <main id="tresc" tabIndex={-1} className="main2">
          <header className="top2"><h1>{title}</h1><small>{note}</small>{actions && <div className="wp13-actions">{actions}</div>}</header>
          <div key={open} className={`body2 wp13-body ${wide ? 'wide' : ''}`}>{children}</div>
        </main>
      </div>
    </div>
  )
}
