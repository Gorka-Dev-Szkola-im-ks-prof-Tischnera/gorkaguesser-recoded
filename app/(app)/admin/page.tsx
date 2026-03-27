'use client'

import { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { Settings, Upload, Loader2, BarChart3, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface Panorama { id: number; name: string; floor: number; x: number; y: number; panoramaPath: string; isActive: boolean; createdAt: string }
interface Stats { totalUsers: number; totalGames: number; totalPanoramas: number; hardestPanoramas: { panoramaId: number; name: string; avgScore: number; guesses: number }[] }
interface AdminUser { id: number; username: string; email: string; isAdmin: boolean; isModerator: boolean; createdAt: string; gamesPlayed: number }

export default function AdminPage() {
  const [panoramas, setPanoramas] = useState<Panorama[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [uploading, setUploading] = useState(false)
  const [togglingMod, setTogglingMod] = useState<number | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const coordImageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    fetch('/api/admin/panoramas').then((r) => r.json()).then(setPanoramas)
    fetch('/api/admin/stats').then((r) => r.json()).then(setStats)
    fetch('/api/admin/users').then((r) => r.json()).then(setUsers)
  }, [])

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

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setCoords(null)
  }

  function handleMapCoordClick(e: React.MouseEvent<HTMLImageElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.round(e.clientX - rect.left)
    const y = Math.round(e.clientY - rect.top)
    setCoords({ x, y })
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const file = fileRef.current?.files?.[0]
    if (!file) { toast.error('Wybierz plik'); return }

    const meta = {
      name: data.get('name') as string,
      floor: parseInt(data.get('floor') as string),
      x: coords?.x ?? parseFloat(data.get('x') as string),
      y: coords?.y ?? parseFloat(data.get('y') as string),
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
        setPreviewUrl(null); setCoords(null)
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

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="h-6 w-6 text-indigo-400" />
        <h1 className="text-2xl font-bold">Panel admina</h1>
      </div>

      <Tabs defaultValue="panoramas">
        <TabsList className="bg-slate-800">
          <TabsTrigger value="panoramas">Panoramy</TabsTrigger>
          <TabsTrigger value="upload">Dodaj panoramę</TabsTrigger>
          <TabsTrigger value="stats">Statystyki</TabsTrigger>
          <TabsTrigger value="users">Użytkownicy</TabsTrigger>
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
                <Button variant="ghost" size="sm" onClick={() => toggleActive(p)} className="flex-shrink-0">
                  {p.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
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
                    <Input id="floor" name="floor" type="number" min={1} max={4} defaultValue={1} required className="bg-slate-800 border-slate-700" />
                  </div>
                </div>

                {/* Coordinate picker — click on the floor plan to set x/y */}
                <div className="space-y-1.5">
                  <Label>Lokalizacja na mapie (kliknij na rzucie piętra)</Label>
                  <div className="relative border border-slate-700 rounded overflow-hidden" style={{ maxHeight: 300 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={coordImageRef}
                      src="/maps/floor_1.png"
                      alt="Plan piętra"
                      className="w-full cursor-crosshair"
                      onClick={handleMapCoordClick}
                      draggable={false}
                    />
                    {coords && (
                      <div className="absolute pointer-events-none text-2xl" style={{ left: coords.x, top: coords.y, transform: 'translate(-50%,-100%)' }}>📍</div>
                    )}
                  </div>
                  {coords
                    ? <p className="text-emerald-400 text-sm">x: {coords.x}, y: {coords.y}</p>
                    : <p className="text-slate-400 text-sm">Lub wpisz ręcznie poniżej</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="x">X</Label>
                    <Input id="x" name="x" type="number" value={coords?.x ?? ''} onChange={(e) => setCoords((c) => ({ x: parseInt(e.target.value)||0, y: c?.y??0 }))} placeholder="0" className="bg-slate-800 border-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="y">Y</Label>
                    <Input id="y" name="y" type="number" value={coords?.y ?? ''} onChange={(e) => setCoords((c) => ({ x: c?.x??0, y: parseInt(e.target.value)||0 }))} placeholder="0" className="bg-slate-800 border-slate-700" />
                  </div>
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
          {users.map((u) => (
            <div key={u.id} className="bg-slate-900 border border-slate-800/60 rounded-xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-sm font-bold text-indigo-300 shrink-0">
                {u.username[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-200 truncate">{u.username}</span>
                  {u.isAdmin && <span className="text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded px-1 py-0.5">ADMIN</span>}
                  {u.isModerator && <span className="text-[10px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded px-1 py-0.5">MOD</span>}
                </div>
                <p className="text-slate-500 text-xs truncate">{u.email} · {u.gamesPlayed} gier</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={u.isAdmin || togglingMod === u.id}
                onClick={() => toggleMod(u)}
                className={`shrink-0 text-xs border-slate-700 ${u.isAdmin ? 'opacity-30 cursor-not-allowed' : u.isModerator ? 'text-rose-400 hover:text-rose-300 hover:border-rose-500/50' : 'text-cyan-400 hover:text-cyan-300 hover:border-cyan-500/50'}`}
              >
                {togglingMod === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : u.isModerator ? 'Odbierz MOD' : 'Nadaj MOD'}
              </Button>
            </div>
          ))}
          {users.length === 0 && <p className="text-slate-400 text-center py-8">Brak użytkowników</p>}
        </TabsContent>

      </Tabs>
    </div>
  )
}
