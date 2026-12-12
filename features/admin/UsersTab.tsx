'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGCurrencyIcon, GGEmptyState } from '@/components/gg'
import {
  META_LINE, TH, ROW, TAPE, MICRO_BTN, SKETCH_BTN, CTA_LIME, CTA_YELLOW, CTA_PINK,
  FIELD, MODAL_SCRIM, MODAL_BOX,
} from './styleTokens'
import type { AdminUser } from './types'
import BadgesModal from './BadgesModal'

const USERS_PAGE_SIZE = 50

/**
 * The 'Użytkownicy' tab: search, notify-verify button, paginated user table and its row-scoped moderation modals.
 *
 * Every action is a plain fetch to a route that re-checks the caller's role
 * from the database (lib/adminAuth.ts), so hiding a button here is cosmetic:
 *   admin only     /api/admin/users/[id] (toggle moderator), .../rename,
 *                  .../grant (currency, via onGrantClick), /api/admin/notify-verify
 *   admin or mod   /api/moderate/users/[id]/ban and /unban (a moderator cannot
 *                  act on an admin)
 * The list itself is loaded by the admin page shell (fetchUsers), not here.
 */
export default function UsersTab({
  users,
  setUsers,
  usersTotal,
  usersPage,
  usersLoading,
  fetchUsers,
  onGrantClick,
}: {
  users: AdminUser[]
  setUsers: Dispatch<SetStateAction<AdminUser[]>>
  usersTotal: number
  usersPage: number
  usersLoading: boolean
  fetchUsers: (page: number) => void
  onGrantClick: (user: AdminUser) => void
}) {
  const [notifying, setNotifying] = useState(false)
  const [togglingMod, setTogglingMod] = useState<number | null>(null)
  const [unbanTarget, setUnbanTarget] = useState<AdminUser | null>(null)
  const [unbanning, setUnbanning] = useState(false)
  const [renameTarget, setRenameTarget] = useState<AdminUser | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null)
  const [banReason, setBanReason] = useState('')
  const [banning, setBanning] = useState(false)
  const [userListSearch, setUserListSearch] = useState('')
  const [badgesTarget, setBadgesTarget] = useState<AdminUser | null>(null)

  async function handleNotifyVerify() {
    if (!confirm('Wyślesz powiadomienie in-app i e-mail do wszystkich użytkowników z prośbą o weryfikację adresu e-mail. Kontynuować?')) return
    setNotifying(true)
    try {
      const res = await fetch('/api/admin/notify-verify', { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Powiadomiono ${j.notified} użytkowników (${j.emailsSent} emaili wysłanych)`)
      } else {
        toast.error(j.error ?? 'Błąd')
      }
    } finally {
      setNotifying(false)
    }
  }

  async function toggleMod(user: AdminUser) {
    setTogglingMod(user.id)
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isModerator: !user.isModerator }),
      })
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, isModerator: !u.isModerator } : u))
        toast.success(!user.isModerator ? `${user.username} jest teraz moderatorem` : `Usunięto rolę MOD od ${user.username}`)
      }
    } finally {
      setTogglingMod(null)
    }
  }

  async function handleUnban() {
    if (!unbanTarget) return
    setUnbanning(true)
    try {
      const res = await fetch(`/api/moderate/users/${unbanTarget.id}/unban`, { method: 'POST' })
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === unbanTarget.id ? { ...u, isBanned: false, banReason: null } : u))
        toast.success(`Odbanowano ${unbanTarget.username}`)
        setUnbanTarget(null)
      } else {
        const j = await res.json()
        toast.error(j.error ?? 'Błąd')
      }
    } finally {
      setUnbanning(false)
    }
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault()
    if (!renameTarget) return
    setRenaming(true)
    try {
      const res = await fetch(`/api/admin/users/${renameTarget.id}/rename`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: renameValue }),
      })
      const j = await res.json()
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === renameTarget.id ? { ...u, username: j.username } : u))
        toast.success(`Zmieniono nick na ${j.username}`)
        setRenameTarget(null)
        setRenameValue('')
      } else {
        toast.error(j.error ?? 'Błąd')
      }
    } finally {
      setRenaming(false)
    }
  }

  async function handleBan(e: React.FormEvent) {
    e.preventDefault()
    if (!banTarget) return
    setBanning(true)
    try {
      const res = await fetch(`/api/moderate/users/${banTarget.id}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: banReason }),
      })
      const j = await res.json()
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === banTarget.id ? { ...u, isBanned: true, banReason } : u))
        toast.success(`Zbanowano ${banTarget.username}`)
        setBanTarget(null)
        setBanReason('')
      } else {
        toast.error(j.error ?? 'Błąd')
      }
    } finally {
      setBanning(false)
    }
  }

  return (
    <>
      {/* Top bar: total count + notify button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="gg-meta">
          {usersTotal > 0 ? (
            <>
              <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{usersTotal}</span> UŻYTKOWNIKÓW · STRONA{' '}
              <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{usersPage}</span> Z{' '}
              <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{Math.ceil(usersTotal / USERS_PAGE_SIZE)}</span>
            </>
          ) : 'ŁADOWANIE…'}
        </span>
        <button
          type="button"
          onClick={handleNotifyVerify}
          disabled={notifying}
          className={SKETCH_BTN}
        >
          {notifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GGIcon group="object" name="book" size={14} />}
          Powiadom o weryfikacji e-mail
        </button>
      </div>

      {/* Modals */}
      {unbanTarget && (
        <div className={MODAL_SCRIM}>
          <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`}>
            <div className="gg-panel-head">
              <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-lime)' }}>Odbanuj gracza</span>
            </div>
            <div className="space-y-4 p-5">
              <p className="font-ui text-[13px] text-[var(--gg-muted)]">Czy na pewno chcesz odbanować <span className="font-bold text-[var(--gg-ink)]">{unbanTarget.username}</span>?</p>
              {unbanTarget.banReason && (
                <p className="border-l-[3px] border-[var(--gg-pink)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[12px] text-[var(--gg-muted)]">
                  <span className="gg-meta inline-block">POWÓD BANA</span><br />{unbanTarget.banReason}
                </p>
              )}
              <div className="flex gap-3">
                <button type="button" onClick={() => setUnbanTarget(null)} className={`${SKETCH_BTN} flex-1 justify-center`}>Anuluj</button>
                <button type="button" onClick={handleUnban} disabled={unbanning} className={`${CTA_LIME} flex-1`}>
                  {unbanning ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Odbanuj'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {renameTarget && (
        <div className={MODAL_SCRIM}>
          <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`}>
            <div className="gg-panel-head">
              <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>Zmień nick</span>
            </div>
            <form onSubmit={handleRename} className="space-y-4 p-5">
              <p className={META_LINE}>AKTUALNY NICK: <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{renameTarget.username}</span></p>
              <input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                placeholder="Nowy nick (3-20 znaków)"
                minLength={3}
                maxLength={20}
                pattern="[a-zA-Z0-9_]+"
                required
                className={FIELD}
              />
              <div className="flex gap-3">
                <button type="button" onClick={() => { setRenameTarget(null); setRenameValue('') }} className={`${SKETCH_BTN} flex-1 justify-center`}>Anuluj</button>
                <button type="submit" disabled={renaming} className={`${CTA_YELLOW} flex-1`}>
                  {renaming ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zapisz'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {banTarget && (
        <div className={MODAL_SCRIM}>
          <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`} style={{ borderColor: 'var(--gg-pink)' }}>
            <div className="flex items-center justify-between gap-2.5 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4.5 py-3">
              <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}>Zbanuj gracza</span>
            </div>
            <form onSubmit={handleBan} className="space-y-4 p-5">
              <p className={META_LINE}>BANOWANIE: <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{banTarget.username}</span></p>
              <input
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Powód bana (wymagany)"
                minLength={1}
                maxLength={500}
                required
                className={FIELD}
              />
              <div className="flex gap-3">
                <button type="button" onClick={() => { setBanTarget(null); setBanReason('') }} className={`${SKETCH_BTN} flex-1 justify-center`}>Anuluj</button>
                <button type="submit" disabled={banning} className={`${CTA_PINK} flex-1`} style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}>
                  {banning ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zbanuj'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User search */}
      <input
        value={userListSearch}
        onChange={(e) => setUserListSearch(e.target.value)}
        placeholder="NICK LUB E-MAIL…"
        className={`${FIELD} font-bold tracking-[1px]`}
      />

      <div className="gg-surface overflow-hidden">
        <div className="gg-panel-head">
          <span className={`flex-1 ${TH}`}>Gracz</span>
          <span className={`hidden w-[90px] flex-none sm:block ${TH}`}>Monety</span>
          <span className={`hidden w-[70px] flex-none sm:block ${TH}`}>Gemy</span>
          <span className={`w-[86px] flex-none ${TH}`}>Rola</span>
          <span className={`w-[210px] flex-none ${TH}`}>Akcje</span>
        </div>

        {users.filter((u) => {
          if (!userListSearch.trim()) return true
          const q = userListSearch.toLowerCase()
          return u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
        }).map((u) => (
          <div key={u.id} className={`${ROW} flex-wrap ${u.isBanned ? 'opacity-65' : ''}`}>
            <span className="flex h-9 w-9 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-[15px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
              {(u.displayName || u.username)[0].toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{u.displayName || u.username}</span>
                <span className={META_LINE}>@{u.username}</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className={`${META_LINE} truncate`}>{u.email} · {u.gamesPlayed} gier</span>
                <span className="inline-flex items-center gap-1 font-num text-[11px] text-[var(--gg-yellow)] tabular-nums sm:hidden">
                  <GGCurrencyIcon kind="coins" size={12} />{u.coins?.toLocaleString() ?? 0}
                </span>
                <span className="inline-flex items-center gap-1 font-num text-[11px] text-[var(--gg-cyan)] tabular-nums sm:hidden">
                  <GGCurrencyIcon kind="gems" size={12} />{u.gems ?? 0}
                </span>
                {u.isBanned && u.banReason && <span className="font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-pink)]">POWÓD: {u.banReason}</span>}
              </div>
            </div>
            <span className="hidden w-[90px] flex-none font-num text-[15px] text-[var(--gg-yellow)] tabular-nums sm:block">{u.coins?.toLocaleString() ?? 0}</span>
            <span className="hidden w-[70px] flex-none font-num text-[15px] text-[var(--gg-cyan)] tabular-nums sm:block">{u.gems ?? 0}</span>
            <span className="w-[86px] flex-none">
              {u.isBanned ? (
                <span className={`${TAPE} bg-[var(--gg-track)] text-[var(--gg-muted)]`}>BAN</span>
              ) : u.isAdmin ? (
                <span className={`${TAPE} bg-[var(--gg-pink)] text-white`}>ADMIN</span>
              ) : u.isModerator ? (
                <span className={`${TAPE} bg-[var(--gg-cyan)] text-[#141118]`}>MOD</span>
              ) : (
                <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>GRACZ</span>
              )}
            </span>
            <div className="flex w-[210px] flex-none flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => { setRenameTarget(u); setRenameValue(u.username) }}
                className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-paper)] text-[var(--gg-ink)]`}
              >
                Nazwa
              </button>
              <button
                type="button"
                onClick={() => onGrantClick(u)}
                className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-yellow)] text-[#141118]`}
              >
                Waluta
              </button>
              <button
                type="button"
                onClick={() => setBadgesTarget(u)}
                className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-purple)] text-white`}
              >
                Odznaki
              </button>
              {u.isBanned ? (
                <button
                  type="button"
                  onClick={() => setUnbanTarget(u)}
                  className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-lime)] text-[#141118]`}
                >
                  Odbanuj
                </button>
              ) : !u.isAdmin && (
                <button
                  type="button"
                  onClick={() => { setBanTarget(u); setBanReason('') }}
                  className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-pink)] text-white`}
                >
                  Ban
                </button>
              )}
              <button
                type="button"
                disabled={u.isAdmin || togglingMod === u.id}
                onClick={() => toggleMod(u)}
                className={`${MICRO_BTN} px-2 py-1 ${u.isModerator ? 'bg-[var(--gg-track)] text-[var(--gg-muted)]' : 'bg-[var(--gg-cyan)] text-[#141118]'}`}
              >
                {togglingMod === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : u.isModerator ? 'Odbierz MOD' : 'Nadaj MOD'}
              </button>
            </div>
          </div>
        ))}

        {usersLoading && (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--gg-pink)]" />
          </div>
        )}
        {!usersLoading && users.filter((u) => {
          if (!userListSearch.trim()) return true
          const q = userListSearch.toLowerCase()
          return u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
        }).length === 0 && (
          <GGEmptyState
            className="py-11"
            icon={<GGIcon group="emoji" name="smiley" size={44} className="opacity-60" />}
            title="pusto"
            hint="BRAK UŻYTKOWNIKÓW"
          />
        )}
      </div>

      {/* Pagination */}
      {usersTotal > USERS_PAGE_SIZE && !userListSearch.trim() && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={usersPage <= 1 || usersLoading}
            onClick={() => fetchUsers(usersPage - 1)}
            className={SKETCH_BTN}
          >
            <GGIcon group="ui" name="arrow-left" size={13} /> Poprzednia
          </button>
          <span className="px-2 font-num text-[15px] text-[var(--gg-ink)] tabular-nums">
            {usersPage} / {Math.ceil(usersTotal / USERS_PAGE_SIZE)}
          </span>
          <button
            type="button"
            disabled={usersPage >= Math.ceil(usersTotal / USERS_PAGE_SIZE) || usersLoading}
            onClick={() => fetchUsers(usersPage + 1)}
            className={SKETCH_BTN}
          >
            Następna <GGIcon group="ui" name="arrow-right" size={13} />
          </button>
        </div>
      )}

      {badgesTarget && <BadgesModal user={badgesTarget} onClose={() => setBadgesTarget(null)} />}
    </>
  )
}
