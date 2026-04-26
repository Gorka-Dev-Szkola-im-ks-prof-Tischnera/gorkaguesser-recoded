'use client'

import { useEffect, useState, useRef } from 'react'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import { toast } from 'sonner'
import { Settings, Upload, Loader2, BarChart3, Eye, EyeOff, Palette, Plus, X, Tag, Pencil, RefreshCw, Wallet, Save, ShieldOff, UserPen } from 'lucide-react'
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
interface Stats { totalUsers: number; totalGames: number; totalPanoramas: number; hardestPanoramas: { panoramaId: number; name: string; avgScore: number; guesses: number }[] }
interface AdminUser { id: number; username: string; email: string; isAdmin: boolean; isModerator: boolean; isBanned: boolean; banReason: string | null; createdAt: string; gamesPlayed: number; coins: number; gems: number }
interface AdminCosmetic { id: number; name: string; description: string; icon: string; imageUrl: string | null; category: string; itemType: string; rarity: string; isPermanent: boolean; price: number; currency: string; onSale: boolean; salePercent: number; saleEndsAt: string | null; isActive: boolean; isDailyFree: boolean; requiresItemId: number | null; particleColor: string | null; particleImageUrl: string | null; titleEffect: string | null }
interface AdminCode { id: number; code: string; type: string; coins: number; gems: number; isActive: boolean; createdAt: string; expiresAt: string | null; _count: { redemptions: number }; redemptions: { userId: number; user: { username: string }; redeemedAt: string }[] }

export default function AdminPage() {
  const { data: session } = useSession()
  const isModOnly = !session?.user?.isAdmin && !!session?.user?.isModerator
  const [panoramas, setPanoramas] = useState<Panorama[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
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
  const [resettingShop, setResettingShop] = useState(false)
  const [resettingSeason, setResettingSeason] = useState(false)
  const [lastSeasonReset, setLastSeasonReset] = useState<{ closedSeason: number; newSeason: number; snapshotCount: number } | null>(null)
  const [cosImagePreview, setCosImagePreview] = useState<string | null>(null)
  const [cosParticlePreview, setCosParticlePreview] = useState<string | null>(null)
  const [cosCategory, setCosCategory] = useState<string>('avatar_frame')
  const cosFileRef = useRef<HTMLInputElement>(null)
  const cosParticleFileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch('/api/admin/panoramas').then((r) => r.json()).then(setPanoramas)
    fetch('/api/admin/stats').then((r) => r.json()).then(setStats)
    fetch('/api/admin/users').then((r) => r.json()).then(setUsers)
    fetch('/api/admin/cosmetics').then((r) => r.json()).then(setCosmetics)
    setCodesLoading(true)
    fetch('/api/admin/codes').then((r) => r.json()).then(setCodes).finally(() => setCodesLoading(false))
  }, [])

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

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="h-6 w-6 text-indigo-400" />
        <h1 className="text-2xl font-bold">{isModOnly ? 'Panel moderatora' : 'Panel admina'}</h1>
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
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Użytkownicy', value: stats.totalUsers },
                  { label: 'Rozegrane gry', value: stats.totalGames },
                  { label: 'Panoramy', value: stats.totalPanoramas },
                ].map(({ label, value }) => (
                  <Card key={label} className="border-slate-800 bg-slate-900">
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-indigo-400">{value}</p>
                      <p className="text-slate-400 text-sm">{label}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Card className="border-slate-800 bg-slate-900">
                <CardHeader><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" />Najtrudniejsze lokacje</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {stats.hardestPanoramas.map((p) => (
                    <div key={p.panoramaId} className="flex items-center justify-between text-sm">
                      <span className="text-slate-300">{p.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-400">{p.guesses} zgadnięć</span>
                        <Badge variant="secondary">Śr. {p.avgScore} pkt</Badge>
                      </div>
                    </div>
                  ))}
                  {stats.hardestPanoramas.length === 0 && <p className="text-slate-400">Brak danych</p>}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
        <TabsContent value="users" className="space-y-3 mt-4">
          {/* Modals */}
          {unbanTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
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
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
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

          {users.map((u) => (
            <div key={u.id} className={`border rounded-xl p-3 flex items-center gap-3 flex-wrap ${u.isBanned ? 'bg-rose-950/20 border-rose-800/40' : 'bg-slate-900 border-slate-800/60'}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${u.isBanned ? 'bg-rose-500/20 border border-rose-500/30 text-rose-300' : 'bg-indigo-500/20 border border-indigo-500/30 text-indigo-300'}`}>
                {u.username[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-200 truncate">{u.username}</span>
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
                {u.isBanned && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setUnbanTarget(u)}
                    className="text-xs border-emerald-700/50 text-emerald-400 hover:text-emerald-300 hover:border-emerald-500/50"
                  >
                    <ShieldOff className="h-3 w-3 mr-1" />
                    Odbanuj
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
          {users.length === 0 && <p className="text-slate-400 text-center py-8">Brak użytkowników</p>}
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
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl">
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
                      <select name="category" required value={cosCategory} onChange={(e) => setCosCategory(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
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
                      <select name="itemType" required defaultValue={editingCosmetic?.itemType ?? 'cosmetic'} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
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
                      <select name="currency" required defaultValue={editingCosmetic?.currency ?? 'coins'} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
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
                      <select name="rarity" defaultValue={editingCosmetic?.rarity ?? 'common'} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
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
                        <select name="titleEffect" defaultValue={editingCosmetic?.titleEffect ?? ''} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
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
                        <input type="color" defaultValue={editingCosmetic?.particleColor ?? '#a78bfa'} onChange={(e) => { const el = document.querySelector('input[name=particleColor]') as HTMLInputElement; if (el) el.value = e.target.value }} className="h-10 w-12 rounded-lg bg-slate-800 border border-slate-700 cursor-pointer" />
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
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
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
              <div key={c.id} className={`bg-slate-900 border border-slate-800/60 rounded-xl p-3 flex items-center gap-3 ${!c.isActive ? 'opacity-50' : ''}`}>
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
                    <span className="text-[10px] bg-slate-800 text-slate-400 border border-slate-700 px-1 py-0.5 rounded">{c.category}</span>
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
        <TabsContent value="season" className="mt-4">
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
              <Button
                variant="destructive"
                disabled={resettingSeason}
                onClick={async () => {
                  if (!confirm('Na pewno? Ta operacja jest nieodwracalna i zresetuje poziomy wszystkich graczy.')) return
                  setResettingSeason(true)
                  try {
                    const res = await fetch('/api/admin/season-reset', { method: 'POST' })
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
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-40 overflow-y-auto">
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
                    <div className="flex rounded-lg overflow-hidden border border-slate-700">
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

      </Tabs>

      {/* Grant currency modal — outside Tabs so it renders on any tab */}
      {grantTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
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
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/60"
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
