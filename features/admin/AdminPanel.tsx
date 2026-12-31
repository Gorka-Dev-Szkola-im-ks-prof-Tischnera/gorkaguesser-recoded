import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { AnnouncementsTab } from '@/features/moderation/AnnouncementsTab'
import { AntiCheatTab } from '@/features/moderation/AntiCheatTab'
import { MessagesTab } from '@/features/moderation/MessagesTab'
import { ReportsTab } from '@/features/moderation/ReportsTab'
import { loadShell } from '@/lib/shell'
import { AdminFrame } from './AdminFrame'
import { ClassesTab } from './ClassesTab'
import { CodesTab } from './CodesTab'
import { CoinsTab } from './CoinsTab'
import { CosmeticsTab } from './CosmeticsTab'
import { loadClasses } from './load/classes'
import { loadCodes } from './load/codes'
import { loadCoins } from './load/coins'
import { loadCosmetics } from './load/cosmetics'
import { loadLocations } from './load/locations'
import { loadMessages } from './load/messages'
import { loadNews } from './load/news'
import { loadOverview } from './load/overview'
import { loadPopups } from './load/popups'
import { loadReports } from './load/reports'
import { loadSeason } from './load/season'
import { loadUsers } from './load/users'
import { Loaded } from './Loaded'
import { LocationsTab } from './LocationsTab'
import { OverviewTab } from './OverviewTab'
import { Loading } from './parts'
import { PopupsTab } from './PopupsTab'
import { SeasonTab } from './SeasonTab'
import { StatsTab } from './StatsTab'
import { pickTab, tabHref, tabsFor, type PanelBase, type TabId } from './tabs'
import type { ListQuery } from './useList'
import { UsersTab } from './UsersTab'

export type Query = Record<string, string | string[] | undefined>

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)
const listQuery = (query: Query): ListQuery => ({
  q: (one(query.q) ?? '').trim().slice(0, 80), stan: one(query.stan) ?? '', typ: one(query.typ) ?? '', strona: Math.max(1, Math.trunc(Number(one(query.strona))) || 1),
})

/** /admin and /moderate: who is asking, which tab, and only what that tab needs. */
export async function AdminPanel({ base, query }: { base: PanelBase; query: Query }) {
  const { player } = await loadShell()
  if (!player?.isAdmin && !player?.isModerator) notFound()
  const asked = one(query.tab)
  // A moderator has the same tools under the other address.
  if (base === '/admin' && !player.isAdmin) redirect(asked ? `/moderate?${new URLSearchParams({ tab: asked })}` : '/moderate')
  // What players sent in was a tab of its own once, and is a filter now.
  if (asked === 'submissions') redirect(tabHref(base, 'lokalizacje', { stan: 'sprawdź' }))
  const tab = pickTab(asked, tabsFor(base, player.isAdmin), base)
  return (
    <AdminFrame base={base} isAdmin={player.isAdmin} open={tab.id} title={tab.name} note={tab.note}>
      <Suspense key={tab.id} fallback={<Loading />}>
        <TabBody id={tab.id} list={listQuery(query)} isAdmin={player.isAdmin} />
      </Suspense>
    </AdminFrame>
  )
}

/** For tabs that fetch their data themselves: dates are counted from the server's clock, so both sides write the same. */
const serverTime = async () => new Date().toISOString()

function TabBody({ id, list, isAdmin }: { id: TabId; list: ListQuery; isAdmin: boolean }) {
  switch (id) {
    case 'przegląd':
      return <Loaded what={id} load={loadOverview}>{(data) => <OverviewTab data={data} />}</Loaded>
    case 'użytkownicy':
      return <Loaded what={id} load={() => loadUsers(list)}>{(data) => <UsersTab data={data} query={list} />}</Loaded>
    case 'monety':
      return <Loaded what={id} load={loadCoins}>{(data) => <CoinsTab data={data} />}</Loaded>
    case 'popupy':
      return <Loaded what={id} load={loadPopups}>{(data) => <PopupsTab data={data} />}</Loaded>
    case 'lokalizacje':
      return <Loaded what={id} load={() => loadLocations(list)}>{(data) => <LocationsTab data={data} query={list} isAdmin={isAdmin} />}</Loaded>
    case 'kosmetyki':
      return <Loaded what={id} load={() => loadCosmetics(list)}>{(data) => <CosmeticsTab data={data} query={list} />}</Loaded>
    case 'kody':
      return <Loaded what={id} load={() => loadCodes(list)}>{(data) => <CodesTab data={data} query={list} />}</Loaded>
    case 'zgłoszenia':
      return <Loaded what={id} load={() => loadReports(list)}>{(data) => <ReportsTab data={data} query={list} isAdmin={isAdmin} />}</Loaded>
    case 'sezon':
      return <Loaded what={id} load={loadSeason}>{(data) => <SeasonTab data={data} />}</Loaded>
    case 'wiadomości':
      return <Loaded what={id} load={() => loadMessages(list)}>{(data) => <MessagesTab data={data} query={list} isAdmin={isAdmin} />}</Loaded>
    case 'anty-bot':
      return <Loaded what={id} load={serverTime}>{(now) => <AntiCheatTab now={now} />}</Loaded>
    case 'ogłoszenia':
      return <Loaded what={id} load={() => loadNews(list)}>{(data) => <AnnouncementsTab data={data} query={list} />}</Loaded>
    case 'klasy':
      return <Loaded what={id} load={loadClasses}>{(data) => <ClassesTab data={data} />}</Loaded>
    case 'statystyki':
      return <Loaded what={id} load={serverTime}>{(now) => <StatsTab now={now} />}</Loaded>
  }
}
