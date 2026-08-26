'use client'

import { useEffect, useState, useRef, useId, type ReactNode } from 'react'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import { toast } from 'sonner'
import { Settings, Upload, Loader2, BarChart3, Eye, EyeOff, Palette, Plus, X, Tag, Pencil, RefreshCw, Wallet, Save, ShieldOff, UserPen, Clock, TrendingUp, Activity, Trophy, ShoppingBag, Users2, Gamepad2, Coins, Mail, Download, FileUp } from 'lucide-react'
import LocationPicker from '@/features/moderation/LocationPicker'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import type { Floor } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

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

function MiniLineChart({ data, color = '#818cf8' }: { data: DayPoint[]; color?: string }) {
  const uid = useId().replace(/:/g, '')
  const gradId = `grad-${uid}`
  if (!data.length) {
    return <div className="h-20 flex items-center justify-center text-slate-600 text-xs">Brak danych</div>
  }
  const W = 300, H = 80, PAD = 10
  const maxVal = Math.max(...data.map(d => d.count), 1)
  const xs = data.map((_, i) => PAD + (i / Math.max(data.length - 1, 1)) * (W - PAD * 2))
  const ys = data.map(d => PAD + (1 - d.count / maxVal) * (H - PAD * 2))
  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')
  const area = `M${xs[0].toFixed(1)},${H - PAD} ${line.slice(1)} L${xs[xs.length - 1].toFixed(1)},${H - PAD}Z`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-20" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map(f => (
        <line key={f} x1={PAD} y1={PAD + (1 - f) * (H - PAD * 2)} x2={W - PAD} y2={PAD + (1 - f) * (H - PAD * 2)} stroke="#1e293b" strokeWidth="1" />
      ))}
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      {xs.map((x, i) => (
        <circle key={i} cx={x} cy={ys[i]} r="2.5" fill={color}>
          <title>{data[i].date}: {data[i].count}</title>
        </circle>
      ))}
    </svg>
  )
}

function MiniBarChart({ data, color = '#818cf8' }: { data: DayPoint[]; color?: string }) {
  if (!data.length) {
    return <div className="h-20 flex items-center justify-center text-slate-600 text-xs">Brak danych</div>
  }
  const W = 300, H = 80, PAD = 10
  const maxVal = Math.max(...data.map(d => d.count), 1)
  const barCount = data.length
  const slotW = (W - PAD * 2) / barCount
  const barW = Math.max(slotW * 0.7, 1)
  const drawH = H - PAD * 2
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-20">
      {[0.5, 1].map(f => (
        <line key={f} x1={PAD} y1={PAD + (1 - f) * drawH} x2={W - PAD} y2={PAD + (1 - f) * drawH} stroke="#1e293b" strokeWidth="1" />
      ))}
      {data.map((d, i) => {
        const bh = Math.max((d.count / maxVal) * drawH, 1)
        const x = PAD + i * slotW + (slotW - barW) / 2
        return (
          <rect key={i} x={x} y={PAD + drawH - bh} width={barW} height={bh} fill={color} rx="1" opacity="0.85">
            <title>{d.date}: {d.count}</title>
          </rect>
        )
      })}
    </svg>
  )
}

function HorizBarChart({ data, color = 'bg-indigo-500' }: { data: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(...data.map(d => d.value), 1)
  return (
    <div className="space-y-2">
      {data.map(d => (
        <div key={d.label} className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 w-32 shrink-0 truncate">{d.label}</span>
          <div className="flex-1 bg-slate-800 rounded-full h-1.5">
            <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="text-slate-300 w-10 text-right shrink-0 font-medium tabular-nums">{d.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  )
}

function StatCard({ icon, label, value, sub, accent }: { icon: ReactNode; label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <Card className="border-slate-800 bg-slate-900">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`text-xl font-bold tabular-nums truncate ${accent ?? 'text-indigo-400'}`}>{typeof value === 'number' ? value.toLocaleString() : value}</p>
            <p className="text-slate-400 text-xs mt-0.5 truncate">{label}</p>
            {sub && <p className="text-slate-600 text-xs mt-0.5 truncate">{sub}</p>}
          </div>
          <div className="text-slate-600 shrink-0 mt-0.5">{icon}</div>
        </div>
      </CardContent>
    </Card>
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
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="h-6 w-6 text-indigo-400" />
        <h1 className="font-display text-2xl uppercase tracking-[1px]">{isModOnly ? 'Panel moderatora' : 'Panel admina'}</h1>
      </div>

      <Tabs defaultValue="panoramas">
        <TabsList className="bg-slate-800 flex-wrap h-auto gap-1">
          <TabsTrigger value="panoramas">Panoramy</TabsTrigger>
          {!isModOnly && <TabsTrigger value="upload">Dodaj panoramę</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="stats">Statystyki</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="users">Użytkownicy</TabsTrigger>}
          {!isModOnly && (
            <TabsTrigger value="cosmetics" className="flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5" /> Kosmetyki
            </TabsTrigger>
          )}
          {!isModOnly && <TabsTrigger value="season">Sezon</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="codes">🎟️ Kody</TabsTrigger>}
          {!isModOnly && <TabsTrigger value="email" className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> Email</TabsTrigger>}
        </TabsList>

        <TabsContent value="panoramas" className="space-y-3 mt-4">
          {panoramas.map((p) => (
            <Card key={p.id} className={`border-slate-800 bg-slate-900 ${!p.isActive ? 'opacity-60' : ''}`}>
              <CardContent className="p-3 flex items-center gap-3">
                <div className="w-16 h-10 rounded bg-slate-700 overflow-hidden flex-shrink-0 relative">
                  <Image src={p.panoramaPath} alt={p.name} fill className="object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{p.name}</p>
                  <p className="text-slate-400 text-xs">Piętro {p.floor} · x:{Math.round(p.x)} y:{Math.round(p.y)}</p>
                </div>
                <Badge variant={p.isActive ? 'default' : 'secondary'} className="flex-shrink-0">
                  {p.isActive ? 'Aktywna' : 'Nieaktywna'}
                </Badge>
                <Button variant="ghost" size="sm" onClick={() => openEdit(p)} className="flex-shrink-0 text-slate-400 hover:text-slate-200">
                  <Pencil className="h-4 w-4" />
                </Button>
                {!isModOnly && (
                  <Button variant="ghost" size="sm" onClick={() => toggleActive(p)} className="flex-shrink-0">
                    {p.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
          {panoramas.length === 0 && <p className="text-slate-400 text-center py-8">Brak panoram</p>}
        </TabsContent>

        <TabsContent value="upload" className="mt-4">
          <Card className="border-slate-800 bg-slate-900">
            <CardHeader><CardTitle>Dodaj nową panoramę</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleUpload} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Zdjęcie panoramiczne</Label>
                  <Input ref={fileRef} type="file" accept="image/*" required onChange={handleFileSelect} className="bg-slate-800 border-slate-700" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Nazwa lokacji</Label>
                    <Input id="name" name="name" required placeholder="np. Sala 205" className="bg-slate-800 border-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="floor">Piętro</Label>
                    <Input id="floor" name="floor" type="number" min={1} max={5} defaultValue={1} required className="bg-slate-800 border-slate-700" />
                  </div>
                </div>

                {/* Coordinate picker — pan, zoom, click to set location */}
                <div className="space-y-1.5">
                  <Label>Lokalizacja na mapie <span className="text-slate-500 font-normal">(przeciągnij = pan, scroll = zoom, klik = pin)</span></Label>
                  <LocationPicker value={pickerValue} onChange={handlePickerChange} />
                  {pickerSet
                    ? <p className="text-emerald-400 text-sm">✓ Piętro {pickerValue.floor}, x: {Math.round(pickerValue.x)}, y: {Math.round(pickerValue.y)}</p>
                    : <p className="text-amber-400 text-sm">Kliknij na mapie powyżej, aby ustawić lokalizację</p>}
                </div>

                <Button type="submit" disabled={uploading} className="gap-2 bg-indigo-600 hover:bg-indigo-500">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Dodaj panoramę
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stats" className="mt-4">
          {!stats ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-indigo-400" /></div>
          ) : (
            <div className="space-y-5">

              {/* ── Row 1: Core counters ── */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard icon={<Users2 className="h-4 w-4" />} label="Użytkownicy" value={stats.totalUsers} />
                <StatCard icon={<Gamepad2 className="h-4 w-4" />} label="Rozegrane gry" value={stats.totalGames} />
                <StatCard icon={<Activity className="h-4 w-4" />} label="Aktywni dziś" value={stats.activeToday} accent="text-emerald-400" />
                <StatCard icon={<TrendingUp className="h-4 w-4" />} label="Aktywni (7 dni)" value={stats.activeLast7Days} accent="text-cyan-400" />
              </div>

              {/* ── Row 2: Playtime & rounds ── */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard icon={<Clock className="h-4 w-4" />} label="Łączny czas gry" value={formatDuration(stats.totalPlaytimeMs)} />
                <StatCard icon={<Clock className="h-4 w-4" />} label="Śr. czas / gracz" value={formatDuration(stats.avgPlaytimeMsPerPlayer)} />
                <StatCard icon={<BarChart3 className="h-4 w-4" />} label="Rozegrane rundy" value={stats.totalRoundsPlayed} />
                <StatCard icon={<Trophy className="h-4 w-4" />} label="Panoramy aktywne" value={stats.totalPanoramas} accent="text-amber-400" />
              </div>

              {/* ── Row 3: Economy ── */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard icon={<span className="text-base">🪙</span>} label="Monety w obiegu" value={stats.totalCoinsInCirculation} accent="text-amber-400" />
                <StatCard icon={<span className="text-base">💎</span>} label="Gemy w obiegu" value={stats.totalGemsInCirculation} accent="text-cyan-400" />
                <StatCard icon={<Coins className="h-4 w-4" />} label="Monety zarobione (gry)" value={stats.totalCoinsEarnedAllTime} accent="text-amber-400" />
                <StatCard icon={<ShoppingBag className="h-4 w-4" />} label="Zakupy w sklepie" value={stats.totalInventoryItems} />
              </div>

              {/* ── Row 4: Quests / versus / misc ── */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard icon={<Trophy className="h-4 w-4" />} label="Ukończone zadania" value={stats.totalQuestCompletions} accent="text-indigo-400" />
                <StatCard icon={<Trophy className="h-4 w-4" />} label="Odebrane nagrody zadań" value={stats.totalQuestClaims} accent="text-indigo-400" />
                <StatCard icon={<Gamepad2 className="h-4 w-4" />} label="Gry versus" value={stats.totalVersusGames} accent="text-rose-400" />
                <StatCard icon={<Activity className="h-4 w-4" />} label="Nagrody z reklam" value={stats.totalAdRewards} />
              </div>

              {/* ── Charts row ── */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-slate-800 bg-slate-900">
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
                      <Users2 className="h-3.5 w-3.5" />Nowe rejestracje · 30 dni
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-1">
                    <MiniBarChart data={stats.registrationsPerDay} color="#818cf8" />
                    <p className="text-xs text-slate-500 mt-1">
                      Łącznie: <span className="text-indigo-400 font-medium">{stats.registrationsPerDay.reduce((s, d) => s + d.count, 0)}</span> nowych
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900">
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
                      <Gamepad2 className="h-3.5 w-3.5" />Gry dziennie · 30 dni
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-1">
                    <MiniLineChart data={stats.gamesPerDay} color="#34d399" />
                    <p className="text-xs text-slate-500 mt-1">
                      Dziś: <span className="text-emerald-400 font-medium">{stats.gamesPerDay.at(-1)?.count ?? 0}</span> gier
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900">
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
                      <Activity className="h-3.5 w-3.5" />Aktywni gracze (DAU) · 30 dni
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-1">
                    <MiniLineChart data={stats.dauPerDay} color="#60a5fa" />
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className="text-xs text-slate-500">Dziś <span className="text-blue-400 font-medium">{stats.activeToday}</span></span>
                      <span className="text-xs text-slate-500">7d <span className="text-blue-400 font-medium">{stats.activeLast7Days}</span></span>
                      <span className="text-xs text-slate-500">30d <span className="text-blue-400 font-medium">{stats.activeLast30Days}</span></span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* ── Coins earned per day ── */}
              <Card className="border-slate-800 bg-slate-900">
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
                    <Coins className="h-3.5 w-3.5" />Monety zarobione dziennie · 30 dni
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-1">
                  <MiniBarChart
                    data={stats.coinsPerDay.map(d => ({ date: d.date, count: d.coins }))}
                    color="#f59e0b"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Łącznie: <span className="text-amber-400 font-medium">{stats.coinsPerDay.reduce((s, d) => s + d.coins, 0).toLocaleString()}</span> monet w ostatnich 30 dniach
                  </p>
                </CardContent>
              </Card>

              {/* ── Avg scores ── */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border-slate-800 bg-slate-900">
                  <CardHeader><CardTitle className="text-sm flex items-center gap-2 text-slate-300"><BarChart3 className="h-3.5 w-3.5" />Statystyki rund</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <HorizBarChart
                      data={[
                        { label: 'Śr. wynik / rundę', value: stats.avgScorePerRound },
                        { label: 'Śr. odległość (px)', value: stats.avgDistancePerRound },
                      ]}
                      color="bg-indigo-500"
                    />
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="text-center">
                        <p className="text-lg font-bold text-indigo-400 tabular-nums">{stats.avgScorePerRound}</p>
                        <p className="text-xs text-slate-500">Śr. pkt/rundę</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-rose-400 tabular-nums">{stats.avgDistancePerRound}</p>
                        <p className="text-xs text-slate-500">Śr. odległość</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-amber-400 tabular-nums">{stats.totalRoundsPlayed.toLocaleString()}</p>
                        <p className="text-xs text-slate-500">Rund ogółem</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900">
                  <CardHeader><CardTitle className="text-sm flex items-center gap-2 text-slate-300"><Users2 className="h-3.5 w-3.5" />Stan kont</CardTitle></CardHeader>
                  <CardContent>
                    <HorizBarChart
                      data={[
                        { label: 'Aktywni (30 dni)', value: stats.activeLast30Days },
                        { label: 'Aktywni (7 dni)', value: stats.activeLast7Days },
                        { label: 'Aktywni dziś', value: stats.activeToday },
                        { label: 'Zbanowani', value: stats.bannedUsers },
                      ]}
                      color="bg-cyan-500"
                    />
                  </CardContent>
                </Card>
              </div>

              {/* ── Najtrudniejsze lokacje ── */}
              <Card className="border-slate-800 bg-slate-900">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />Najtrudniejsze lokacje (top 10)
                  </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  {stats.hardestPanoramas.length === 0 ? (
                    <p className="text-slate-400 py-4 text-center text-sm">Brak danych (potrzeba min. 3 zgadnięć)</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-slate-500 text-xs border-b border-slate-800">
                          <th className="pb-2 text-left w-6">#</th>
                          <th className="pb-2 text-left">Lokacja</th>
                          <th className="pb-2 text-right">Śr. wynik</th>
                          <th className="pb-2 text-right hidden sm:table-cell">Śr. odl.</th>
                          <th className="pb-2 text-right hidden sm:table-cell">Złe piętro</th>
                          <th className="pb-2 text-right">Zgadnięcia</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/50">
                        {stats.hardestPanoramas.map((p, idx) => (
                          <tr key={p.panoramaId} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-2 text-slate-600 text-xs">{idx + 1}</td>
                            <td className="py-2">
                              <span className="text-slate-300 font-medium">{p.name}</span>
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-[10px] bg-slate-800 text-slate-400 border-2 border-[var(--gg-edge)] rounded px-1 py-0.5">{p.building}</span>
                                <span className="text-[10px] bg-slate-800 text-slate-500 border-2 border-[var(--gg-edge)] rounded px-1 py-0.5">P{p.floor}</span>
                              </div>
                            </td>
                            <td className="py-2 text-right">
                              <Badge variant="secondary">{p.avgScore} pkt</Badge>
                            </td>
                            <td className="py-2 text-right text-slate-400 hidden sm:table-cell">
                              {p.avgDistance != null ? `${p.avgDistance} px` : '—'}
                            </td>
                            <td className="py-2 text-right hidden sm:table-cell">
                              <span className={`text-xs font-medium ${p.wrongFloorRate > 0.3 ? 'text-rose-400' : 'text-slate-500'}`}>
                                {Math.round(p.wrongFloorRate * 100)}%
                              </span>
                            </td>
                            <td className="py-2 text-right text-slate-400 text-xs tabular-nums">{p.guesses}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>

            </div>
          )}
        </TabsContent>
        <TabsContent value="users" className="space-y-3 mt-4">
          {/* Top bar: total count + notify button */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm text-slate-400">
              {usersTotal > 0 ? (
                <>
                  <span className="text-slate-200 font-medium">{usersTotal}</span> użytkowników
                  {' · '}strona <span className="text-slate-200 font-medium">{usersPage}</span> z <span className="text-slate-200 font-medium">{Math.ceil(usersTotal / USERS_PAGE_SIZE)}</span>
                </>
              ) : 'Ładowanie…'}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNotifyVerify}
              disabled={notifying}
              className="border-violet-700/50 text-violet-400 hover:text-violet-300 hover:border-violet-500/50 text-xs"
            >
              {notifying ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Mail className="h-3.5 w-3.5 mr-1.5" />}
              Powiadom wszystkich o weryfikacji e-mail
            </Button>
          </div>

          {/* Modals */}
          {unbanTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
              <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
                <h2 className="font-bold text-lg">Odbanuj użytkownika</h2>
                <p className="text-slate-400 text-sm">Czy na pewno chcesz odbanować <span className="text-white font-semibold">{unbanTarget.username}</span>?</p>
                {unbanTarget.banReason && <p className="text-xs text-rose-400 bg-rose-500/10 rounded-lg px-3 py-2">Powód bana: {unbanTarget.banReason}</p>}
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setUnbanTarget(null)} className="flex-1 border-slate-700">Anuluj</Button>
                  <Button onClick={handleUnban} disabled={unbanning} className="flex-1 bg-emerald-600 hover:bg-emerald-500">
                    {unbanning ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Odbanuj'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {renameTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
              <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
                <h2 className="font-bold text-lg">Zmień nick</h2>
                <p className="text-slate-400 text-sm">Aktualny nick: <span className="text-white font-semibold">{renameTarget.username}</span></p>
                <form onSubmit={handleRename} className="space-y-3">
                  <Input
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    placeholder="Nowy nick (3-20 znaków)"
                    minLength={3}
                    maxLength={20}
                    pattern="[a-zA-Z0-9_]+"
                    required
                    className="bg-slate-800 border-slate-700"
                  />
                  <div className="flex gap-3">
                    <Button type="button" variant="outline" onClick={() => { setRenameTarget(null); setRenameValue('') }} className="flex-1 border-slate-700">Anuluj</Button>
                    <Button type="submit" disabled={renaming} className="flex-1 bg-indigo-600 hover:bg-indigo-500">
                      {renaming ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zapisz'}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {banTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
              <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
                <h2 className="font-bold text-lg text-rose-400">Zbanuj użytkownika</h2>
                <p className="text-slate-400 text-sm">Banowanie: <span className="text-white font-semibold">{banTarget.username}</span></p>
                <form onSubmit={handleBan} className="space-y-3">
                  <Input
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="Powód bana (wymagany)"
                    minLength={1}
                    maxLength={500}
                    required
                    className="bg-slate-800 border-slate-700"
                  />
                  <div className="flex gap-3">
                    <Button type="button" variant="outline" onClick={() => { setBanTarget(null); setBanReason('') }} className="flex-1 border-slate-700">Anuluj</Button>
                    <Button type="submit" disabled={banning} className="flex-1 bg-rose-600 hover:bg-rose-500">
                      {banning ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Zbanuj'}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* User search */}
          <Input
            value={userListSearch}
            onChange={(e) => setUserListSearch(e.target.value)}
            placeholder="Szukaj po nazwie lub emailu…"
            className="bg-slate-800 border-slate-700"
          />

          {users.filter((u) => {
            if (!userListSearch.trim()) return true
            const q = userListSearch.toLowerCase()
            return u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
          }).map((u) => (
            <div key={u.id} className={`border rounded-xl p-3 flex items-center gap-3 flex-wrap ${u.isBanned ? 'bg-rose-950/20 border-rose-800/40' : 'bg-slate-900 border-slate-800/60'}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${u.isBanned ? 'bg-rose-500/20 border border-rose-500/30 text-rose-300' : 'bg-indigo-500/20 border border-indigo-500/30 text-indigo-300'}`}>
                {(u.displayName || u.username)[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-200 truncate">{u.displayName || u.username}</span>
                  <span className="text-xs text-slate-500">@{u.username}</span>
                  {u.isAdmin && <span className="text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded px-1 py-0.5">ADMIN</span>}
                  {u.isModerator && <span className="text-[10px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded px-1 py-0.5">MOD</span>}
                  {u.isBanned && <span className="text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded px-1 py-0.5">ZBANOWANY</span>}
                </div>
                <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                  <p className="text-slate-500 text-xs truncate">{u.email} · {u.gamesPlayed} gier</p>
                  <span className="text-xs text-amber-400 font-semibold tabular-nums">{u.coins?.toLocaleString() ?? 0} 🪙</span>
                  <span className="text-xs text-cyan-400 font-semibold tabular-nums">{u.gems ?? 0} 💎</span>
                  {u.isBanned && u.banReason && <span className="text-xs text-rose-500 truncate">Powód: {u.banReason}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {u.isBanned ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setUnbanTarget(u)}
                    className="text-xs border-emerald-700/50 text-emerald-400 hover:text-emerald-300 hover:border-emerald-500/50"
                  >
                    <ShieldOff className="h-3 w-3 mr-1" />
                    Odbanuj
                  </Button>
                ) : !u.isAdmin && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setBanTarget(u); setBanReason('') }}
                    className="text-xs border-rose-700/50 text-rose-400 hover:text-rose-300 hover:border-rose-500/50"
                  >
                    <ShieldOff className="h-3 w-3 mr-1" />
                    Banuj
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setRenameTarget(u); setRenameValue(u.username) }}
                  className="text-xs border-slate-700 text-slate-300 hover:text-white hover:border-slate-500"
                >
                  <UserPen className="h-3 w-3 mr-1" />
                  Nick
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setGrantTarget(u); setGrantCoins(''); setGrantGems('') }}
                  className="text-xs border-slate-700 text-amber-400 hover:text-amber-300 hover:border-amber-500/50"
                >
                  <Wallet className="h-3 w-3 mr-1" />
                  Waluta
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={u.isAdmin || togglingMod === u.id}
                  onClick={() => toggleMod(u)}
                  className={`text-xs border-slate-700 ${u.isAdmin ? 'opacity-30 cursor-not-allowed' : u.isModerator ? 'text-rose-400 hover:text-rose-300 hover:border-rose-500/50' : 'text-cyan-400 hover:text-cyan-300 hover:border-cyan-500/50'}`}
                >
                  {togglingMod === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : u.isModerator ? 'Odbierz MOD' : 'Nadaj MOD'}
                </Button>
              </div>
            </div>
          ))}
          {usersLoading && (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            </div>
          )}
          {!usersLoading && users.filter((u) => {
            if (!userListSearch.trim()) return true
            const q = userListSearch.toLowerCase()
            return u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
          }).length === 0 && <p className="text-slate-400 text-center py-8">Brak użytkowników</p>}

          {/* Pagination */}
          {usersTotal > USERS_PAGE_SIZE && !userListSearch.trim() && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                size="sm"
                variant="outline"
                disabled={usersPage <= 1 || usersLoading}
                onClick={() => fetchUsers(usersPage - 1)}
                className="border-slate-700 text-slate-300 hover:text-white disabled:opacity-40"
              >
                ← Poprzednia
              </Button>
              <span className="text-sm text-slate-400 tabular-nums px-2">
                {usersPage} / {Math.ceil(usersTotal / USERS_PAGE_SIZE)}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={usersPage >= Math.ceil(usersTotal / USERS_PAGE_SIZE) || usersLoading}
                onClick={() => fetchUsers(usersPage + 1)}
                className="border-slate-700 text-slate-300 hover:text-white disabled:opacity-40"
              >
                Następna →
              </Button>
            </div>
          )}
        </TabsContent>

        {/* ── COSMETICS TAB ── */}
        <TabsContent value="cosmetics" className="space-y-4 mt-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-sm text-slate-400">{cosmetics.length} kosmetyków</p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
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
                className="gap-1.5 border-slate-700 text-slate-300 hover:text-white"
              >
                {resettingShop ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Resetuj rotację sklepu
              </Button>
              <Button size="sm" onClick={() => { setEditingCosmetic(null); setCosImagePreview(null); setCosCategory('avatar_frame'); setShowAddCosmetic(true) }} className="gap-1.5 bg-indigo-600 hover:bg-indigo-500">
                <Plus className="h-3.5 w-3.5" /> Dodaj kosmetyk
              </Button>
            </div>
          </div>

          {/* Add/Edit modal */}
          {(showAddCosmetic || editingCosmetic) && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-lg">{editingCosmetic ? 'Edytuj kosmetyk' : 'Dodaj kosmetyk'}</h2>
                  <button onClick={() => { setShowAddCosmetic(false); setEditingCosmetic(null); setCosImagePreview(null); setCosParticlePreview(null); setCosCategory('avatar_frame') }} className="text-slate-500 hover:text-slate-300 transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <form onSubmit={handleSaveCosmetic} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2 space-y-1.5">
                      <Label>Nazwa</Label>
                      <Input name="name" required defaultValue={editingCosmetic?.name} className="bg-slate-800 border-slate-700" />
                    </div>
                    <div className="col-span-2 space-y-1.5">
                      <Label>Opis</Label>
                      <Input name="description" required defaultValue={editingCosmetic?.description} className="bg-slate-800 border-slate-700" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Ikona (emoji)</Label>
                      <Input name="icon" defaultValue={editingCosmetic?.icon ?? '📦'} className="bg-slate-800 border-slate-700" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Kategoria</Label>
                      <select name="category" required value={cosCategory} onChange={(e) => setCosCategory(e.target.value)} className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100">
                        <option value="avatar_frame">Ramka avatara</option>
                        <option value="profile_theme">Motyw profilu</option>
                        <option value="boost">Boost</option>
                        <option value="title">Tytuł</option>
                        <option value="unlock">Odblokowanie</option>
                        <option value="features">Funkcja (animacja)</option>
                        <option value="cosmetic">Kosmetyk</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Typ przedmiotu</Label>
                      <select name="itemType" required defaultValue={editingCosmetic?.itemType ?? 'cosmetic'} className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100">
                        <option value="cosmetic">Kosmetyk</option>
                        <option value="consumable">Konsumable</option>
                        <option value="unlock">Odblokowanie</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Cena</Label>
                      <Input name="price" type="number" min={0} required defaultValue={editingCosmetic?.price ?? 100} className="bg-slate-800 border-slate-700" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Waluta</Label>
                      <select name="currency" required defaultValue={editingCosmetic?.currency ?? 'coins'} className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100">
                        <option value="coins">Monety</option>
                        <option value="gems">Gemy</option>
                      </select>
                    </div>
                    <div className="col-span-2 space-y-1.5">
                      <Label>Obraz (PNG/GIF — opcjonalnie)</Label>
                      {cosImagePreview && <img src={cosImagePreview} alt="" className="h-16 rounded-lg object-contain bg-slate-800 p-1" />}
                      {!cosImagePreview && editingCosmetic?.imageUrl && <img src={editingCosmetic.imageUrl} alt="" className="h-16 rounded-lg object-contain bg-slate-800 p-1" />}
                      <Input ref={cosFileRef} type="file" accept="image/*" className="bg-slate-800 border-slate-700" onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) setCosImagePreview(URL.createObjectURL(f))
                      }} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Rzadkość</Label>
                      <select name="rarity" defaultValue={editingCosmetic?.rarity ?? 'common'} className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100">
                        <option value="common">Zwykły</option>
                        <option value="uncommon">Niezwykły</option>
                        <option value="rare">Rzadki</option>
                        <option value="epic">Epicki</option>
                        <option value="legendary">Legendarny</option>
                        <option value="limited">Limited Edition</option>
                      </select>
                    </div>
                    {cosCategory === 'title' && (
                      <div className="space-y-1.5">
                        <Label>Efekt tytułu</Label>
                        <select name="titleEffect" defaultValue={editingCosmetic?.titleEffect ?? ''} className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100">
                          <option value="">Brak efektu</option>
                          <option value="glow">Glow (świecący)</option>
                          <option value="shiny">Shiny (lśniący)</option>
                          <option value="rainbow">Rainbow (tęczowy)</option>
                          <option value="particles">Particles (cząsteczki)</option>
                        </select>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label>Kolor cząsteczek (hex)</Label>
                      <div className="flex gap-2">
                        <Input name="particleColor" defaultValue={editingCosmetic?.particleColor ?? ''} placeholder="#a78bfa" className="bg-slate-800 border-slate-700 flex-1" />
                        <input type="color" defaultValue={editingCosmetic?.particleColor ?? '#a78bfa'} onChange={(e) => { const el = document.querySelector('input[name=particleColor]') as HTMLInputElement; if (el) el.value = e.target.value }} className="h-10 w-12 rounded-lg bg-slate-800 border-2 border-[var(--gg-edge)] cursor-pointer" />
                      </div>
                    </div>
                    <div className="col-span-2 space-y-1.5">
                      <Label>Obraz cząsteczek (PNG — opcjonalnie)</Label>
                      {cosParticlePreview && <img src={cosParticlePreview} alt="" className="h-8 rounded-lg object-contain bg-slate-800 p-1" />}
                      {!cosParticlePreview && editingCosmetic?.particleImageUrl && <img src={editingCosmetic.particleImageUrl} alt="" className="h-8 rounded-lg object-contain bg-slate-800 p-1" />}
                      <Input ref={cosParticleFileRef} type="file" accept="image/png,image/gif,image/webp" className="bg-slate-800 border-slate-700" onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) setCosParticlePreview(URL.createObjectURL(f))
                      }} />
                    </div>
                    <div className="col-span-2 flex items-center gap-4 flex-wrap">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" name="isDailyFree" value="true" defaultChecked={editingCosmetic?.isDailyFree} className="accent-indigo-500" />
                        <span className="text-sm text-slate-300">Darmowy dzienny</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" name="isPermanent" value="true" defaultChecked={(editingCosmetic as AdminCosmetic & { isPermanent?: boolean })?.isPermanent} className="accent-indigo-500" />
                        <span className="text-sm text-slate-300">Stały (zawsze w sklepie)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          name="isLimitedEdition"
                          value="true"
                          defaultChecked={(editingCosmetic as AdminCosmetic & { isLimitedEdition?: boolean })?.isLimitedEdition}
                          className="accent-rose-500"
                          onChange={(e) => {
                            const el = document.getElementById('limitedUntilField') as HTMLDivElement | null
                            if (el) el.style.display = e.target.checked ? 'block' : 'none'
                          }}
                        />
                        <span className="text-sm text-slate-300">Limitowana edycja <span className="text-rose-400">(tylko admin)</span></span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" name="isActive" value="true" defaultChecked={editingCosmetic?.isActive ?? true} className="accent-indigo-500" />
                        <span className="text-sm text-slate-300">Aktywny</span>
                      </label>
                    </div>
                    <div
                      id="limitedUntilField"
                      className="col-span-2 space-y-1.5"
                      style={{ display: (editingCosmetic as AdminCosmetic & { isLimitedEdition?: boolean })?.isLimitedEdition ? 'block' : 'none' }}
                    >
                      <Label>Dostępny do (czas wygaśnięcia oferty)</Label>
                      <Input
                        name="limitedUntil"
                        type="datetime-local"
                        defaultValue={(editingCosmetic as AdminCosmetic & { limitedUntil?: string })?.limitedUntil?.slice(0, 16) ?? ''}
                        className="bg-slate-800 border-slate-700"
                      />
                      <p className="text-xs text-slate-500">Zostaw puste, aby oferta nie wygasała automatycznie</p>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button type="submit" disabled={savingCosmetic} className="flex-1 bg-indigo-600 hover:bg-indigo-500 gap-2">
                      {savingCosmetic ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {editingCosmetic ? 'Zapisz zmiany' : 'Dodaj'}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => { setShowAddCosmetic(false); setEditingCosmetic(null); setCosImagePreview(null); setCosParticlePreview(null) }} className="border-slate-700">
                      Anuluj
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Sale modal */}
          {saleTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">Ustaw wyprzedaż — {saleTarget.name}</h2>
                  <button onClick={() => setSaleTarget(null)} className="text-slate-500 hover:text-slate-300 transition-colors"><X className="h-4 w-4" /></button>
                </div>
                <form onSubmit={handleSetSale} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Zniżka (%)</Label>
                    <Input name="salePercent" type="number" min={1} max={90} required defaultValue={20} className="bg-slate-800 border-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Koniec wyprzedaży</Label>
                    <Input name="saleEndsAt" type="datetime-local" required className="bg-slate-800 border-slate-700" />
                  </div>
                  <Button type="submit" className="w-full bg-rose-600 hover:bg-rose-500">Ustaw</Button>
                </form>
              </div>
            </div>
          )}

          {/* Cosmetics list */}
          <div className="space-y-2">
            {cosmetics.map((c) => (
              <div key={c.id} className={`bg-slate-900 border-2 border-[var(--gg-edge)] rounded-xl p-3 flex items-center gap-3 ${!c.isActive ? 'opacity-50' : ''}`}>
                <div className="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                  {c.imageUrl ? (
                    <Image src={c.imageUrl} alt={c.name} width={40} height={40} className="object-contain" unoptimized />
                  ) : (
                    <span className="text-xl">{c.icon}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-medium text-slate-200 text-sm truncate">{c.name}</span>
                    <span className="text-[10px] bg-slate-800 text-slate-400 border-2 border-[var(--gg-edge)] px-1 py-0.5 rounded">{c.category}</span>
                    {c.onSale && <span className="text-[10px] bg-rose-900/50 text-rose-300 border border-rose-800 px-1 py-0.5 rounded">-{c.salePercent}%</span>}
                    {c.isDailyFree && <span className="text-[10px] bg-emerald-900/50 text-emerald-300 border border-emerald-800 px-1 py-0.5 rounded">Gratis</span>}
                  </div>
                  <p className="text-xs text-slate-500">{c.price} {c.currency} · {c.itemType}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button size="sm" variant="ghost" onClick={() => { setEditingCosmetic(c); setCosCategory(c.category); setShowAddCosmetic(false); setCosImagePreview(null) }} className="h-7 w-7 p-0 text-slate-500 hover:text-slate-200">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setSaleTarget(c)} className="h-7 w-7 p-0 text-slate-500 hover:text-rose-400">
                    <Tag className="h-3.5 w-3.5" />
                  </Button>
                  {c.isActive && (
                    <Button size="sm" variant="ghost" onClick={() => handleSoftDelete(c.id)} className="h-7 w-7 p-0 text-slate-500 hover:text-rose-400">
                      <EyeOff className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {cosmetics.length === 0 && (
              <p className="text-slate-400 text-center py-8">Brak kosmetyków. Dodaj pierwszy!</p>
            )}
          </div>
        </TabsContent>

        {/* ── SEASON TAB ── */}
        <TabsContent value="season" className="mt-4 space-y-4">

          {/* Export card */}
          <Card className="border-slate-800 bg-slate-900">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Download className="h-4 w-4 text-indigo-400" />
                Eksport sezonu (ZIP)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-400">
                Pobiera archiwum ZIP z danymi wszystkich graczy i historią sezonów.
                Zawiera plik <code className="text-slate-300 bg-slate-800 px-1 rounded">players.json</code> do późniejszego importu
                oraz wyniki każdego zakończonego sezonu.
              </p>
              <Button
                variant="outline"
                disabled={exportingZip}
                onClick={handleExportZip}
                className="gap-2 border-indigo-700/50 text-indigo-400 hover:text-indigo-300 hover:border-indigo-500/50"
              >
                {exportingZip ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Pobierz kopię zapasową (.zip)
              </Button>
            </CardContent>
          </Card>

          {/* Import card */}
          <Card className="border-slate-800 bg-slate-900">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileUp className="h-4 w-4 text-emerald-400" />
                Import graczy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-400">
                Przywraca statystyki graczy z pliku <code className="text-slate-300 bg-slate-800 px-1 rounded">players.json</code> pobranego
                wcześniej jako ZIP. Gracze są dopasowywani po nazwie użytkownika — konta, których nie ma w bazie, są pomijane.
              </p>
              <form onSubmit={handleImportPlayers} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Plik players.json</label>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept=".json,application/json"
                    required
                    onChange={(e) => { setImportFile(e.target.files?.[0] ?? null); setImportResult(null) }}
                    className="block w-full text-sm text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-700 file:text-slate-200 hover:file:bg-slate-600 file:cursor-pointer cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-4 flex-wrap">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={importRestoreCoins}
                      onChange={(e) => setImportRestoreCoins(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span className="text-slate-300">Przywróć monety 🪙</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={importRestoreGems}
                      onChange={(e) => setImportRestoreGems(e.target.checked)}
                      className="accent-cyan-500"
                    />
                    <span className="text-slate-300">Przywróć gemy 💎</span>
                  </label>
                </div>
                <p className="text-xs text-slate-500">
                  Zawsze przywracane: poziom, XP, wynik, liczba gier, wygrane, trofea.<br />
                  Monety i gemy domyślnie pominięte (zaznacz powyżej jeśli chcesz je też przywrócić).
                </p>
                <Button
                  type="submit"
                  disabled={importing || !importFile}
                  className="gap-2 bg-emerald-700 hover:bg-emerald-600 text-white"
                >
                  {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                  Importuj graczy
                </Button>
              </form>
              {importResult && (
                <div className="rounded-xl border-2 border-[var(--gg-edge)] bg-slate-950 p-4 space-y-1.5 text-sm">
                  <p className="font-semibold text-slate-200">Wynik importu</p>
                  <p className="text-emerald-400">Zaktualizowano: <span className="font-bold">{importResult.updated}</span></p>
                  <p className="text-slate-400">Pominięto (nie znaleziono): <span className="font-bold">{importResult.skipped}</span></p>
                  <p className="text-slate-500 text-xs">Plik zawierał {importResult.total} rekordów</p>
                  {importResult.errors.length > 0 && (
                    <div className="mt-2 space-y-0.5">
                      <p className="text-rose-400 text-xs font-semibold">Błędy ({importResult.errors.length}):</p>
                      {importResult.errors.map((e, i) => (
                        <p key={i} className="text-rose-500 text-xs font-mono">{e}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Season reset card */}
          <Card className="border-slate-800 bg-slate-900">
            <CardHeader>
              <CardTitle className="text-base">Reset sezonu</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-400">
                Zamyka aktualny sezon, zapisuje top 100 graczy w historii i zeruje poziomy,
                doświadczenie, wyniki, liczniki gier i wygrane. Monety, klejnoty i kosmetyki
                są zachowywane. Odebrane nagrody z Battle Passa są kasowane (można je
                zdobyć ponownie).
              </p>
              <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                Zalecane: najpierw pobierz kopię zapasową ZIP powyżej, a dopiero potem wykonaj reset.
              </p>
              <Button
                variant="destructive"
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
                className="gap-2"
              >
                {resettingSeason && <Loader2 className="h-4 w-4 animate-spin" />}
                Zakończ sezon i zresetuj rankingi
              </Button>
              {lastSeasonReset && (
                <p className="text-xs text-slate-400">
                  Ostatni reset: Sezon {lastSeasonReset.closedSeason} → Sezon {lastSeasonReset.newSeason}
                  {' '}({lastSeasonReset.snapshotCount} graczy w historii)
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── CODES TAB ── */}
        {!isModOnly && (
          <TabsContent value="codes" className="space-y-5 mt-4">

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="border-slate-800 bg-slate-900">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-black text-slate-100">{codes.length}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Wszystkich</p>
                </CardContent>
              </Card>
              <Card className="border-slate-800 bg-slate-900">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-black text-amber-400">{codes.filter((c) => c.type === 'one_time' && c.isActive).length}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Jednorazowe aktywne</p>
                </CardContent>
              </Card>
              <Card className="border-slate-800 bg-slate-900">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-black text-indigo-400">{codes.filter((c) => c.type === 'permanent' && c.isActive).length}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Stałe aktywne</p>
                </CardContent>
              </Card>
            </div>

            {/* Generate one-time codes */}
            <Card className="border-slate-800 bg-slate-900">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-200 flex items-center gap-2">⚡ Generuj kody jednorazowe</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Ile kodów</Label>
                    <Input type="number" min={1} max={100} value={genCount} onChange={(e) => setGenCount(e.target.value)} placeholder="5" className="bg-slate-800 border-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1">🪙 Monety</Label>
                    <Input type="number" min={0} value={genCoins} onChange={(e) => setGenCoins(e.target.value)} placeholder="100" className="bg-slate-800 border-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1">💎 Gemy</Label>
                    <Input type="number" min={0} value={genGems} onChange={(e) => setGenGems(e.target.value)} placeholder="0" className="bg-slate-800 border-slate-700" />
                  </div>
                </div>
                <Button onClick={handleGenerateCodes} disabled={generating} className="bg-indigo-600 hover:bg-indigo-500 text-white">
                  {generating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Generuj kody
                </Button>
                {generatedCodes.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-400">Wygenerowano {generatedCodes.length} kodów</p>
                      <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(generatedCodes.join('\n'))} className="text-xs border-slate-700 text-slate-400 hover:text-slate-200">
                        Kopiuj wszystkie
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-950 border-2 border-[var(--gg-edge)] max-h-40 overflow-y-auto">
                      {generatedCodes.map((c) => (
                        <span key={c} onClick={() => navigator.clipboard.writeText(c)} title="Kliknij, aby skopiować" className="font-mono text-xs font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2 py-1 rounded-lg cursor-pointer hover:bg-indigo-500/20 transition-colors select-all">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Add single code manually */}
            <Card className="border-slate-800 bg-slate-900">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-200 flex items-center gap-2">➕ Dodaj kod ręcznie</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Kod <span className="text-slate-600 font-normal">(puste = auto)</span></Label>
                    <Input value={manualCode} onChange={(e) => setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="AB3CK" maxLength={16} className="bg-slate-800 border-slate-700 font-mono tracking-widest" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Typ</Label>
                    <div className="flex rounded-lg overflow-hidden border-2 border-[var(--gg-edge)]">
                      <button onClick={() => setManualType('one_time')} className={`flex-1 py-2 text-xs font-semibold transition-colors ${manualType === 'one_time' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}>
                        Jednorazowy
                      </button>
                      <button onClick={() => setManualType('permanent')} className={`flex-1 py-2 text-xs font-semibold transition-colors ${manualType === 'permanent' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}>
                        Stały
                      </button>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1">🪙 Monety</Label>
                    <Input type="number" min={0} value={manualCoins} onChange={(e) => setManualCoins(e.target.value)} placeholder="0" className="bg-slate-800 border-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1">💎 Gemy</Label>
                    <Input type="number" min={0} value={manualGems} onChange={(e) => setManualGems(e.target.value)} placeholder="0" className="bg-slate-800 border-slate-700" />
                  </div>
                </div>
                <Button onClick={handleAddCode} disabled={addingCode} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  {addingCode ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Dodaj kod
                </Button>
              </CardContent>
            </Card>

            {/* Code list */}
            <Card className="border-slate-800 bg-slate-900">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-sm text-slate-200">📋 Lista kodów</CardTitle>
                  <Input value={codeSearch} onChange={(e) => setCodeSearch(e.target.value)} placeholder="Szukaj kodu…" className="max-w-[200px] h-7 text-xs bg-slate-800 border-slate-700" />
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {codesLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-slate-500" /></div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500">
                          <th className="text-left px-4 py-2.5 font-semibold">Kod</th>
                          <th className="text-left px-4 py-2.5 font-semibold">Typ</th>
                          <th className="text-left px-4 py-2.5 font-semibold">Nagroda</th>
                          <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                          <th className="text-left px-4 py-2.5 font-semibold">Użycia</th>
                          <th className="px-4 py-2.5" />
                        </tr>
                      </thead>
                      <tbody>
                        {codes
                          .filter((c) => !codeSearch || c.code.includes(codeSearch.toUpperCase()))
                          .map((c) => (
                          <tr key={c.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                            <td className="px-4 py-3 font-mono font-bold text-slate-200 tracking-widest">{c.code}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-md font-semibold ${c.type === 'one_time' ? 'bg-amber-500/10 text-amber-400' : 'bg-indigo-500/10 text-indigo-400'}`}>
                                {c.type === 'one_time' ? 'Jednorazowy' : 'Stały'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-300">
                              {c.coins > 0 && <span className="text-amber-400">🪙 {c.coins}</span>}
                              {c.coins > 0 && c.gems > 0 && <span className="text-slate-600 mx-1">·</span>}
                              {c.gems > 0 && <span className="text-cyan-400">💎 {c.gems}</span>}
                              {c.coins === 0 && c.gems === 0 && <span className="text-slate-600">—</span>}
                            </td>
                            <td className="px-4 py-3">
                              {c.isActive ? (
                                <span className="flex items-center gap-1 text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> Aktywny</span>
                              ) : (
                                <span className="flex items-center gap-1 text-slate-500"><span className="w-1.5 h-1.5 rounded-full bg-slate-600 inline-block" /> Nieaktywny</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-400">
                              {c._count.redemptions}
                              {c.type === 'one_time' && c.redemptions[0] && (
                                <span className="ml-1 text-slate-600">({c.redemptions[0].user.username})</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <Button size="sm" variant="destructive" onClick={() => handleDeactivateCode(c.id)} className="h-6 px-2 text-xs">
                                <X className="h-3 w-3" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {codes.filter((c) => !codeSearch || c.code.includes(codeSearch.toUpperCase())).length === 0 && (
                          <tr><td colSpan={6} className="text-center py-8 text-slate-500">Brak kodów</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

          </TabsContent>
        )}

        {!isModOnly && (
          <TabsContent value="email" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

              {/* Compose form */}
              <div className="lg:col-span-2">
                <Card className="bg-slate-900 border-slate-800">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2 text-slate-300">
                      <Mail className="h-4 w-4 text-indigo-400" />
                      Nowa wiadomość
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSendEmail} className="space-y-3">
                      {/* To field with user search */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Do</label>
                        <div className="relative">
                          <Input
                            type="email"
                            required
                            placeholder="adres@email.com"
                            value={composeTo}
                            onChange={(e) => setComposeTo(e.target.value)}
                            className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
                          />
                        </div>
                        {/* User quick-pick */}
                        <div className="flex gap-2 items-center">
                          <span className="text-xs text-slate-600 shrink-0">lub wybierz użytkownika:</span>
                          <div className="relative flex-1">
                            <Input
                              placeholder="szukaj po nicku / emailu…"
                              value={userSearch}
                              onChange={(e) => setUserSearch(e.target.value)}
                              className="bg-slate-800/60 border-slate-700/60 text-slate-300 placeholder:text-slate-600 text-xs h-7 px-2"
                            />
                            {filteredUsers.length > 0 && (
                              <div className="absolute top-full left-0 right-0 z-10 mt-1 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg shadow-xl overflow-hidden">
                                {filteredUsers.map((u) => (
                                  <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => { setComposeTo(u.email); setUserSearch('') }}
                                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-700 transition-colors text-left"
                                  >
                                    <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-300 shrink-0">
                                      {(u.displayName || u.username)[0].toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-medium text-slate-200 truncate">{u.displayName || u.username}</p>
                                      <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Temat</label>
                        <Input
                          required
                          placeholder="Temat wiadomości"
                          value={composeSubject}
                          onChange={(e) => setComposeSubject(e.target.value)}
                          className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Treść</label>
                        <textarea
                          required
                          rows={10}
                          placeholder="Wpisz treść wiadomości…"
                          value={composeBody}
                          onChange={(e) => setComposeBody(e.target.value)}
                          maxLength={10000}
                          className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 resize-y focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all min-h-[180px]"
                        />
                        <p className="text-right text-xs text-slate-600">{composeBody.length} / 10 000</p>
                      </div>

                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          disabled={sendingEmail}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white gap-2"
                        >
                          {sendingEmail
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : <Mail className="h-4 w-4" />}
                          Wyślij wiadomość
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </div>

              {/* Tips sidebar */}
              <div className="space-y-3">
                <Card className="bg-slate-900 border-slate-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs text-slate-400 uppercase tracking-wider">Wskazówki</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs text-slate-500 leading-relaxed">
                    <p>Email zostanie wysłany w imieniu <span className="text-slate-300">noreply@gorkaguesser.pl</span> z brandingiem GórkaGuesser.</p>
                    <p>Możesz wpisać dowolny adres e-mail lub wybrać zarejestrowanego użytkownika z listy po lewej.</p>
                    <p>Nowe linie w treści są automatycznie zamieniane na <code className="text-slate-400">{'<br>'}</code> w emailu.</p>
                    <p className="text-amber-500/80">Pamiętaj — emaile wysłane tą drogą nie są zapisywane w systemie. Zachowaj kopię jeśli potrzebujesz historii.</p>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs text-slate-400 uppercase tracking-wider">Szybkie szablony</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      { label: 'Odpowiedź na support', subject: 'Odpowiedź na Twoje zgłoszenie · GórkaGuesser', body: 'Cześć,\n\nDziękujemy za kontakt z zespołem GórkaGuesser.\n\n[Twoja odpowiedź]\n\nPozdrawiamy,\nZespół GórkaGuesser' },
                      { label: 'Ostrzeżenie', subject: 'Ostrzeżenie na koncie · GórkaGuesser', body: 'Cześć,\n\nTwoje konto otrzymało ostrzeżenie z następującego powodu:\n\n[Powód]\n\nProsimy o przestrzeganie regulaminu. Kolejne naruszenia mogą skutkować banem.\n\nZespół GórkaGuesser' },
                      { label: 'Info o aktualizacji', subject: 'Nowa aktualizacja GórkaGuesser!', body: 'Cześć,\n\nMamy świetne wiadomości — właśnie wylądowała nowa aktualizacja GórkaGuesser!\n\n[Co nowego]\n\nZapraszamy do gry!\nZespół GórkaGuesser' },
                    ].map((t) => (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => { setComposeSubject(t.subject); setComposeBody(t.body) }}
                        className="w-full text-left text-xs text-indigo-400 hover:text-indigo-300 py-1.5 px-2.5 rounded-lg hover:bg-indigo-500/10 transition-colors border border-transparent hover:border-indigo-500/20"
                      >
                        {t.label}
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </div>

            </div>
          </TabsContent>
        )}

      </Tabs>

      {/* Grant currency modal — outside Tabs so it renders on any tab */}
      {grantTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-100">Dodaj walutę</h2>
                <p className="text-xs text-slate-500 mt-0.5">{grantTarget.username} · 🪙 {grantTarget.coins.toLocaleString()} · 💎 {grantTarget.gems}</p>
              </div>
              <button onClick={() => setGrantTarget(null)} className="text-slate-500 hover:text-slate-300 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleGrant} className="space-y-3">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <span>🪙</span> Monety (może być ujemna)
                </Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={grantCoins}
                  onChange={(e) => setGrantCoins(e.target.value)}
                  className="bg-slate-800 border-slate-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <span>💎</span> Gemy (może być ujemna)
                </Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={grantGems}
                  onChange={(e) => setGrantGems(e.target.value)}
                  className="bg-slate-800 border-slate-700"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setGrantTarget(null)} className="flex-1 border-slate-700 text-slate-400">
                  Anuluj
                </Button>
                <Button type="submit" disabled={granting} className="flex-1 bg-amber-600 hover:bg-amber-500 text-white">
                  {granting ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Wallet className="h-4 w-4 mr-1.5" /> Zatwierdź</>}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit panorama modal */}
      {editPanorama && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800 bg-slate-900 shrink-0">
            <button onClick={() => setEditPanorama(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
              <X className="h-4 w-4" />
            </button>
            <h2 className="font-bold text-slate-200 flex-1">Edytuj: {editPanorama.name}</h2>
            <button
              onClick={handleEditSave}
              disabled={editSaving}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm transition-colors"
            >
              {editSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Zapisz
            </button>
          </div>
          <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
            {/* Panorama preview */}
            <div className="flex-1 relative min-h-48">
              <PanoramaViewer panoramaPath={editPanorama.panoramaPath} className="h-full w-full" />
            </div>
            {/* Edit controls */}
            <div className="w-full lg:w-80 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col gap-4 p-4 overflow-y-auto shrink-0">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nazwa lokacji</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={100}
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/60"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Lokalizacja na mapie</label>
                <LocationPicker value={editPickerValue} onChange={(x, y, floor) => {
                  setEditPickerValue({ x, y, floor })
                  if (!editMultiFloor) setEditValidFloors([floor])
                }} />
                <p className="text-emerald-400 text-xs">Piętro {editPickerValue.floor} · x: {Math.round(editPickerValue.x)} · y: {Math.round(editPickerValue.y)}</p>
              </div>
              {/* Multi-floor checkbox */}
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMultiFloor}
                    onChange={(e) => {
                      setEditMultiFloor(e.target.checked)
                      if (e.target.checked && !editValidFloors.includes(editPickerValue.floor)) {
                        setEditValidFloors([editPickerValue.floor])
                      }
                    }}
                    className="accent-indigo-500 w-4 h-4"
                  />
                  <span className="text-sm text-slate-300">Obowiązuje na wielu piętrach</span>
                </label>
                {editMultiFloor && (
                  <div className="pl-6 space-y-1.5">
                    <p className="text-xs text-slate-500">Wybierz piętra, na których pin jest poprawną odpowiedzią:</p>
                    <div className="flex gap-2 flex-wrap">
                      {[1, 2, 3, 4, 5].map((floor) => (
                        <button
                          key={floor}
                          type="button"
                          onClick={() => toggleEditFloor(floor)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            editValidFloors.includes(floor) ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          P{floor}
                        </button>
                      ))}
                    </div>
                    {editValidFloors.length > 0 && (
                      <p className="text-xs text-indigo-400">Aktywne piętra: {editValidFloors.map((f) => `P${f}`).join(', ')}</p>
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
