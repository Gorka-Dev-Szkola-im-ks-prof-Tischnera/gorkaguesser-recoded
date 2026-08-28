'use client'

import { useEffect, useState, useRef, type ReactNode } from 'react'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import LocationPicker from '@/features/moderation/LocationPicker'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import type { Floor } from '@/lib/constants'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GGIcon, GGCurrencyIcon, GGEmptyState } from '@/components/gg'

/* ── The admin voice ──────────────────────────────────────────────────────
   This screen is a working tool, so it leans on the flat/dense end of the
   design: hard edges and dashed row rules instead of the heavy halo card,
   status tape instead of pill badges, Palamecia on every figure, and tilt
   kept to a fraction of a degree so long tables stay readable.
   ─────────────────────────────────────────────────────────────────────── */

/** Mono micro-caption; `gg-meta` where the copy is already upper-case. */
const META_LINE = 'font-mono text-[9px] font-bold tracking-[1px] text-[var(--gg-meta)]'

/** Table column head inside a `gg-panel-head` bar. */
const TH = 'font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE]'

/** A table row: dashed tape rule underneath, nothing else. */
const ROW = 'flex items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2.5 last:border-b-0'

/** Status tape — hard colour block, black edge, offset shadow. */
const TAPE =
  'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'

/** Micro action button in a dense row. Pair with a background + ink class. */
const MICRO_BTN =
  'inline-flex cursor-pointer items-center gap-1 border-2 border-[var(--gg-edge)] font-mono text-[9px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-40'

/** Dashed outline button — the design's IMPORT CSV / EKSPORT voice. */
const SKETCH_BTN =
  'inline-flex cursor-pointer items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-not-allowed disabled:opacity-50'

/** Loud primary. `tone` swaps the block colour; pink is the default voice. */
const CTA_PINK =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'
const CTA_LIME =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'
const CTA_YELLOW =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'

/** Dashed sketch field — inputs in the design are drawn, not moulded. */
const FIELD_BASE =
  'w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]'
const FIELD = `${FIELD_BASE} font-mono text-[13px]`

/** Native <select> dressed as a sketch field. */
const SELECT =
  'w-full appearance-none border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none focus:border-solid focus:border-[var(--gg-pink)]'

/** Scrim + die-cut dialog shell shared by every modal on this screen. */
const MODAL_SCRIM = 'fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgb(11_7_19_/_0.78)] p-4 pt-8'
const MODAL_BOX =
  '-rotate-[0.4deg] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]'

/** The rail button in the tab bar: dashed and quiet, then a hard yellow plate. */
const ADMIN_TAB = [
  'h-auto flex-none cursor-pointer gap-2 rounded-none border-2 border-transparent px-3 py-2',
  'font-ui text-[13px] font-bold uppercase tracking-[0.5px]',
  'text-[#C2B2D8] dark:text-[#C2B2D8]',
  'transition-all duration-150 hover:text-[var(--gg-pink)] dark:hover:text-[var(--gg-pink)]',
  'data-active:-rotate-1',
  'data-active:border-[var(--gg-edge)] dark:data-active:border-[var(--gg-edge)]',
  'data-active:bg-[var(--gg-yellow)] dark:data-active:bg-[var(--gg-yellow)]',
  'data-active:text-[#141118] dark:data-active:text-[#141118]',
  'group-data-[variant=default]/tabs-list:data-active:shadow-[2px_3px_0_rgb(0_0_0_/_0.45)]',
].join(' ')

interface Panorama { id: number; name: string; floor: number; x: number; y: number; panoramaPath: string; isActive: boolean; createdAt: string; validFloors?: string }

interface DayPoint { date: string; count: number }

interface Stats {
  totalUsers: number
  totalGames: number
  totalPanoramas: number
  totalPlaytimeMs: number
  avgPlaytimeMsPerPlayer: number
  totalCoinsInCirculation: number
  totalGemsInCirculation: number
  totalCoinsEarnedAllTime: number
  totalInventoryItems: number
  totalAdRewards: number
  totalQuestCompletions: number
  totalQuestClaims: number
  totalVersusGames: number
  totalVersusWins: number
  activeToday: number
  activeLast7Days: number
  activeLast30Days: number
  bannedUsers: number
  totalRoundsPlayed: number
  avgScorePerRound: number
  avgDistancePerRound: number
  registrationsPerDay: DayPoint[]
  gamesPerDay: DayPoint[]
  dauPerDay: DayPoint[]
  coinsPerDay: { date: string; coins: number; xp: number }[]
  hardestPanoramas: {
    panoramaId: number
    name: string
    floor: number
    building: string
    avgScore: number
    avgDistance: number | null
    wrongFloorRate: number
    guesses: number
  }[]
}
interface AdminUser { id: number; username: string; displayName: string; email: string; isAdmin: boolean; isModerator: boolean; isBanned: boolean; banReason: string | null; createdAt: string; gamesPlayed: number; coins: number; gems: number }
interface AdminCosmetic { id: number; name: string; description: string; icon: string; imageUrl: string | null; category: string; itemType: string; rarity: string; isPermanent: boolean; price: number; currency: string; onSale: boolean; salePercent: number; saleEndsAt: string | null; isActive: boolean; isDailyFree: boolean; requiresItemId: number | null; particleColor: string | null; particleImageUrl: string | null; titleEffect: string | null }
interface AdminCode { id: number; code: string; type: string; coins: number; gems: number; isActive: boolean; createdAt: string; expiresAt: string | null; _count: { redemptions: number }; redemptions: { userId: number; user: { username: string }; redeemedAt: string }[] }

function formatDuration(ms: number): string {
  if (ms <= 0) return '0 min'
  const totalMinutes = Math.floor(ms / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  if (hours < 24) return `${hours}h ${minutes}m`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

/** Empty-chart placeholder in the design's micro-caption voice. */
function NoChartData() {
  return (
    <div className="flex h-20 items-center justify-center">
      <span className="gg-meta">BRAK DANYCH</span>
    </div>
  )
}

/**
 * Hard-edged trend line: no gradient wash, a flat tint under a 2px stroke and
 * square vertices, ruled against the dashed tape colour.
 */
function MiniLineChart({ data, color = 'var(--gg-purple)' }: { data: DayPoint[]; color?: string }) {
  if (!data.length) return <NoChartData />
  const W = 300, H = 80, PAD = 10
  const maxVal = Math.max(...data.map(d => d.count), 1)
  const xs = data.map((_, i) => PAD + (i / Math.max(data.length - 1, 1)) * (W - PAD * 2))
  const ys = data.map(d => PAD + (1 - d.count / maxVal) * (H - PAD * 2))
  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')
  const area = `M${xs[0].toFixed(1)},${H - PAD} ${line.slice(1)} L${xs[xs.length - 1].toFixed(1)},${H - PAD}Z`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full" preserveAspectRatio="none" role="img" aria-label="Wykres trendu">
      {[0.25, 0.5, 0.75, 1].map(f => (
        <line key={f} x1={PAD} y1={PAD + (1 - f) * (H - PAD * 2)} x2={W - PAD} y2={PAD + (1 - f) * (H - PAD * 2)} stroke="var(--gg-rule)" strokeWidth="1" strokeDasharray="4 5" />
      ))}
      <path d={area} fill={color} opacity="0.18" />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="miter" />
      {xs.map((x, i) => (
        <rect key={i} x={x - 2} y={ys[i] - 2} width="4" height="4" fill={color} stroke="var(--gg-edge)" strokeWidth="1">
          <title>{data[i].date}: {data[i].count}</title>
        </rect>
      ))}
    </svg>
  )
}

/**
 * The design's bar chart, drawn as real elements rather than SVG so every bar
 * keeps its black edge and hard offset shadow.
 */
function MiniBarChart({ data, color = 'var(--gg-purple)' }: { data: DayPoint[]; color?: string }) {
  if (!data.length) return <NoChartData />
  const maxVal = Math.max(...data.map(d => d.count), 1)
  return (
    <div className="flex h-20 items-end gap-[3px]">
      {data.map((d, i) => (
        <span
          key={i}
          title={`${d.date}: ${d.count}`}
          className="min-w-[3px] flex-1 border-2 border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
          style={{ height: `${Math.max((d.count / maxVal) * 100, 3)}%`, background: color }}
        />
      ))}
    </div>
  )
}

/** Inset track + hard-edged accent fill + Palamecia figure. */
function HorizBarChart({ data, color = 'var(--gg-purple)' }: { data: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(...data.map(d => d.value), 1)
  return (
    <div className="space-y-2.5">
      {data.map(d => (
        <div key={d.label} className="flex items-center gap-2.5">
          <span className="w-32 shrink-0 truncate font-ui text-[12px] text-[var(--gg-muted)]">{d.label}</span>
          <div className="h-3 flex-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
            <div className="h-full" style={{ width: `${(d.value / max) * 100}%`, background: color }} />
          </div>
          <span className="w-14 shrink-0 text-right font-num text-[14px] text-[var(--gg-ink)] tabular-nums">{d.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  )
}

/** A KPI tile: die-cut card, icon + micro-label, Palamecia figure, delta line. */
function StatCard({ icon, label, value, sub, accent, tilt = 0 }: { icon: ReactNode; label: string; value: string | number; sub?: string; accent?: string; tilt?: number }) {
  return (
    <div
      className="gg-surface px-4 py-3.5"
      style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined }}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex-none">{icon}</span>
        <span className="gg-meta truncate">{label}</span>
      </div>
      <p className="mt-2 truncate font-num text-[26px] leading-none tabular-nums" style={{ color: accent ?? 'var(--gg-ink)' }}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {sub && <p className={`mt-1.5 truncate ${META_LINE}`}>{sub}</p>}
    </div>
  )
}

export default function AdminPage() {
  const { data: session } = useSession()
  const isModOnly = !session?.user?.isAdmin && !!session?.user?.isModerator
  const [panoramas, setPanoramas] = useState<Panorama[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [usersTotal, setUsersTotal] = useState(0)
  const [usersPage, setUsersPage] = useState(1)
  const [usersLoading, setUsersLoading] = useState(false)
  const USERS_PAGE_SIZE = 50
  const [uploading, setUploading] = useState(false)
  const [togglingMod, setTogglingMod] = useState<number | null>(null)
  const [grantTarget, setGrantTarget] = useState<AdminUser | null>(null)
  const [grantCoins, setGrantCoins] = useState('')
  const [grantGems, setGrantGems] = useState('')
  const [granting, setGranting] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pickerValue, setPickerValue] = useState<{ x: number; y: number; floor: Floor }>({ x: 100, y: 100, floor: 1 })
  const [pickerSet, setPickerSet] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [notifying, setNotifying] = useState(false)

  // Compose email tab
  const [composeTo, setComposeTo] = useState('')
  const [composeSubject, setComposeSubject] = useState('')
  const [composeBody, setComposeBody] = useState('')
  const [sendingEmail, setSendingEmail] = useState(false)
  const [userSearch, setUserSearch] = useState('')

  const filteredUsers = userSearch.trim().length > 0
    ? users.filter((u) =>
        u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase())
      ).slice(0, 6)
    : []

  async function handleSendEmail(e: React.FormEvent) {
    e.preventDefault()
    setSendingEmail(true)
    try {
      const res = await fetch('/api/admin/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: composeTo, subject: composeSubject, body: composeBody }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Email wysłany do ${composeTo}`)
        setComposeTo('')
        setComposeSubject('')
        setComposeBody('')
        setUserSearch('')
      } else {
        toast.error(j.error ?? 'Błąd wysyłania')
      }
    } finally {
      setSendingEmail(false)
    }
  }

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

  // Codes tab
  const [codes, setCodes] = useState<AdminCode[]>([])
  const [codesLoading, setCodesLoading] = useState(false)
  const [genCount, setGenCount] = useState('5')
  const [genCoins, setGenCoins] = useState('100')
  const [genGems, setGenGems] = useState('0')
  const [generating, setGenerating] = useState(false)
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([])
  const [manualCode, setManualCode] = useState('')
  const [manualType, setManualType] = useState<'one_time' | 'permanent'>('one_time')
  const [manualCoins, setManualCoins] = useState('0')
  const [manualGems, setManualGems] = useState('0')
  const [addingCode, setAddingCode] = useState(false)
  const [codeSearch, setCodeSearch] = useState('')

  // Edit existing panorama
  const [editPanorama, setEditPanorama] = useState<Panorama | null>(null)
  const [editName, setEditName] = useState('')
  const [editPickerValue, setEditPickerValue] = useState<{ x: number; y: number; floor: Floor }>({ x: 0.5, y: 0.5, floor: 1 })
  const [editSaving, setEditSaving] = useState(false)
  const [editMultiFloor, setEditMultiFloor] = useState(false)
  const [editValidFloors, setEditValidFloors] = useState<number[]>([])

  function openEdit(p: Panorama) {
    setEditPanorama(p)
    setEditName(p.name)
    setEditPickerValue({ x: p.x, y: p.y, floor: p.floor as Floor })
    const vf = (() => { try { return JSON.parse(p.validFloors ?? '[]') } catch { return [] } })()
    setEditMultiFloor(Array.isArray(vf) && vf.length > 1)
    setEditValidFloors(Array.isArray(vf) && vf.length > 0 ? vf : [p.floor])
  }

  function toggleEditFloor(floor: number) {
    setEditValidFloors((prev) =>
      prev.includes(floor) ? prev.filter((f) => f !== floor) : [...prev, floor].sort()
    )
  }

  async function handleEditSave() {
    if (!editPanorama) return
    setEditSaving(true)
    try {
      const validFloors = editMultiFloor && editValidFloors.length > 0
        ? editValidFloors
        : [editPickerValue.floor]
      const res = await fetch(`/api/admin/panoramas/${editPanorama.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName, floor: editPickerValue.floor, x: editPickerValue.x, y: editPickerValue.y, validFloors }),
      })
      if (res.ok) {
        const updated = await res.json()
        setPanoramas((prev) => prev.map((p) => p.id === updated.id ? { ...p, ...updated } : p))
        toast.success('Zapisano')
        setEditPanorama(null)
      } else {
        const j = await res.json()
        toast.error(j.error ?? 'Błąd zapisu')
      }
    } finally {
      setEditSaving(false)
    }
  }

  // Cosmetics
  const [cosmetics, setCosmetics] = useState<AdminCosmetic[]>([])
  const [showAddCosmetic, setShowAddCosmetic] = useState(false)
  const [editingCosmetic, setEditingCosmetic] = useState<AdminCosmetic | null>(null)
  const [saleTarget, setSaleTarget] = useState<AdminCosmetic | null>(null)
  const [savingCosmetic, setSavingCosmetic] = useState(false)
  const [unbanTarget, setUnbanTarget] = useState<AdminUser | null>(null)
  const [unbanning, setUnbanning] = useState(false)
  const [renameTarget, setRenameTarget] = useState<AdminUser | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null)
  const [banReason, setBanReason] = useState('')
  const [banning, setBanning] = useState(false)
  const [userListSearch, setUserListSearch] = useState('')
  const [resettingShop, setResettingShop] = useState(false)
  const [resettingSeason, setResettingSeason] = useState(false)
  const [lastSeasonReset, setLastSeasonReset] = useState<{ closedSeason: number; newSeason: number; snapshotCount: number } | null>(null)
  const [exportingZip, setExportingZip] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importRestoreCoins, setImportRestoreCoins] = useState(false)
  const [importRestoreGems, setImportRestoreGems] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ updated: number; skipped: number; total: number; errors: string[] } | null>(null)
  const importFileRef = useRef<HTMLInputElement>(null)
  const [cosImagePreview, setCosImagePreview] = useState<string | null>(null)
  const [cosParticlePreview, setCosParticlePreview] = useState<string | null>(null)
  const [cosCategory, setCosCategory] = useState<string>('avatar_frame')
  const cosFileRef = useRef<HTMLInputElement>(null)
  const cosParticleFileRef = useRef<HTMLInputElement>(null)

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

  async function handleGenerateCodes() {
    const count = parseInt(genCount)
    const coins = parseInt(genCoins) || 0
    const gems = parseInt(genGems) || 0
    if (!count || count < 1) return
    setGenerating(true)
    try {
      const res = await fetch('/api/admin/codes/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count, coins, gems }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error ?? 'Błąd'); return }
      setGeneratedCodes(data.codes)
      const fresh = await fetch('/api/admin/codes').then((r) => r.json())
      setCodes(fresh)
      toast.success(`Wygenerowano ${data.codes.length} kodów`)
    } catch { toast.error('Błąd połączenia') }
    finally { setGenerating(false) }
  }

  async function handleAddCode() {
    const coins = parseInt(manualCoins) || 0
    const gems = parseInt(manualGems) || 0
    setAddingCode(true)
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: manualCode || undefined, type: manualType, coins, gems }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error ?? 'Błąd'); return }
      setCodes((prev) => [data, ...prev])
      setManualCode('')
      setManualCoins('0')
      setManualGems('0')
      toast.success(`Dodano kod: ${data.code}`)
    } catch { toast.error('Błąd połączenia') }
    finally { setAddingCode(false) }
  }

  async function handleDeactivateCode(id: number) {
    try {
      const res = await fetch(`/api/admin/codes/${id}`, { method: 'DELETE' })
      if (!res.ok) { toast.error('Nie udało się dezaktywować'); return }
      setCodes((prev) => prev.map((c) => c.id === id ? { ...c, isActive: false } : c))
      toast.success('Kod dezaktywowany')
    } catch { toast.error('Błąd połączenia') }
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

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault()
    if (!grantTarget) return
    const coins = parseInt(grantCoins) || 0
    const gems = parseInt(grantGems) || 0
    if (coins === 0 && gems === 0) { toast.error('Podaj przynajmniej jedną wartość'); return }
    setGranting(true)
    try {
      const res = await fetch(`/api/admin/users/${grantTarget.id}/grant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coins: coins || undefined, gems: gems || undefined }),
      })
      const j = await res.json()
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === grantTarget.id ? { ...u, coins: j.coins, gems: j.gems } : u))
        toast.success(`Dodano ${coins > 0 ? `${coins} monet ` : ''}${gems > 0 ? `${gems} gemów ` : ''}dla ${grantTarget.username}`)
        setGrantTarget(null)
        setGrantCoins('')
        setGrantGems('')
      } else {
        toast.error(j.error)
      }
    } finally {
      setGranting(false)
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

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setPickerSet(false)
  }

  function handlePickerChange(x: number, y: number, floor: Floor) {
    setPickerValue({ x, y, floor })
    setPickerSet(true)
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const file = fileRef.current?.files?.[0]
    if (!file) { toast.error('Wybierz plik'); return }
    if (!pickerSet) { toast.error('Kliknij na mapie, aby ustawić lokalizację'); return }

    const meta = {
      name: data.get('name') as string,
      floor: pickerValue.floor,
      x: pickerValue.x,
      y: pickerValue.y,
    }

    const fd = new FormData()
    fd.append('panorama', file)
    fd.append('meta', JSON.stringify(meta))

    setUploading(true)
    try {
      const res = await fetch('/api/admin/panoramas', { method: 'POST', body: fd })
      const j = await res.json()
      if (res.ok) {
        toast.success('Panorama dodana!')
        setPanoramas((prev) => [j, ...prev])
        e.currentTarget.reset()
        setPreviewUrl(null)
        setPickerSet(false)
        setPickerValue({ x: 100, y: 100, floor: 1 })
      } else toast.error(j.error)
    } finally { setUploading(false) }
  }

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

  async function handleSaveCosmetic(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSavingCosmetic(true)
    try {
      const form = new FormData(e.currentTarget)
      if (cosFileRef.current?.files?.[0]) {
        form.set('imageFile', cosFileRef.current.files[0])
      }
      if (cosParticleFileRef.current?.files?.[0]) {
        form.set('particleFile', cosParticleFileRef.current.files[0])
      }
      const url = editingCosmetic ? `/api/admin/cosmetics/${editingCosmetic.id}` : '/api/admin/cosmetics'
      const method = editingCosmetic ? 'PUT' : 'POST'
      const res = await fetch(url, { method, body: form })
      const j = await res.json()
      if (res.ok) {
        toast.success(editingCosmetic ? 'Zaktualizowano' : 'Dodano kosmetyk')
        setCosmetics((prev) => editingCosmetic
          ? prev.map((c) => c.id === j.id ? j : c)
          : [j, ...prev]
        )
        setShowAddCosmetic(false)
        setEditingCosmetic(null)
        setCosImagePreview(null)
      } else {
        toast.error(j.error)
      }
    } finally {
      setSavingCosmetic(false)
    }
  }

  async function handleSoftDelete(id: number) {
    const res = await fetch(`/api/admin/cosmetics/${id}`, { method: 'DELETE' })
    if (res.ok) {
      setCosmetics((prev) => prev.map((c) => c.id === id ? { ...c, isActive: false } : c))
      toast.success('Dezaktywowano')
    }
  }

  async function handleSetSale(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!saleTarget) return
    const form = new FormData(e.currentTarget)
    const res = await fetch(`/api/admin/cosmetics/${saleTarget.id}/sale`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ salePercent: parseInt(form.get('salePercent') as string), saleEndsAt: form.get('saleEndsAt') }),
    })
    const j = await res.json()
    if (res.ok) {
      setCosmetics((prev) => prev.map((c) => c.id === j.id ? j : c))
      setSaleTarget(null)
      toast.success('Wyprzedaż ustawiona')
    } else {
      toast.error(j.error)
    }
  }

  async function handleExportZip() {
    setExportingZip(true)
    try {
      const res = await fetch('/api/admin/season-export')
      if (!res.ok) { toast.error('Błąd eksportu'); return }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const cd = res.headers.get('Content-Disposition') ?? ''
      const match = cd.match(/filename="([^"]+)"/)
      a.href = url
      a.download = match?.[1] ?? 'gorkaguesser-backup.zip'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Plik ZIP pobrany')
    } catch { toast.error('Błąd połączenia') }
    finally { setExportingZip(false) }
  }

  async function handleImportPlayers(e: React.FormEvent) {
    e.preventDefault()
    if (!importFile) { toast.error('Wybierz plik players.json'); return }
    setImporting(true)
    setImportResult(null)
    try {
      const text = await importFile.text()
      let parsed: { players?: unknown }
      try { parsed = JSON.parse(text) } catch { toast.error('Nieprawidłowy plik JSON'); return }
      const players = Array.isArray(parsed) ? parsed : (parsed.players ?? [])
      if (!Array.isArray(players) || players.length === 0) { toast.error('Brak graczy w pliku'); return }
      const res = await fetch('/api/admin/import-players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ players, restoreCoins: importRestoreCoins, restoreGems: importRestoreGems }),
      })
      const j = await res.json()
      if (res.ok) {
        setImportResult(j)
        toast.success(`Zaimportowano ${j.updated} graczy (pominięto ${j.skipped})`)
      } else {
        toast.error(j.error ?? 'Błąd importu')
      }
    } catch { toast.error('Błąd przetwarzania pliku') }
    finally { setImporting(false) }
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
        <span className="rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-0.5 font-mono text-[9px] font-bold tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">
          {isModOnly ? 'MOD' : 'ADMIN'}
        </span>
        <span className="ml-auto inline-flex items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          <span aria-hidden className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
          <span className="font-num text-[13px] tabular-nums">{stats?.activeToday ?? 0}</span> AKTYWNYCH DZIŚ
        </span>
      </div>

      {/* Sub-panels that live on their own routes.
          Both are content editors rather than dashboards, and neither belongs
          inside this file: it is already 2,300 lines across eight tabs, and a
          ninth would make every future diff here unreviewable. They sit under
          the same /admin prefix, so the same guard in proxy.ts covers them. */}
      {!isModOnly && (
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/lern-map"
            className="inline-flex items-center gap-2 -rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-3.5 py-2 font-display text-[13px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <GGIcon group="fun" name="target" size={16} />
            Plan szkoły — edytor
          </Link>
          <Link
            href="/admin/puzzle"
            className="inline-flex items-center gap-2 rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-display text-[13px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <GGIcon group="fun" name="dice" size={16} />
            Puzzle dnia
          </Link>
        </div>
      )}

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
          {!isModOnly && <TabsTrigger value="codes" className={ADMIN_TAB}><GGIcon group="object" name="key" size={16} /> Kody</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="email" className={ADMIN_TAB}><GGIcon group="object" name="book" size={16} /> E-mail</TabsTrigger>}
        </TabsList>

        <TabsContent value="panoramas" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="gg-meta">
              <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{panoramas.length}</span> PANORAM
            </span>
            <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
              W GRZE: {panoramas.filter((p) => p.isActive).length}
            </span>
            <span className={`${TAPE} bg-[var(--gg-track)] text-[var(--gg-muted)]`}>
              UKRYTE: {panoramas.filter((p) => !p.isActive).length}
            </span>
          </div>

          <div className="gg-surface overflow-hidden">
            <div className="gg-panel-head">
              <span className={`w-[62px] flex-none ${TH}`}>Podgl.</span>
              <span className={`flex-1 ${TH}`}>Nazwa</span>
              <span className={`hidden w-[110px] flex-none sm:block ${TH}`}>Pozycja</span>
              <span className={`w-[86px] flex-none ${TH}`}>Status</span>
              <span className={`w-[52px] flex-none text-right ${TH}`}>Akcje</span>
            </div>
            {panoramas.map((p) => (
              <div key={p.id} className={`${ROW} ${!p.isActive ? 'opacity-60' : ''}`}>
                <div className="relative h-[42px] w-[62px] flex-none overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                  <Image src={p.panoramaPath} alt={p.name} fill className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{p.name}</p>
                  <p className={META_LINE}>PIĘTRO {p.floor} · x {Math.round(p.x)} · y {Math.round(p.y)}</p>
                </div>
                <span className="hidden w-[110px] flex-none font-num text-[14px] text-[var(--gg-ink)] tabular-nums sm:block">
                  {Math.round(p.x)} · {Math.round(p.y)}
                </span>
                <span className="w-[86px] flex-none">
                  <span className={`${TAPE} ${p.isActive ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                    {p.isActive ? 'Aktywna' : 'Ukryta'}
                  </span>
                </span>
                <span className="flex w-[52px] flex-none justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    title="Edytuj"
                    className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                  >
                    <GGIcon group="fun" name="paintbrush" size={20} alt="Edytuj" />
                  </button>
                  {!isModOnly && (
                    <button
                      type="button"
                      onClick={() => toggleActive(p)}
                      title={p.isActive ? 'Ukryj panoramę' : 'Przywróć panoramę'}
                      className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                    >
                      <GGIcon group="fun" name={p.isActive ? 'cross' : 'checkmark'} size={20} alt={p.isActive ? 'Ukryj' : 'Przywróć'} />
                    </button>
                  )}
                </span>
              </div>
            ))}
            {panoramas.length === 0 && (
              <GGEmptyState
                className="py-11"
                icon={<GGIcon group="nature" name="mountain" size={44} ink className="opacity-50" />}
                title="brak panoram"
                hint="DODAJ PIERWSZĄ LOKACJĘ"
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="upload" className="mt-4">
          <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
            <div className="gg-panel-head">
              <span className="font-num text-[13px] tracking-[2px] text-white">DODAJ PANORAMĘ</span>
              <span className={TH}>JPG / PNG · 2:1</span>
            </div>
            <form onSubmit={handleUpload} className="space-y-4 p-4 sm:p-5">
              <label className="gg-graph flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] p-4 text-center">
                <GGIcon group="nature" name="mountain" size={42} ink className="opacity-70" />
                <span className="font-ui text-sm font-bold text-[var(--gg-ink)]">
                  {previewUrl ? 'Plik wybrany — wybierz ponownie, aby zmienić' : 'Wgraj plik equirectangular 2:1'}
                </span>
                <span className="gg-meta">JPG / PNG · MAX 20 MB</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  required
                  onChange={handleFileSelect}
                  className="mt-1 max-w-full cursor-pointer font-mono text-[11px] text-[var(--gg-muted)] file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1.5 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="gg-meta">NAZWA LOKACJI</span>
                  <input id="name" name="name" required placeholder="np. Sala 205" className={`${FIELD_BASE} font-ui text-sm font-bold`} />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="gg-meta">PIĘTRO</span>
                  <input id="floor" name="floor" type="number" min={1} max={5} defaultValue={1} required className={FIELD} />
                </label>
              </div>

              {/* Coordinate picker — pan, zoom, click to set location */}
              <div className="flex flex-col gap-1.5">
                <span className="gg-meta">LOKALIZACJA NA MAPIE — PRZECIĄGNIJ = PAN, SCROLL = ZOOM, KLIK = PINEZKA</span>
                <LocationPicker value={pickerValue} onChange={handlePickerChange} />
                {pickerSet
                  ? <span className={`${TAPE} self-start bg-[var(--gg-lime)] text-[#141118]`}>PIĘTRO {pickerValue.floor} · x {Math.round(pickerValue.x)} · y {Math.round(pickerValue.y)}</span>
                  : <span className={`${TAPE} self-start bg-[var(--gg-yellow)] text-[#141118]`}>USTAW PINEZKĘ CELU NA MAPIE</span>}
              </div>

              <button type="submit" disabled={uploading} className={CTA_LIME}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="ui" name="arrow-up" size={16} />}
                Dodaj do gry
              </button>
            </form>
          </div>
        </TabsContent>

        <TabsContent value="stats" className="mt-4">
          {!stats ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" /></div>
          ) : (
            <div className="space-y-5">

              {/* ── Row 1: Core counters ── */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard tilt={-0.6} icon={<GGIcon group="emoji" name="smiley" size={24} />} label="Użytkownicy" value={stats.totalUsers} />
                <StatCard tilt={0.5} icon={<GGIcon group="fun" name="dice" size={24} />} label="Rozegrane gry" value={stats.totalGames} />
                <StatCard tilt={-0.4} icon={<GGIcon group="nature" name="fire" size={24} />} label="Aktywni dziś" value={stats.activeToday} accent="var(--gg-lime)" />
                <StatCard tilt={0.6} icon={<GGIcon group="ui" name="lightning-bolt" size={24} />} label="Aktywni (7 dni)" value={stats.activeLast7Days} accent="var(--gg-cyan)" />
              </div>

              {/* ── Row 2: Playtime & rounds ── */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard tilt={0.5} icon={<GGIcon group="fun" name="hourglass" size={24} />} label="Łączny czas gry" value={formatDuration(stats.totalPlaytimeMs)} />
                <StatCard tilt={-0.5} icon={<GGIcon group="fun" name="hourglass" size={24} />} label="Śr. czas / gracz" value={formatDuration(stats.avgPlaytimeMsPerPlayer)} />
                <StatCard tilt={0.4} icon={<GGIcon group="fun" name="chart" size={24} />} label="Rozegrane rundy" value={stats.totalRoundsPlayed} />
                <StatCard tilt={-0.6} icon={<GGIcon group="nature" name="mountain" size={24} />} label="Panoramy aktywne" value={stats.totalPanoramas} accent="var(--gg-yellow)" />
              </div>

              {/* ── Row 3: Economy ── */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard tilt={-0.4} icon={<GGCurrencyIcon kind="coins" size={24} />} label="Monety w obiegu" value={stats.totalCoinsInCirculation} accent="var(--gg-yellow)" />
                <StatCard tilt={0.6} icon={<GGCurrencyIcon kind="gems" size={24} />} label="Gemy w obiegu" value={stats.totalGemsInCirculation} accent="var(--gg-cyan)" />
                <StatCard tilt={-0.5} icon={<GGCurrencyIcon kind="coins" size={24} />} label="Monety zarobione (gry)" value={stats.totalCoinsEarnedAllTime} accent="var(--gg-yellow)" />
                <StatCard tilt={0.4} icon={<GGIcon group="object" name="shopping-cart" size={24} />} label="Zakupy w sklepie" value={stats.totalInventoryItems} />
              </div>

              {/* ── Row 4: Quests / versus / misc ── */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard tilt={0.5} icon={<GGIcon group="fun" name="trophy" size={24} />} label="Ukończone zadania" value={stats.totalQuestCompletions} accent="var(--gg-purple)" />
                <StatCard tilt={-0.6} icon={<GGIcon group="fun" name="gift" size={24} />} label="Odebrane nagrody zadań" value={stats.totalQuestClaims} accent="var(--gg-purple)" />
                <StatCard tilt={0.4} icon={<GGIcon group="emoji" name="fist-bump" size={24} />} label="Gry versus" value={stats.totalVersusGames} accent="var(--gg-pink)" />
                <StatCard tilt={-0.4} icon={<GGIcon group="fun" name="rocket" size={24} />} label="Nagrody z reklam" value={stats.totalAdRewards} />
              </div>

              {/* ── Charts row ── */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[13px] tracking-[2px] text-white">NOWE REJESTRACJE · 30 DNI</span>
                  </div>
                  <div className="p-4">
                    <MiniBarChart data={stats.registrationsPerDay} color="var(--gg-purple)" />
                    <p className="mt-2 gg-meta">
                      ŁĄCZNIE <span className="font-num text-[15px] text-[var(--gg-purple)] tabular-nums">{stats.registrationsPerDay.reduce((s, d) => s + d.count, 0)}</span> NOWYCH
                    </p>
                  </div>
                </div>

                <div className="gg-surface rotate-[0.4deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[13px] tracking-[2px] text-white">GRY DZIENNIE · 30 DNI</span>
                  </div>
                  <div className="p-4">
                    <MiniLineChart data={stats.gamesPerDay} color="var(--gg-lime)" />
                    <p className="mt-2 gg-meta">
                      DZIŚ <span className="font-num text-[15px] text-[var(--gg-lime)] tabular-nums">{stats.gamesPerDay.at(-1)?.count ?? 0}</span> GIER
                    </p>
                  </div>
                </div>

                <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[13px] tracking-[2px] text-white">AKTYWNI (DAU) · 30 DNI</span>
                  </div>
                  <div className="p-4">
                    <MiniLineChart data={stats.dauPerDay} color="var(--gg-cyan)" />
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <span className="gg-meta">DZIŚ <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{stats.activeToday}</span></span>
                      <span className="gg-meta">7D <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{stats.activeLast7Days}</span></span>
                      <span className="gg-meta">30D <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{stats.activeLast30Days}</span></span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Coins earned per day ── */}
              <div className="gg-surface overflow-hidden">
                <div className="gg-panel-head">
                  <span className="font-num text-[13px] tracking-[2px] text-white">MONETY ZAROBIONE DZIENNIE · 30 DNI</span>
                  <span className="font-mono text-[9px] font-bold tracking-[1px] text-[var(--gg-yellow)]">
                    {stats.coinsPerDay.reduce((s, d) => s + d.coins, 0).toLocaleString()} M
                  </span>
                </div>
                <div className="p-4">
                  <MiniBarChart
                    data={stats.coinsPerDay.map(d => ({ date: d.date, count: d.coins }))}
                    color="var(--gg-yellow)"
                  />
                  <p className="mt-2 gg-meta">ŁĄCZNIE W OSTATNICH 30 DNIACH</p>
                </div>
              </div>

              {/* ── Avg scores ── */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[13px] tracking-[2px] text-white">STATYSTYKI RUND</span>
                  </div>
                  <div className="space-y-3.5 p-4">
                    <HorizBarChart
                      data={[
                        { label: 'Śr. wynik / rundę', value: stats.avgScorePerRound },
                        { label: 'Śr. odległość (px)', value: stats.avgDistancePerRound },
                      ]}
                      color="var(--gg-purple)"
                    />
                    <div className="grid grid-cols-3 gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
                      <div className="text-center">
                        <p className="font-num text-[20px] text-[var(--gg-purple)] tabular-nums">{stats.avgScorePerRound}</p>
                        <span className="gg-meta">ŚR. PKT/RUNDĘ</span>
                      </div>
                      <div className="text-center">
                        <p className="font-num text-[20px] text-[var(--gg-pink)] tabular-nums">{stats.avgDistancePerRound}</p>
                        <span className="gg-meta">ŚR. ODLEGŁOŚĆ</span>
                      </div>
                      <div className="text-center">
                        <p className="font-num text-[20px] text-[var(--gg-yellow)] tabular-nums">{stats.totalRoundsPlayed.toLocaleString()}</p>
                        <span className="gg-meta">RUND OGÓŁEM</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="gg-surface rotate-[0.4deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[13px] tracking-[2px] text-white">STAN KONT</span>
                  </div>
                  <div className="p-4">
                    <HorizBarChart
                      data={[
                        { label: 'Aktywni (30 dni)', value: stats.activeLast30Days },
                        { label: 'Aktywni (7 dni)', value: stats.activeLast7Days },
                        { label: 'Aktywni dziś', value: stats.activeToday },
                        { label: 'Zbanowani', value: stats.bannedUsers },
                      ]}
                      color="var(--gg-cyan)"
                    />
                  </div>
                </div>
              </div>

              {/* ── Najtrudniejsze lokacje ── */}
              <div className="gg-surface overflow-hidden">
                <div className="gg-panel-head">
                  <span className="font-num text-[13px] tracking-[2px] text-white">NAJTRUDNIEJSZE LOKACJE · TOP 10</span>
                </div>
                {stats.hardestPanoramas.length === 0 ? (
                  <GGEmptyState
                    className="py-10"
                    icon={<GGIcon group="emoji" name="ghost" size={40} className="opacity-65" />}
                    title="za mało danych"
                    hint="POTRZEBA MIN. 3 ZGADNIĘĆ"
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px]">
                      <thead>
                        <tr className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)]">
                          <th className={`w-8 px-3 py-2 text-left ${TH}`}>#</th>
                          <th className={`px-3 py-2 text-left ${TH}`}>Lokacja</th>
                          <th className={`px-3 py-2 text-right ${TH}`}>Śr. wynik</th>
                          <th className={`hidden px-3 py-2 text-right sm:table-cell ${TH}`}>Śr. odl.</th>
                          <th className={`hidden px-3 py-2 text-right sm:table-cell ${TH}`}>Złe piętro</th>
                          <th className={`px-3 py-2 text-right ${TH}`}>Zgadnięcia</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.hardestPanoramas.map((p, idx) => (
                          <tr key={p.panoramaId} className="border-b-2 border-dashed border-[var(--gg-rule)] transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]">
                            <td className="px-3 py-2 font-num text-[14px] text-[var(--gg-meta)] tabular-nums">{idx + 1}</td>
                            <td className="px-3 py-2">
                              <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{p.name}</span>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1.5 py-px font-mono text-[9px] font-bold tracking-[1px] text-[var(--gg-ink)]">{p.building}</span>
                                <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[9px] font-bold tracking-[1px] text-[var(--gg-muted)]">P{p.floor}</span>
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>{p.avgScore} PKT</span>
                            </td>
                            <td className="hidden px-3 py-2 text-right font-num text-[14px] text-[var(--gg-ink)] tabular-nums sm:table-cell">
                              {p.avgDistance != null ? `${p.avgDistance} px` : '—'}
                            </td>
                            <td className="hidden px-3 py-2 text-right sm:table-cell">
                              <span
                                className="font-num text-[14px] tabular-nums"
                                style={{ color: p.wrongFloorRate > 0.3 ? 'var(--gg-pink)' : 'var(--gg-meta)' }}
                              >
                                {Math.round(p.wrongFloorRate * 100)}%
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right font-num text-[14px] text-[var(--gg-ink)] tabular-nums">{p.guesses}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}
        </TabsContent>
        <TabsContent value="users" className="mt-4 space-y-3">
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
                    {u.isBanned && u.banReason && <span className="font-mono text-[9px] font-bold tracking-[1px] text-[var(--gg-pink)]">POWÓD: {u.banReason}</span>}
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
                    onClick={() => { setGrantTarget(u); setGrantCoins(''); setGrantGems('') }}
                    className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-yellow)] text-[#141118]`}
                  >
                    Waluta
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
        </TabsContent>

        {/* ── COSMETICS TAB ── */}
        <TabsContent value="cosmetics" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => { setEditingCosmetic(null); setCosImagePreview(null); setCosCategory('avatar_frame'); setShowAddCosmetic(true) }}
              className={`${CTA_LIME} -rotate-1`}
            >
              + Nowy przedmiot
            </button>
            <button
              type="button"
              disabled={resettingShop}
              onClick={async () => {
                setResettingShop(true)
                const res = await fetch('/api/admin/shop-reset', { method: 'POST' })
                setResettingShop(false)
                if (res.ok) {
                  toast.success('Rotacja sklepu zresetowana — 6 nowych przedmiotów zostanie wylosowanych przy następnym otwarciu sklepu')
                } else {
                  toast.error('Błąd resetowania')
                }
              }}
              className={SKETCH_BTN}
            >
              {resettingShop ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GGIcon group="ui" name="refresh" size={14} />}
              Resetuj rotację sklepu
            </button>
            <span className="ml-auto gg-meta">
              <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{cosmetics.length}</span> PRZEDMIOTÓW
            </span>
          </div>

          {/* Add/Edit modal */}
          {(showAddCosmetic || editingCosmetic) && (
            <div className={MODAL_SCRIM}>
              <div className={`${MODAL_BOX} max-h-[90vh] w-full max-w-lg overflow-y-auto`}>
                <div className="gg-panel-head sticky top-0 z-10">
                  <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-lime)' }}>
                    {editingCosmetic ? 'Edytuj kosmetyk' : 'Nowy przedmiot'}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setShowAddCosmetic(false); setEditingCosmetic(null); setCosImagePreview(null); setCosParticlePreview(null); setCosCategory('avatar_frame') }}
                    aria-label="Zamknij"
                    className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
                  >
                    ×
                  </button>
                </div>
                <form onSubmit={handleSaveCosmetic} className="space-y-3.5 p-5">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="col-span-2 flex flex-col gap-1.5">
                      <span className="gg-meta">NAZWA</span>
                      <input name="name" required defaultValue={editingCosmetic?.name} className={`${FIELD_BASE} font-ui text-sm font-bold`} />
                    </label>
                    <label className="col-span-2 flex flex-col gap-1.5">
                      <span className="gg-meta">OPIS</span>
                      <input name="description" required defaultValue={editingCosmetic?.description} className={`${FIELD_BASE} font-ui text-sm`} />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="gg-meta">IKONA (EMOJI)</span>
                      <input name="icon" defaultValue={editingCosmetic?.icon ?? '📦'} className={FIELD} />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="gg-meta">KATEGORIA</span>
                      <select name="category" required value={cosCategory} onChange={(e) => setCosCategory(e.target.value)} className={SELECT}>
                        <option value="avatar_frame">Ramka avatara</option>
                        <option value="profile_theme">Motyw profilu</option>
                        <option value="boost">Boost</option>
                        <option value="title">Tytuł</option>
                        <option value="unlock">Odblokowanie</option>
                        <option value="features">Funkcja (animacja)</option>
                        <option value="cosmetic">Kosmetyk</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="gg-meta">TYP PRZEDMIOTU</span>
                      <select name="itemType" required defaultValue={editingCosmetic?.itemType ?? 'cosmetic'} className={SELECT}>
                        <option value="cosmetic">Kosmetyk</option>
                        <option value="consumable">Konsumable</option>
                        <option value="unlock">Odblokowanie</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="gg-meta">CENA</span>
                      <input name="price" type="number" min={0} required defaultValue={editingCosmetic?.price ?? 100} className={FIELD} />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="gg-meta">WALUTA</span>
                      <select name="currency" required defaultValue={editingCosmetic?.currency ?? 'coins'} className={SELECT}>
                        <option value="coins">Monety</option>
                        <option value="gems">Gemy</option>
                      </select>
                    </label>
                    <label className="col-span-2 flex flex-col gap-1.5">
                      <span className="gg-meta">OBRAZ (PNG/GIF — OPCJONALNIE)</span>
                      {cosImagePreview && <img src={cosImagePreview} alt="" className="h-16 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
                      {!cosImagePreview && editingCosmetic?.imageUrl && <img src={editingCosmetic.imageUrl} alt="" className="h-16 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
                      <input ref={cosFileRef} type="file" accept="image/*" className={`${FIELD} cursor-pointer file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]`} onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) setCosImagePreview(URL.createObjectURL(f))
                      }} />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="gg-meta">RZADKOŚĆ</span>
                      <select name="rarity" defaultValue={editingCosmetic?.rarity ?? 'common'} className={SELECT}>
                        <option value="common">Zwykły</option>
                        <option value="uncommon">Niezwykły</option>
                        <option value="rare">Rzadki</option>
                        <option value="epic">Epicki</option>
                        <option value="legendary">Legendarny</option>
                        <option value="limited">Limited Edition</option>
                      </select>
                    </label>
                    {cosCategory === 'title' && (
                      <label className="flex flex-col gap-1.5">
                        <span className="gg-meta">EFEKT TYTUŁU</span>
                        <select name="titleEffect" defaultValue={editingCosmetic?.titleEffect ?? ''} className={SELECT}>
                          <option value="">Brak efektu</option>
                          <option value="glow">Glow (świecący)</option>
                          <option value="shiny">Shiny (lśniący)</option>
                          <option value="rainbow">Rainbow (tęczowy)</option>
                          <option value="particles">Particles (cząsteczki)</option>
                        </select>
                      </label>
                    )}
                    <div className="flex flex-col gap-1.5">
                      <span className="gg-meta">KOLOR CZĄSTECZEK (HEX)</span>
                      <div className="flex gap-2">
                        <input name="particleColor" defaultValue={editingCosmetic?.particleColor ?? ''} placeholder="#a78bfa" className={`${FIELD} flex-1`} />
                        <input
                          type="color"
                          aria-label="Wybierz kolor cząsteczek"
                          defaultValue={editingCosmetic?.particleColor ?? '#a78bfa'}
                          onChange={(e) => { const el = document.querySelector('input[name=particleColor]') as HTMLInputElement; if (el) el.value = e.target.value }}
                          className="h-11 w-12 flex-none cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] p-1 shadow-[2px_2px_0_var(--gg-shadow)]"
                        />
                      </div>
                    </div>
                    <label className="col-span-2 flex flex-col gap-1.5">
                      <span className="gg-meta">OBRAZ CZĄSTECZEK (PNG — OPCJONALNIE)</span>
                      {cosParticlePreview && <img src={cosParticlePreview} alt="" className="h-8 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
                      {!cosParticlePreview && editingCosmetic?.particleImageUrl && <img src={editingCosmetic.particleImageUrl} alt="" className="h-8 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
                      <input ref={cosParticleFileRef} type="file" accept="image/png,image/gif,image/webp" className={`${FIELD} cursor-pointer file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]`} onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) setCosParticlePreview(URL.createObjectURL(f))
                      }} />
                    </label>
                    <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-y-2 border-dashed border-[var(--gg-rule)] py-3">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" name="isDailyFree" value="true" defaultChecked={editingCosmetic?.isDailyFree} className="h-4 w-4 accent-[var(--gg-lime)]" />
                        <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Darmowy dzienny</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" name="isPermanent" value="true" defaultChecked={(editingCosmetic as AdminCosmetic & { isPermanent?: boolean })?.isPermanent} className="h-4 w-4 accent-[var(--gg-lime)]" />
                        <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Stały (zawsze w sklepie)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          name="isLimitedEdition"
                          value="true"
                          defaultChecked={(editingCosmetic as AdminCosmetic & { isLimitedEdition?: boolean })?.isLimitedEdition}
                          className="h-4 w-4 accent-[var(--gg-pink)]"
                          onChange={(e) => {
                            const el = document.getElementById('limitedUntilField') as HTMLDivElement | null
                            if (el) el.style.display = e.target.checked ? 'block' : 'none'
                          }}
                        />
                        <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Limitowana edycja <span className="text-[var(--gg-pink)]">(tylko admin)</span></span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" name="isActive" value="true" defaultChecked={editingCosmetic?.isActive ?? true} className="h-4 w-4 accent-[var(--gg-lime)]" />
                        <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Aktywny</span>
                      </label>
                    </div>
                    <div
                      id="limitedUntilField"
                      className="col-span-2 space-y-1.5"
                      style={{ display: (editingCosmetic as AdminCosmetic & { isLimitedEdition?: boolean })?.isLimitedEdition ? 'block' : 'none' }}
                    >
                      <span className="gg-meta">DOSTĘPNY DO (WYGAŚNIĘCIE OFERTY)</span>
                      <input
                        name="limitedUntil"
                        type="datetime-local"
                        defaultValue={(editingCosmetic as AdminCosmetic & { limitedUntil?: string })?.limitedUntil?.slice(0, 16) ?? ''}
                        className={FIELD}
                      />
                      <span className="gg-meta">ZOSTAW PUSTE, ABY OFERTA NIE WYGASAŁA</span>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button type="submit" disabled={savingCosmetic} className={`${CTA_LIME} flex-1`}>
                      {savingCosmetic ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {editingCosmetic ? 'Zapisz zmiany' : 'Dodaj'}
                    </button>
                    <button type="button" onClick={() => { setShowAddCosmetic(false); setEditingCosmetic(null); setCosImagePreview(null); setCosParticlePreview(null) }} className={SKETCH_BTN}>
                      Anuluj
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Sale modal */}
          {saleTarget && (
            <div className={MODAL_SCRIM}>
              <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`}>
                <div className="gg-panel-head">
                  <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}>Wyprzedaż</span>
                  <button type="button" onClick={() => setSaleTarget(null)} aria-label="Zamknij" className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]">×</button>
                </div>
                <form onSubmit={handleSetSale} className="space-y-3.5 p-5">
                  <p className={META_LINE}>PRZEDMIOT: <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{saleTarget.name}</span></p>
                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">ZNIŻKA (%)</span>
                    <input name="salePercent" type="number" min={1} max={90} required defaultValue={20} className={FIELD} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">KONIEC WYPRZEDAŻY</span>
                    <input name="saleEndsAt" type="datetime-local" required className={FIELD} />
                  </label>
                  <button type="submit" className={`${CTA_PINK} w-full`} style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}>Ustaw</button>
                </form>
              </div>
            </div>
          )}

          {/* Cosmetics list */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cosmetics.map((c, i) => (
              <div
                key={c.id}
                className={`gg-surface flex flex-col gap-2.5 p-3.5 ${!c.isActive ? 'opacity-60' : ''}`}
                style={{ transform: `rotate(${i % 2 ? 0.5 : -0.5}deg)` }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] shadow-[2px_2px_0_var(--gg-shadow)]">
                    {c.imageUrl ? (
                      <Image src={c.imageUrl} alt={c.name} width={36} height={36} className="object-contain" unoptimized />
                    ) : (
                      <span className="text-xl">{c.icon}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{c.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">{c.category}</span>
                      {c.onSale && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-1.5 py-px font-mono text-[8px] font-bold tracking-[1px] text-white">-{c.salePercent}%</span>}
                      {c.isDailyFree && <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[1px] text-[#141118]">Gratis</span>}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
                  <span className="font-num text-[15px] text-[var(--gg-ink)] tabular-nums">{c.price}</span>
                  <GGCurrencyIcon kind={c.currency === 'gems' ? 'gems' : 'coins'} size={14} />
                  <span className={META_LINE}>{c.itemType}</span>
                  <span className="flex-1" />
                  <button
                    type="button"
                    onClick={() => { setEditingCosmetic(c); setCosCategory(c.category); setShowAddCosmetic(false); setCosImagePreview(null) }}
                    title="Edytuj"
                    className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                  >
                    <GGIcon group="fun" name="paintbrush" size={18} alt="Edytuj" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleTarget(c)}
                    title="Ustaw wyprzedaż"
                    className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                  >
                    <GGIcon group="fun" name="gift" size={18} alt="Ustaw wyprzedaż" />
                  </button>
                  {c.isActive && (
                    <button
                      type="button"
                      onClick={() => handleSoftDelete(c.id)}
                      title="Ukryj w sklepie"
                      className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                    >
                      <GGIcon group="fun" name="cross" size={18} alt="Ukryj w sklepie" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {cosmetics.length === 0 && (
              <div className="gg-sketch sm:col-span-2 lg:col-span-3">
                <GGEmptyState
                  className="py-11"
                  icon={<GGIcon group="fun" name="paintbrush" size={44} className="opacity-60" />}
                  title="brak kosmetyków"
                  hint="DODAJ PIERWSZY PRZEDMIOT"
                />
              </div>
            )}
          </div>
        </TabsContent>

        {/* ── SEASON TAB ── */}
        <TabsContent value="season" className="mt-4 grid items-start gap-4 lg:grid-cols-2">

          {/* Export card */}
          <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
            <div className="gg-panel-head">
              <span className="font-num text-[13px] tracking-[2px] text-white">EKSPORT SEZONU (ZIP)</span>
            </div>
            <div className="space-y-3.5 p-4">
              <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
                Pobiera archiwum ZIP z danymi wszystkich graczy i historią sezonów.
                Zawiera plik <code className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] text-[var(--gg-ink)]">players.json</code> do późniejszego importu
                oraz wyniki każdego zakończonego sezonu.
              </p>
              <button
                type="button"
                disabled={exportingZip}
                onClick={handleExportZip}
                className={SKETCH_BTN}
              >
                {exportingZip ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="ui" name="arrow-down" size={14} />}
                Pobierz kopię zapasową (.zip)
              </button>
            </div>
          </div>

          {/* Import card */}
          <div className="gg-surface rotate-[0.4deg] overflow-hidden">
            <div className="gg-panel-head">
              <span className="font-num text-[13px] tracking-[2px] text-white">IMPORT GRACZY</span>
            </div>
            <div className="space-y-4 p-4">
              <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
                Przywraca statystyki graczy z pliku <code className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] text-[var(--gg-ink)]">players.json</code> pobranego
                wcześniej jako ZIP. Gracze są dopasowywani po nazwie użytkownika — konta, których nie ma w bazie, są pomijane.
              </p>
              <form onSubmit={handleImportPlayers} className="space-y-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="gg-meta">PLIK PLAYERS.JSON</span>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept=".json,application/json"
                    required
                    onChange={(e) => { setImportFile(e.target.files?.[0] ?? null); setImportResult(null) }}
                    className="block w-full cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] p-2.5 font-mono text-[11px] text-[var(--gg-muted)] file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={importRestoreCoins}
                      onChange={(e) => setImportRestoreCoins(e.target.checked)}
                      className="h-4 w-4 accent-[var(--gg-yellow)]"
                    />
                    <GGCurrencyIcon kind="coins" size={14} />
                    <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Przywróć monety</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={importRestoreGems}
                      onChange={(e) => setImportRestoreGems(e.target.checked)}
                      className="h-4 w-4 accent-[var(--gg-cyan)]"
                    />
                    <GGCurrencyIcon kind="gems" size={14} />
                    <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Przywróć gemy</span>
                  </label>
                </div>
                <p className="border-l-[3px] border-[var(--gg-cyan)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
                  Zawsze przywracane: poziom, XP, wynik, liczba gier, wygrane, trofea.<br />
                  Monety i gemy domyślnie pominięte (zaznacz powyżej jeśli chcesz je też przywrócić).
                </p>
                <button
                  type="submit"
                  disabled={importing || !importFile}
                  className={CTA_LIME}
                >
                  {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="ui" name="arrow-up" size={16} />}
                  Importuj graczy
                </button>
              </form>
              {importResult && (
                <div className="gg-graph-lite space-y-1.5 border-[3px] border-[var(--gg-edge)] p-3.5">
                  <span className="gg-meta">WYNIK IMPORTU</span>
                  <p className="font-ui text-[13px] text-[var(--gg-muted)]">
                    Zaktualizowano: <span className="font-num text-[16px] text-[var(--gg-lime)] tabular-nums">{importResult.updated}</span>
                  </p>
                  <p className="font-ui text-[13px] text-[var(--gg-muted)]">
                    Pominięto (nie znaleziono): <span className="font-num text-[16px] text-[var(--gg-ink)] tabular-nums">{importResult.skipped}</span>
                  </p>
                  <span className="gg-meta">PLIK ZAWIERAŁ {importResult.total} REKORDÓW</span>
                  {importResult.errors.length > 0 && (
                    <div className="mt-2 space-y-0.5 border-t-2 border-dashed border-[var(--gg-rule)] pt-2">
                      <span className="font-mono text-[9px] font-bold uppercase tracking-[2px] text-[var(--gg-pink)]">BŁĘDY ({importResult.errors.length})</span>
                      {importResult.errors.map((e, i) => (
                        <p key={i} className="font-mono text-[11px] text-[var(--gg-pink)]">{e}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Season reset card — the design's risk zone */}
          <div className="gg-surface -rotate-[0.4deg] overflow-hidden lg:col-span-2" style={{ borderColor: 'var(--gg-pink)' }}>
            <div className="flex items-center justify-between gap-2.5 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4.5 py-3">
              <span className="font-num text-[13px] tracking-[2px] text-white">STREFA RYZYKA · RESET SEZONU</span>
            </div>
            <div className="space-y-4 p-4">
              <p className="font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
                Zamyka aktualny sezon, zapisuje top 100 graczy w historii i zeruje poziomy,
                doświadczenie, wyniki, liczniki gier i wygrane. Monety, klejnoty i kosmetyki
                są zachowywane. Odebrane nagrody z Battle Passa są kasowane (można je
                zdobyć ponownie).
              </p>
              <p className="border-l-[3px] border-[var(--gg-yellow)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
                Zalecane: najpierw pobierz kopię zapasową ZIP powyżej, a dopiero potem wykonaj reset.
              </p>
              <button
                type="button"
                disabled={resettingSeason}
                onClick={async () => {
                  if (!confirm('Na pewno? Ta operacja jest nieodwracalna i zresetuje poziomy wszystkich graczy.')) return
                  setResettingSeason(true)
                  try {
                    const res = await fetch('/api/admin/season-reset', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ confirm: true }),
                    })
                    const j = await res.json()
                    if (res.ok) {
                      toast.success(`Sezon ${j.closedSeason} zakończony. Sezon ${j.newSeason} rozpoczęty.`)
                      setLastSeasonReset(j)
                    } else {
                      toast.error(j.error ?? 'Błąd resetu sezonu')
                    }
                  } finally {
                    setResettingSeason(false)
                  }
                }}
                className={CTA_PINK}
                style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
              >
                {resettingSeason && <Loader2 className="h-4 w-4 animate-spin" />}
                Zakończ sezon teraz
              </button>
              {lastSeasonReset && (
                <p className="gg-meta">
                  OSTATNI RESET: SEZON <span className="font-num text-[15px] text-[var(--gg-ink)] tabular-nums">{lastSeasonReset.closedSeason}</span> →
                  SEZON <span className="font-num text-[15px] text-[var(--gg-ink)] tabular-nums">{lastSeasonReset.newSeason}</span>
                  {' '}· <span className="font-num text-[15px] text-[var(--gg-ink)] tabular-nums">{lastSeasonReset.snapshotCount}</span> GRACZY W HISTORII
                </p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── CODES TAB ── */}
        {!isModOnly && (
          <TabsContent value="codes" className="mt-4 space-y-5">

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <StatCard tilt={-0.5} icon={<GGIcon group="object" name="key" size={22} />} label="Wszystkich" value={codes.length} />
              <StatCard tilt={0.5} icon={<GGIcon group="fun" name="hourglass" size={22} />} label="Jednorazowe aktywne" value={codes.filter((c) => c.type === 'one_time' && c.isActive).length} accent="var(--gg-yellow)" />
              <StatCard tilt={-0.4} icon={<GGIcon group="fun" name="treasure-chest" size={22} />} label="Stałe aktywne" value={codes.filter((c) => c.type === 'permanent' && c.isActive).length} accent="var(--gg-purple)" />
            </div>

            {/* Generate one-time codes */}
            <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
              <div className="gg-panel-head">
                <span className="font-num text-[13px] tracking-[2px] text-white">GENERUJ KODY JEDNORAZOWE</span>
              </div>
              <div className="space-y-3.5 p-4">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex min-w-[120px] flex-1 flex-col gap-1.5">
                    <span className="gg-meta">ILE KODÓW</span>
                    <input type="number" min={1} max={100} value={genCount} onChange={(e) => setGenCount(e.target.value)} placeholder="5" className={FIELD} />
                  </label>
                  <label className="flex min-w-[120px] flex-1 flex-col gap-1.5">
                    <span className="gg-meta">MONETY</span>
                    <input type="number" min={0} value={genCoins} onChange={(e) => setGenCoins(e.target.value)} placeholder="100" className={FIELD} />
                  </label>
                  <label className="flex min-w-[120px] flex-1 flex-col gap-1.5">
                    <span className="gg-meta">GEMY</span>
                    <input type="number" min={0} value={genGems} onChange={(e) => setGenGems(e.target.value)} placeholder="0" className={FIELD} />
                  </label>
                  <button type="button" onClick={handleGenerateCodes} disabled={generating} className={CTA_LIME}>
                    {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Generuj
                  </button>
                </div>
                {generatedCodes.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="gg-meta">
                        WYGENEROWANO <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{generatedCodes.length}</span> KODÓW
                      </span>
                      <button type="button" onClick={() => navigator.clipboard.writeText(generatedCodes.join('\n'))} className={`${MICRO_BTN} px-2 py-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                        Kopiuj wszystkie
                      </button>
                    </div>
                    <div className="gg-graph-lite flex max-h-40 flex-wrap gap-1.5 overflow-y-auto border-[3px] border-[var(--gg-edge)] p-3">
                      {generatedCodes.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => navigator.clipboard.writeText(c)}
                          title="Kliknij, aby skopiować"
                          className="cursor-pointer select-all border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-2 py-1 font-mono text-[11px] font-bold tracking-[2px] text-white shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Add single code manually */}
            <div className="gg-surface rotate-[0.3deg] overflow-hidden">
              <div className="gg-panel-head">
                <span className="font-num text-[13px] tracking-[2px] text-white">DODAJ KOD RĘCZNIE</span>
              </div>
              <div className="space-y-3.5 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">KOD (PUSTE = AUTO)</span>
                    <input value={manualCode} onChange={(e) => setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="AB3CK" maxLength={16} className={`${FIELD} font-bold tracking-[2px]`} />
                  </label>
                  <div className="flex flex-col gap-1.5">
                    <span className="gg-meta">TYP</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setManualType('one_time')} aria-pressed={manualType === 'one_time'} className={`${MICRO_BTN} flex-1 justify-center px-2 py-2.5 ${manualType === 'one_time' ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                        Jednorazowy
                      </button>
                      <button type="button" onClick={() => setManualType('permanent')} aria-pressed={manualType === 'permanent'} className={`${MICRO_BTN} flex-1 justify-center px-2 py-2.5 ${manualType === 'permanent' ? 'bg-[var(--gg-purple)] text-white' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                        Stały
                      </button>
                    </div>
                  </div>
                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">MONETY</span>
                    <input type="number" min={0} value={manualCoins} onChange={(e) => setManualCoins(e.target.value)} placeholder="0" className={FIELD} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">GEMY</span>
                    <input type="number" min={0} value={manualGems} onChange={(e) => setManualGems(e.target.value)} placeholder="0" className={FIELD} />
                  </label>
                </div>
                <button type="button" onClick={handleAddCode} disabled={addingCode} className={CTA_YELLOW}>
                  {addingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Dodaj kod
                </button>
              </div>
            </div>

            {/* Code list */}
            <div className="gg-surface overflow-hidden">
              <div className="gg-panel-head">
                <span className="font-num text-[13px] tracking-[2px] text-white">LISTA KODÓW</span>
                <input
                  value={codeSearch}
                  onChange={(e) => setCodeSearch(e.target.value)}
                  placeholder="SZUKAJ KODU…"
                  className="w-[180px] border-[3px] border-dashed border-[#5E4F7C] bg-transparent px-2.5 py-1 font-mono text-[10px] font-bold tracking-[1px] text-white outline-none placeholder:text-[#9587AE] focus:border-solid focus:border-[var(--gg-pink)]"
                />
              </div>
              {codesLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-[var(--gg-pink)]" /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px]">
                    <thead>
                      <tr className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)]">
                        <th className={`px-4 py-2 text-left ${TH}`}>Kod</th>
                        <th className={`px-4 py-2 text-left ${TH}`}>Typ</th>
                        <th className={`px-4 py-2 text-left ${TH}`}>Nagroda</th>
                        <th className={`px-4 py-2 text-left ${TH}`}>Status</th>
                        <th className={`px-4 py-2 text-left ${TH}`}>Użycia</th>
                        <th className={`px-4 py-2 ${TH}`}><span className="sr-only">Akcje</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {codes
                        .filter((c) => !codeSearch || c.code.includes(codeSearch.toUpperCase()))
                        .map((c) => (
                        <tr key={c.id} className="border-b-2 border-dashed border-[var(--gg-rule)] transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]">
                          <td className="px-4 py-2.5 font-mono text-[12px] font-bold tracking-[2px] text-[var(--gg-ink)]">{c.code}</td>
                          <td className="px-4 py-2.5">
                            <span className={`${TAPE} ${c.type === 'one_time' ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-purple)] text-white'}`}>
                              {c.type === 'one_time' ? 'Jednorazowy' : 'Stały'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="flex flex-wrap items-center gap-1.5">
                              {c.coins > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <GGCurrencyIcon kind="coins" size={13} />
                                  <span className="font-num text-[14px] text-[var(--gg-yellow)] tabular-nums">{c.coins}</span>
                                </span>
                              )}
                              {c.gems > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <GGCurrencyIcon kind="gems" size={13} />
                                  <span className="font-num text-[14px] text-[var(--gg-cyan)] tabular-nums">{c.gems}</span>
                                </span>
                              )}
                              {c.coins === 0 && c.gems === 0 && <span className="gg-meta">—</span>}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`${TAPE} ${c.isActive ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'}`}>
                              {c.isActive ? 'Aktywny' : 'Nieaktywny'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="font-num text-[14px] text-[var(--gg-ink)] tabular-nums">{c._count.redemptions}</span>
                            {c.type === 'one_time' && c.redemptions[0] && (
                              <span className={`ml-1.5 ${META_LINE}`}>({c.redemptions[0].user.username})</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeactivateCode(c.id)}
                              title="Dezaktywuj kod"
                              className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                            >
                              <GGIcon group="fun" name="cross" size={18} alt="Dezaktywuj kod" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {codes.filter((c) => !codeSearch || c.code.includes(codeSearch.toUpperCase())).length === 0 && (
                    <GGEmptyState
                      className="py-11"
                      icon={<GGIcon group="object" name="key" size={42} className="opacity-60" />}
                      title="brak kodów"
                      hint="WYGENERUJ PIERWSZĄ PACZKĘ"
                    />
                  )}
                </div>
              )}
            </div>

          </TabsContent>
        )}

        {!isModOnly && (
          <TabsContent value="email" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">

              {/* Compose form */}
              <div className="gg-surface -rotate-[0.3deg] overflow-hidden lg:col-span-2">
                <div className="gg-panel-head">
                  <span className="font-num text-[13px] tracking-[2px] text-white">WYŚLIJ WIADOMOŚĆ</span>
                  <span className={TH}>LIMIT: 10 000 ZNAKÓW</span>
                </div>
                <form onSubmit={handleSendEmail} className="space-y-3.5 p-4 sm:p-5">
                  {/* To field with user search */}
                  <div className="flex flex-col gap-1.5">
                    <label className="gg-meta" htmlFor="composeTo">ODBIORCA</label>
                    <input
                      id="composeTo"
                      type="email"
                      required
                      placeholder="adres@email.com"
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      className={FIELD}
                    />
                    {/* User quick-pick */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="gg-meta shrink-0">LUB WYBIERZ GRACZA</span>
                      <div className="relative min-w-[180px] flex-1">
                        <input
                          placeholder="SZUKAJ PO NICKU / E-MAILU…"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          aria-label="Szukaj gracza po nicku lub e-mailu"
                          className="w-full border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
                        />
                        {filteredUsers.length > 0 && (
                          <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
                            {filteredUsers.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => { setComposeTo(u.email); setUserSearch('') }}
                                className="flex w-full cursor-pointer items-center gap-2 border-0 border-b-2 border-dashed border-[var(--gg-rule)] bg-transparent px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]"
                              >
                                <span className="flex h-6 w-6 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-[12px] text-[#141118]">
                                  {(u.displayName || u.username)[0].toUpperCase()}
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate font-ui text-[12px] font-bold text-[var(--gg-ink)]">{u.displayName || u.username}</span>
                                  <span className={`block truncate ${META_LINE}`}>{u.email}</span>
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">TEMAT</span>
                    <input
                      required
                      placeholder="Temat wiadomości"
                      value={composeSubject}
                      onChange={(e) => setComposeSubject(e.target.value)}
                      className={`${FIELD_BASE} font-ui text-sm font-bold`}
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="gg-meta">TREŚĆ</span>
                    <textarea
                      required
                      rows={10}
                      placeholder="Wpisz treść wiadomości…"
                      value={composeBody}
                      onChange={(e) => setComposeBody(e.target.value)}
                      maxLength={10000}
                      className={`${FIELD} min-h-[180px] resize-y leading-[1.6]`}
                    />
                    <span className="gg-meta text-right">
                      <span className="font-num text-[13px] text-[var(--gg-ink)] tabular-nums">{composeBody.length}</span> / 10 000
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <span className="gg-meta mr-auto">NADAWCA: NOREPLY@GORKAGUESSER.PL</span>
                    <button
                      type="submit"
                      disabled={sendingEmail}
                      className={CTA_PINK}
                      style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
                    >
                      {sendingEmail
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <GGIcon group="fun" name="rocket" size={16} />}
                      Wyślij
                    </button>
                  </div>
                </form>
              </div>

              {/* Tips sidebar */}
              <div className="space-y-3">
                <div className="gg-surface rotate-[0.4deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[12px] tracking-[2px] text-white">WSKAZÓWKI</span>
                  </div>
                  <div className="space-y-2.5 p-4 font-ui text-[12px] leading-[1.55] text-[var(--gg-muted)]">
                    <p>Email zostanie wysłany w imieniu <span className="font-bold text-[var(--gg-ink)]">noreply@gorkaguesser.pl</span> z brandingiem GórkaGuesser.</p>
                    <p>Możesz wpisać dowolny adres e-mail lub wybrać zarejestrowanego użytkownika z listy obok.</p>
                    <p>Nowe linie w treści są automatycznie zamieniane na <code className="border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1 font-mono text-[11px] text-[var(--gg-ink)]">{'<br>'}</code> w emailu.</p>
                    <p className="border-l-[3px] border-[var(--gg-yellow)] bg-[var(--gg-paper)] px-3 py-2">
                      Pamiętaj — emaile wysłane tą drogą nie są zapisywane w systemie. Zachowaj kopię jeśli potrzebujesz historii.
                    </p>
                  </div>
                </div>

                <div className="gg-surface -rotate-[0.4deg] overflow-hidden">
                  <div className="gg-panel-head">
                    <span className="font-num text-[12px] tracking-[2px] text-white">SZYBKIE SZABLONY</span>
                  </div>
                  <div className="p-3">
                    {[
                      { label: 'Odpowiedź na support', subject: 'Odpowiedź na Twoje zgłoszenie · GórkaGuesser', body: 'Cześć,\n\nDziękujemy za kontakt z zespołem GórkaGuesser.\n\n[Twoja odpowiedź]\n\nPozdrawiamy,\nZespół GórkaGuesser' },
                      { label: 'Ostrzeżenie', subject: 'Ostrzeżenie na koncie · GórkaGuesser', body: 'Cześć,\n\nTwoje konto otrzymało ostrzeżenie z następującego powodu:\n\n[Powód]\n\nProsimy o przestrzeganie regulaminu. Kolejne naruszenia mogą skutkować banem.\n\nZespół GórkaGuesser' },
                      { label: 'Info o aktualizacji', subject: 'Nowa aktualizacja GórkaGuesser!', body: 'Cześć,\n\nMamy świetne wiadomości — właśnie wylądowała nowa aktualizacja GórkaGuesser!\n\n[Co nowego]\n\nZapraszamy do gry!\nZespół GórkaGuesser' },
                    ].map((t) => (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => { setComposeSubject(t.subject); setComposeBody(t.body) }}
                        className="mb-2 flex w-full cursor-pointer items-center gap-2 border-2 border-dashed border-[var(--gg-sketch)] bg-transparent px-2.5 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors last:mb-0 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                      >
                        <GGIcon group="fun" name="arrow" size={13} />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          </TabsContent>
        )}

      </Tabs>

      {/* Grant currency modal — outside Tabs so it renders on any tab */}
      {grantTarget && (
        <div className={MODAL_SCRIM}>
          <div className={`${MODAL_BOX} w-full max-w-sm overflow-hidden`}>
            <div className="gg-panel-head">
              <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-yellow)' }}>Dodaj walutę</span>
              <button
                type="button"
                onClick={() => setGrantTarget(null)}
                aria-label="Zamknij"
                className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleGrant} className="space-y-3.5 p-5">
              <div className="flex flex-wrap items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] pb-3">
                <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{grantTarget.username}</span>
                <span className="inline-flex items-center gap-1">
                  <GGCurrencyIcon kind="coins" size={14} />
                  <span className="font-num text-[15px] text-[var(--gg-yellow)] tabular-nums">{grantTarget.coins.toLocaleString()}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <GGCurrencyIcon kind="gems" size={14} />
                  <span className="font-num text-[15px] text-[var(--gg-cyan)] tabular-nums">{grantTarget.gems}</span>
                </span>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="gg-meta">MONETY (MOŻE BYĆ UJEMNA)</span>
                <input
                  type="number"
                  placeholder="0"
                  value={grantCoins}
                  onChange={(e) => setGrantCoins(e.target.value)}
                  className={FIELD}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="gg-meta">GEMY (MOŻE BYĆ UJEMNA)</span>
                <input
                  type="number"
                  placeholder="0"
                  value={grantGems}
                  onChange={(e) => setGrantGems(e.target.value)}
                  className={FIELD}
                />
              </label>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setGrantTarget(null)} className={`${SKETCH_BTN} flex-1 justify-center`}>
                  Anuluj
                </button>
                <button type="submit" disabled={granting} className={`${CTA_YELLOW} flex-1`}>
                  {granting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zatwierdź'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit panorama modal */}
      {editPanorama && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[rgb(11_7_19_/_0.88)]">
          <div className="flex shrink-0 items-center gap-3 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-3">
            <button
              type="button"
              onClick={() => setEditPanorama(null)}
              aria-label="Zamknij edycję"
              className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
            >
              ×
            </button>
            <h2 className="flex-1 truncate font-display text-lg uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
              Edytuj: {editPanorama.name}
            </h2>
            <button
              type="button"
              onClick={handleEditSave}
              disabled={editSaving}
              className={CTA_LIME}
            >
              {editSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Zapisz
            </button>
          </div>
          <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
            {/* Panorama preview */}
            <div className="relative min-h-48 flex-1">
              <PanoramaViewer panoramaPath={editPanorama.panoramaPath} className="h-full w-full" />
            </div>
            {/* Edit controls */}
            <div className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 lg:w-80 lg:border-t-0 lg:border-l-[3px]">
              <label className="flex flex-col gap-1.5">
                <span className="gg-meta">NAZWA LOKACJI</span>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={100}
                  className={`${FIELD_BASE} font-ui text-sm font-bold`}
                />
              </label>
              <div className="flex flex-col gap-1.5">
                <span className="gg-meta">LOKALIZACJA NA MAPIE</span>
                <LocationPicker value={editPickerValue} onChange={(x, y, floor) => {
                  setEditPickerValue({ x, y, floor })
                  if (!editMultiFloor) setEditValidFloors([floor])
                }} />
                <span className={`${TAPE} self-start bg-[var(--gg-lime)] text-[#141118]`}>
                  PIĘTRO {editPickerValue.floor} · x {Math.round(editPickerValue.x)} · y {Math.round(editPickerValue.y)}
                </span>
              </div>
              {/* Multi-floor checkbox */}
              <div className="space-y-2.5">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={editMultiFloor}
                    onChange={(e) => {
                      setEditMultiFloor(e.target.checked)
                      if (e.target.checked && !editValidFloors.includes(editPickerValue.floor)) {
                        setEditValidFloors([editPickerValue.floor])
                      }
                    }}
                    className="h-4 w-4 accent-[var(--gg-lime)]"
                  />
                  <span className="font-ui text-[13px] font-bold text-[var(--gg-muted)]">Obowiązuje na wielu piętrach</span>
                </label>
                {editMultiFloor && (
                  <div className="space-y-2 border-l-[3px] border-dashed border-[var(--gg-sketch)] pl-3">
                    <span className="gg-meta">PIĘTRA, NA KTÓRYCH PIN JEST POPRAWNY</span>
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 3, 4, 5].map((floor) => (
                        <button
                          key={floor}
                          type="button"
                          aria-pressed={editValidFloors.includes(floor)}
                          onClick={() => toggleEditFloor(floor)}
                          className={`${MICRO_BTN} px-3 py-1.5 ${
                            editValidFloors.includes(floor) ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'
                          }`}
                        >
                          P{floor}
                        </button>
                      ))}
                    </div>
                    {editValidFloors.length > 0 && (
                      <span className="gg-meta">AKTYWNE: {editValidFloors.map((f) => `P${f}`).join(', ')}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
