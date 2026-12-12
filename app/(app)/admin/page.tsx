'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GGIcon } from '@/components/gg'
import { ADMIN_TAB } from '@/features/admin/styleTokens'
import type { Panorama, Stats, AdminUser, AdminCosmetic, AdminCode } from '@/features/admin/types'
import PanoramaListTab from '@/features/admin/PanoramaListTab'
import PanoramaUploadTab from '@/features/admin/PanoramaUploadTab'
import PanoramaEditModal from '@/features/admin/PanoramaEditModal'
import StatsTab from '@/features/admin/StatsTab'
import UsersTab from '@/features/admin/UsersTab'
import GrantCurrencyModal from '@/features/admin/GrantCurrencyModal'
import CosmeticsTab from '@/features/admin/CosmeticsTab'
import SeasonTab from '@/features/admin/SeasonTab'
import CodesTab from '@/features/admin/CodesTab'
import EmailTab from '@/features/admin/EmailTab'
import ClansTab from '@/features/admin/ClansTab'

export default function AdminPage() {
  const { data: session } = useSession()
  const isModOnly = !session?.user?.isAdmin && !!session?.user?.isModerator
  const [panoramas, setPanoramas] = useState<Panorama[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [usersTotal, setUsersTotal] = useState(0)
  const [usersPage, setUsersPage] = useState(1)
  const [usersLoading, setUsersLoading] = useState(false)
  const [grantTarget, setGrantTarget] = useState<AdminUser | null>(null)

  // Edit existing panorama
  const [editPanorama, setEditPanorama] = useState<Panorama | null>(null)

  // Cosmetics
  const [cosmetics, setCosmetics] = useState<AdminCosmetic[]>([])

  // Codes tab
  const [codes, setCodes] = useState<AdminCode[]>([])
  const [codesLoading, setCodesLoading] = useState(false)

  async function fetchUsers(page: number) {
    setUsersLoading(true)
    try {
      const d = await fetch(`/api/admin/users?page=${page}`).then((r) => r.json())
      setUsers(Array.isArray(d) ? d : (d.users ?? []))
      setUsersTotal(d.total ?? 0)
      setUsersPage(page)
    } finally {
      setUsersLoading(false)
    }
  }

  useEffect(() => {
    fetch('/api/admin/panoramas').then((r) => r.json()).then(setPanoramas)
    fetch('/api/admin/stats').then((r) => r.json()).then(setStats)
    fetchUsers(1)
    fetch('/api/admin/cosmetics').then((r) => r.json()).then((d) => setCosmetics(Array.isArray(d) ? d : []))
    setCodesLoading(true)
    fetch('/api/admin/codes').then((r) => r.json()).then(setCodes).finally(() => setCodesLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleActive(panorama: Panorama) {
    const res = await fetch(`/api/admin/panoramas/${panorama.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !panorama.isActive }),
    })
    if (res.ok) {
      setPanoramas((prev) => prev.map((p) => p.id === panorama.id ? { ...p, isActive: !p.isActive } : p))
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Header bar — title plate, role tape and the live counter */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 flex-none -rotate-2 items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] shadow-[2px_3px_0_var(--gg-shadow)]">
          <GGIcon group="ui" name="gear" size={22} />
        </span>
        <h1
          className="font-display text-[clamp(1.35rem,2.6vw,1.85rem)] uppercase tracking-[1px] text-[var(--gg-ink)]"
          style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}
        >
          {isModOnly ? 'Panel moderatora' : 'Panel admina'}
        </h1>
        <span className="rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">
          {isModOnly ? 'MOD' : 'ADMIN'}
        </span>
        <span className="ml-auto inline-flex items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          <span aria-hidden className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
          <span className="font-num text-[13px] tabular-nums">{stats?.activeToday ?? 0}</span> AKTYWNYCH DZIŚ
        </span>
      </div>

      {/* Sub-panels that live on their own routes.
          Both are content editors rather than dashboards, and neither belongs
          inside this file: it is already 2,300 lines across eight tabs, and a
          ninth would make every future diff here unreviewable. They sit under
          the same /admin prefix, so the same guard in proxy.ts covers them.
          Moderators get the plan editor (proxy.ts MOD_PREFIX) but not puzzles. */}
      <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/lern-map"
            className="inline-flex items-center gap-2 -rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-3.5 py-2 font-display text-[13px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <GGIcon group="fun" name="target" size={16} />
            Plan szkoły · edytor
          </Link>
          {!isModOnly && <Link
            href="/admin/puzzle"
            className="inline-flex items-center gap-2 rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-display text-[13px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <GGIcon group="fun" name="dice" size={16} />
            Puzzle dnia
          </Link>}
      </div>

      <Tabs defaultValue="panoramas">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-none border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] p-1.5 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="panoramas" className={ADMIN_TAB}>
            <GGIcon group="nature" name="mountain" size={16} /> Panoramy
          </TabsTrigger>
          {!isModOnly && <TabsTrigger value="upload" className={ADMIN_TAB}><GGIcon group="fun" name="target" size={16} /> Dodaj panoramę</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="stats" className={ADMIN_TAB}><GGIcon group="fun" name="chart" size={16} /> Statystyki</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="users" className={ADMIN_TAB}><GGIcon group="emoji" name="smiley" size={16} /> Użytkownicy</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="cosmetics" className={ADMIN_TAB}><GGIcon group="fun" name="paintbrush" size={16} /> Kosmetyki</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="season" className={ADMIN_TAB}><GGIcon group="nature" name="star" size={16} /> Sezon</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="clans" className={ADMIN_TAB}><GGIcon group="object" name="backpack" size={16} /> Klasy</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="codes" className={ADMIN_TAB}><GGIcon group="object" name="key" size={16} /> Kody</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="email" className={ADMIN_TAB}><GGIcon group="object" name="book" size={16} /> E-mail</TabsTrigger>}
        </TabsList>

        <TabsContent value="panoramas" className="mt-4 space-y-3">
          <PanoramaListTab
            panoramas={panoramas}
            isModOnly={isModOnly}
            onEdit={setEditPanorama}
            onToggleActive={toggleActive}
          />
        </TabsContent>

        <TabsContent value="upload" className="mt-4">
          <PanoramaUploadTab onUploaded={(p) => setPanoramas((prev) => [p, ...prev])} />
        </TabsContent>

        <TabsContent value="stats" className="mt-4">
          <StatsTab stats={stats} />
        </TabsContent>

        <TabsContent value="users" className="mt-4 space-y-3">
          <UsersTab
            users={users}
            setUsers={setUsers}
            usersTotal={usersTotal}
            usersPage={usersPage}
            usersLoading={usersLoading}
            fetchUsers={fetchUsers}
            onGrantClick={setGrantTarget}
          />
        </TabsContent>

        {/* ── COSMETICS TAB ── */}
        <TabsContent value="cosmetics" className="mt-4 space-y-4">
          <CosmeticsTab cosmetics={cosmetics} setCosmetics={setCosmetics} />
        </TabsContent>

        {/* ── SEASON TAB ── */}
        <TabsContent value="season" className="mt-4 grid items-start gap-4 lg:grid-cols-2">
          <SeasonTab />
        </TabsContent>

        <TabsContent value="clans" className="mt-4">
          <ClansTab />
        </TabsContent>

        {/* ── CODES TAB ── */}
        {!isModOnly && (
          <TabsContent value="codes" className="mt-4 space-y-5">
            <CodesTab codes={codes} setCodes={setCodes} codesLoading={codesLoading} />
          </TabsContent>
        )}

        {!isModOnly && (
          <TabsContent value="email" className="mt-4 space-y-4">
            <EmailTab users={users} />
          </TabsContent>
        )}

      </Tabs>

      {/* Grant currency modal — outside Tabs so it renders on any tab */}
      {grantTarget && (
        <GrantCurrencyModal
          user={grantTarget}
          onClose={() => setGrantTarget(null)}
          onGranted={(coins, gems) => {
            setUsers((prev) => prev.map((u) => u.id === grantTarget.id ? { ...u, coins, gems } : u))
          }}
        />
      )}

      {/* Edit panorama modal */}
      {editPanorama && (
        <PanoramaEditModal
          panorama={editPanorama}
          onClose={() => setEditPanorama(null)}
          onSaved={(updated) => {
            setPanoramas((prev) => prev.map((p) => p.id === updated.id ? { ...p, ...updated } : p))
          }}
        />
      )}
    </div>
  )
}
