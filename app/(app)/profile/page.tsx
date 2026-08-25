'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Loader2, Camera, Save, Lock, ChevronDown, ChevronUp,
  Link2, MessageSquare, Trophy, Gamepad2, Star, TrendingUp, LogOut,
  Gift, X, UserCheck, Check, Plus, ShoppingBag, Zap, Pencil, Mail,
} from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { signOut, useSession } from 'next-auth/react'
import { getProfileTheme } from '@/lib/profileThemes'
import { getFontFamily, FONT_FAMILIES } from '@/lib/shopFonts'
import UploadConsentModal from '@/components/UploadConsentModal'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

interface EquippedItem { id: number; name: string; icon: string; imageUrl: string | null; category: string; particleColor?: string | null; particleImageUrl?: string | null; titleEffect?: string | null; frameEffect?: string | null }
interface InventoryItem { itemId: number; quantity: number; isEquipped: boolean; item: { id: number; name: string; icon: string; imageUrl: string | null; category: string; itemType: string } }

interface Profile {
  id: number
  username: string
  displayName: string
  email: string
  bio: string
  instagram: string
  discord: string
  avatarUrl: string | null
  bannerUrl: string | null
  coins: number
  gems: number
  totalScore: number
  level: number
  experience: number
  xpBoostActiveUntil: string | null
  xpBoostMultiplier: number
  coinsBoostActiveUntil: string | null
  coinsBoostMultiplier: number
  gamesPlayed: number
  wins: number
  versusWins: number
  isAdmin: boolean
  isModerator: boolean
  xpProgress: { current: number; needed: number; pct: number }
  bannerUnlocked: boolean
  bannerBlurBg: boolean
  equippedFrame: EquippedItem | null
  equippedTheme: EquippedItem | null
  equippedTitle: EquippedItem | null
  equippedFont: EquippedItem | null
  inventory: InventoryItem[]
}

interface ShopItem { id: number; name: string; icon: string; imageUrl?: string | null; price: number; currency: string }
interface Friend { id: number; username: string; displayName: string; avatarUrl: string | null; level: number; isOnline: boolean }
interface PendingFriend extends Friend { friendshipId: number }

function BoostCard({ inv, onActivated }: { inv: InventoryItem; onActivated: () => void }) {
  const [activating, setActivating] = useState(false)

  async function handleActivate() {
    setActivating(true)
    try {
      const res = await fetch('/api/boost/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: inv.item.id }),
      })
      const data = await res.json()
      if (res.ok) {
        const expires = new Date(data.expiresAt)
        const label = expires.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
        toast.success(`Boost aktywowany do ${label}!`)
        onActivated()
      } else {
        toast.error(data.error ?? 'Nie udało się aktywować.')
      }
    } catch {
      toast.error('Błąd połączenia.')
    } finally {
      setActivating(false)
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-xl px-3 py-2 bg-slate-800/60 border-2 border-[var(--gg-edge)]">
      <div className="w-8 h-8 bg-slate-700 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
        {inv.item.imageUrl ? (
          <Image src={inv.item.imageUrl} alt={inv.item.name} width={32} height={32} className="object-contain" unoptimized />
        ) : (
          <span className="text-lg">{inv.item.icon}</span>
        )}
      </div>
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-medium text-slate-200 truncate">{inv.item.name}</span>
        <span className="text-[10px] text-indigo-400 font-bold">x{inv.quantity}</span>
      </div>
      <button
        onClick={handleActivate}
        disabled={activating}
        className="text-xs font-semibold px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-all flex items-center gap-1 shrink-0"
      >
        {activating ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Aktywuj'}
      </button>
    </div>
  )
}

export default function ProfilePage() {
  const router = useRouter()
  const { update: updateSession } = useSession()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [saving, setSaving] = useState(false)
  const [changingPw, setChangingPw] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [changingEmail, setChangingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailCodeSent, setEmailCodeSent] = useState(false)
  const [emailCode, setEmailCode] = useState('')
  const [verifyingEmailCode, setVerifyingEmailCode] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const avatarGifInputRef = useRef<HTMLInputElement>(null)
  const bannerInputRef = useRef<HTMLInputElement>(null)
  const bannerGifInputRef = useRef<HTMLInputElement>(null)

  // Upload consent modal
  const [showConsent, setShowConsent] = useState(false)
  const pendingUploadRef = useRef<'avatar' | 'banner' | 'avatarGif' | 'bannerGif' | null>(null)

  // Avatar popup
  const [showAvatarPopup, setShowAvatarPopup] = useState(false)
  const avatarPopupRef = useRef<HTMLDivElement>(null)

  // Avatar crop modal
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState<Crop>()
  const cropImgRef = useRef<HTMLImageElement>(null)
  const [croppingFile, setCroppingFile] = useState<File | null>(null)

  // Banner crop modal
  const [bannerCropSrc, setBannerCropSrc] = useState<string | null>(null)
  const [bannerCrop, setBannerCrop] = useState<Crop>()
  const bannerCropImgRef = useRef<HTMLImageElement>(null)
  const [bannerCroppingFile, setBannerCroppingFile] = useState<File | null>(null)
  const [bannerCropBlurBg, setBannerCropBlurBg] = useState(false)

  // Wishlist
  const [wishlist, setWishlist] = useState<ShopItem[]>([])
  const [showShopPicker, setShowShopPicker] = useState(false)
  const [shopItems, setShopItems] = useState<ShopItem[]>([])

  // Friends
  const [friends, setFriends] = useState<Friend[]>([])
  const [pendingIncoming, setPendingIncoming] = useState<PendingFriend[]>([])

  const fetchWishlist = useCallback(async () => {
    const res = await fetch('/api/wishlist')
    if (res.ok) setWishlist(await res.json())
  }, [])

  const fetchFriends = useCallback(async () => {
    const res = await fetch('/api/friends')
    if (res.ok) {
      const d = await res.json()
      setFriends(d.friends)
      setPendingIncoming(d.pendingIncoming)
    }
  }, [])

  useEffect(() => {
    fetch('/api/profile').then((r) => r.json()).then(setProfile)
    fetchWishlist()
    fetchFriends()
  }, [fetchWishlist, fetchFriends])

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setSaving(true)
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bio: data.get('bio'),
          instagram: data.get('instagram'),
          discord: data.get('discord'),
          displayName: data.get('displayName'),
        }),
      })
      if (res.ok) {
        toast.success('Profil zaktualizowany')
        const newProfile = await fetch('/api/profile').then((r) => r.json())
        setProfile(newProfile)
        if (newProfile.displayName) updateSession({ displayName: newProfile.displayName })
        setEditOpen(false)
      } else {
        const j = await res.json()
        toast.error(j.error)
      }
    } finally {
      setSaving(false)
    }
  }

  function triggerUpload(type: 'avatar' | 'banner' | 'avatarGif' | 'bannerGif') {
    setShowAvatarPopup(false)
    if (typeof window !== 'undefined' && localStorage.getItem('uploadConsent') === '1') {
      if (type === 'avatar') avatarInputRef.current?.click()
      else if (type === 'banner') bannerInputRef.current?.click()
      else if (type === 'avatarGif') avatarGifInputRef.current?.click()
      else if (type === 'bannerGif') bannerGifInputRef.current?.click()
    } else {
      pendingUploadRef.current = type
      setShowConsent(true)
    }
  }

  function handleConsentAccepted() {
    setShowConsent(false)
    const type = pendingUploadRef.current
    pendingUploadRef.current = null
    if (type === 'avatar') avatarInputRef.current?.click()
    else if (type === 'banner') bannerInputRef.current?.click()
    else if (type === 'avatarGif') avatarGifInputRef.current?.click()
    else if (type === 'bannerGif') bannerGifInputRef.current?.click()
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    // All avatar types (including GIFs) go through the crop modal
    setCroppingFile(file)
    setCropSrc(URL.createObjectURL(file))
  }

  async function handleAvatarGifChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    // GIFs also go through the crop modal — server handles animated crop
    setCroppingFile(file)
    setCropSrc(URL.createObjectURL(file))
  }

  async function uploadAvatarRaw(fd: FormData) {
    const res = await fetch('/api/profile/avatar', { method: 'POST', body: fd })
    const j = await res.json()
    if (res.ok) {
      toast.success('Avatar zaktualizowany')
      setProfile((p) => p ? { ...p, avatarUrl: j.avatarUrl } : p)
      router.refresh()
    } else {
      toast.error(j.error)
    }
  }

  function onCropImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: width, naturalHeight: height } = e.currentTarget
    const c = centerCrop(makeAspectCrop({ unit: '%', width: 80 }, 1, width, height), width, height)
    setCrop(c)
  }

  async function handleCropConfirm() {
    if (!crop || !cropImgRef.current || !croppingFile) return
    const img = cropImgRef.current
    const cropX = Math.round((crop.x / 100) * img.naturalWidth)
    const cropY = Math.round((crop.y / 100) * img.naturalHeight)
    const cropW = Math.round((crop.width / 100) * img.naturalWidth)
    const cropH = Math.round((crop.height / 100) * img.naturalHeight)

    if (croppingFile.type === 'image/gif') {
      // Server-side crop preserves animation — send original GIF + crop coords
      const fd = new FormData()
      fd.append('avatar', croppingFile)
      fd.append('cropX', String(cropX))
      fd.append('cropY', String(cropY))
      fd.append('cropW', String(cropW))
      fd.append('cropH', String(cropH))
      setCropSrc(null)
      setCroppingFile(null)
      await uploadAvatarRaw(fd)
    } else {
      // Canvas-bake for static images
      const canvas = document.createElement('canvas')
      const size = 256
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, size, size)
      canvas.toBlob(async (blob) => {
        if (!blob) return
        const fd = new FormData()
        fd.append('avatar', new File([blob], 'avatar.png', { type: 'image/png' }))
        setCropSrc(null)
        setCroppingFile(null)
        await uploadAvatarRaw(fd)
      }, 'image/png')
    }
  }

  async function handleBannerChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    // All banners go through the crop modal
    setBannerCroppingFile(file)
    setBannerCropSrc(URL.createObjectURL(file))
    setBannerCropBlurBg(profile?.bannerBlurBg ?? false)
  }

  function onBannerCropImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: width, naturalHeight: height } = e.currentTarget
    const c = centerCrop(makeAspectCrop({ unit: '%', width: 100 }, 4, width, height), width, height)
    setBannerCrop(c)
  }

  async function handleBannerCropConfirm() {
    if (!bannerCrop || !bannerCropImgRef.current || !bannerCroppingFile) return
    const img = bannerCropImgRef.current
    const cropX = Math.round((bannerCrop.x / 100) * img.naturalWidth)
    const cropY = Math.round((bannerCrop.y / 100) * img.naturalHeight)
    const cropW = Math.round((bannerCrop.width / 100) * img.naturalWidth)
    const cropH = Math.round((bannerCrop.height / 100) * img.naturalHeight)

    const uploadBanner = async (fd: FormData) => {
      fd.append('blurBg', String(bannerCropBlurBg))
      const res = await fetch('/api/profile/banner', { method: 'POST', body: fd })
      const j = await res.json()
      if (res.ok) {
        toast.success('Baner zaktualizowany')
        setProfile((p) => p ? { ...p, bannerUrl: j.bannerUrl, bannerBlurBg: j.bannerBlurBg } : p)
      } else {
        toast.error(j.error)
      }
    }

    if (bannerCroppingFile.type === 'image/gif') {
      // Server-side crop preserves animation
      const fd = new FormData()
      fd.append('banner', bannerCroppingFile)
      fd.append('cropX', String(cropX))
      fd.append('cropY', String(cropY))
      fd.append('cropW', String(cropW))
      fd.append('cropH', String(cropH))
      setBannerCropSrc(null)
      setBannerCroppingFile(null)
      await uploadBanner(fd)
    } else {
      // Canvas-bake for static images (1400×350 = 4:1)
      const canvas = document.createElement('canvas')
      canvas.width = 1400
      canvas.height = 350
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, 1400, 350)
      canvas.toBlob(async (blob) => {
        if (!blob) return
        const fd = new FormData()
        fd.append('banner', new File([blob], 'banner.png', { type: 'image/png' }))
        setBannerCropSrc(null)
        setBannerCroppingFile(null)
        await uploadBanner(fd)
      }, 'image/png')
    }
  }

  async function handleEquipItem(itemId: number) {
    const res = await fetch('/api/shop/equip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    })
    const j = await res.json()
    if (res.ok) {
      toast.success('Założono!')
      fetch('/api/profile').then((r) => r.json()).then(setProfile)
    } else {
      toast.error(j.error)
    }
  }

  async function handleUnequipItem(category: string) {
    const res = await fetch('/api/shop/unequip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category }),
    })
    const j = await res.json()
    if (res.ok) {
      toast.success('Zdjęto!')
      fetch('/api/profile').then((r) => r.json()).then(setProfile)
    } else {
      toast.error(j.error)
    }
  }

  async function removeWishlistItem(itemId: number) {
    await fetch(`/api/wishlist/${itemId}`, { method: 'DELETE' })
    setWishlist((prev) => prev.filter((i) => i.id !== itemId))
  }

  async function addToWishlist(itemId: number) {
    const res = await fetch(`/api/wishlist/${itemId}`, { method: 'POST' })
    if (res.ok) {
      toast.success('Dodano do listy życzeń')
      fetchWishlist()
      setShowShopPicker(false)
    } else {
      const j = await res.json()
      toast.error(j.error)
    }
  }

  async function openShopPicker() {
    const res = await fetch('/api/shop')
    if (res.ok) {
      const data = await res.json()
      const allItems: ShopItem[] = data.items ?? data
      const wishlistIds = new Set(wishlist.map((w) => w.id))
      setShopItems(allItems.filter((i) => !wishlistIds.has(i.id)))
    }
    setShowShopPicker(true)
  }

  async function respondFriendRequest(userId: number, action: 'accept' | 'reject') {
    const res = await fetch(`/api/friends/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (res.ok) {
      toast.success(action === 'accept' ? 'Zaakceptowano zaproszenie!' : 'Odrzucono zaproszenie')
      fetchFriends()
    }
  }

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    if (data.get('newPw') !== data.get('confirmPw')) {
      toast.error('Hasła nie są identyczne')
      return
    }
    setChangingPw(true)
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: data.get('currentPw'),
          newPassword: data.get('newPw'),
        }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Hasło zmienione')
        setPwOpen(false)
        ;(e.target as HTMLFormElement).reset()
      } else {
        toast.error(j.error)
      }
    } finally {
      setChangingPw(false)
    }
  }

  async function handleChangeEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!newEmail.trim()) return
    setChangingEmail(true)
    try {
      const res = await fetch('/api/profile/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Kod weryfikacyjny wysłany na nowy adres e-mail')
        setEmailCodeSent(true)
        setEmailCode('')
      } else {
        toast.error(j.error)
      }
    } finally {
      setChangingEmail(false)
    }
  }

  async function handleVerifyEmailCode(e: React.FormEvent) {
    e.preventDefault()
    if (!emailCode.trim()) return
    setVerifyingEmailCode(true)
    try {
      const res = await fetch('/api/profile/email/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: emailCode.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Adres e-mail został zmieniony!')
        setEmailOpen(false)
        setEmailCodeSent(false)
        setNewEmail('')
        setEmailCode('')
        setProfile((p) => p ? { ...p, email: newEmail.trim() } : p)
      } else {
        toast.error(j.error)
      }
    } finally {
      setVerifyingEmailCode(false)
    }
  }

  if (!profile) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
      </div>
    )
  }

  const xp = profile.xpProgress
  const theme = getProfileTheme(profile.equippedTheme?.name)
  const fontFamily = getFontFamily(profile.equippedFont?.name) ?? 'var(--font-sans)'

  return (
    <div className="min-h-screen" style={{ fontFamily } as React.CSSProperties}>
      {/* Background layer — fixed so it covers the full viewport while scrolling */}
      {theme.animatedBgClass
        ? <div className={`fixed inset-0 ${theme.animatedBgClass}`} aria-hidden="true" />
        : <div className="fixed inset-0" style={theme.backgroundStyle} aria-hidden="true" />
      }
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6 relative z-[1]">

      {/* ── BANNER + AVATAR ── */}
      <div className="relative mb-14">
        {/* Banner */}
        <div className="relative h-40 rounded-2xl overflow-hidden group/banner">
          {profile.bannerUrl ? (
            <>
              {profile.bannerBlurBg && (
                <img src={profile.bannerUrl} alt="" aria-hidden
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl brightness-50 saturate-150" />
              )}
              <Image src={profile.bannerUrl} alt="" fill
                className={profile.bannerBlurBg ? 'object-contain' : 'object-cover'} unoptimized />
            </>
          ) : (
            <div className="absolute inset-0" style={{ background: theme.bannerGradient }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-transparent" />

          {profile.bannerUnlocked ? (
            <>
              <button
                onClick={() => triggerUpload('banner')}
                className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/50 hover:bg-black/70 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg opacity-0 group-hover/banner:opacity-100 transition-all backdrop-blur-sm"
              >
                <Camera className="h-3.5 w-3.5" />
                Zmień baner
              </button>
              <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleBannerChange} />
              <input ref={bannerGifInputRef} type="file" accept="image/gif" className="hidden" onChange={handleBannerChange} />
            </>
          ) : (
            <Link
              href="/shop?category=unlock"
              className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/50 hover:bg-black/70 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg opacity-0 group-hover/banner:opacity-100 transition-all backdrop-blur-sm"
            >
              <Lock className="h-3.5 w-3.5" />
              Odblokuj baner w sklepie
            </Link>
          )}

          {/* Display name + tag in banner */}
          <div className="absolute bottom-4 left-[132px] right-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white drop-shadow truncate">{profile.displayName || profile.username}</h1>
              {(profile.isAdmin || profile.isModerator) && (
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${profile.isAdmin ? 'bg-rose-600 text-white' : 'bg-indigo-600 text-white'}`}>
                  {profile.isAdmin ? 'ADMIN' : 'MOD'}
                </span>

              )}
              {profile.equippedTitle && (
                <TitleBadge name={profile.equippedTitle.name} icon={profile.equippedTitle.icon} effect={profile.equippedTitle.titleEffect} size="md" />
              )}
            </div>
            <p className="text-slate-400 text-sm truncate">@{profile.username} · {profile.email}</p>
          </div>
        </div>

        {/* Avatar overlapping banner */}
        <div className="absolute -bottom-10 left-6" ref={avatarPopupRef}>
          <div className="relative group cursor-pointer" onClick={() => setShowAvatarPopup((v) => !v)}>
            <div className="rounded-full border-2" style={{ borderColor: theme.avatarRingColor, boxShadow: `0 0 0 4px ${theme.avatarOutlineRing}` }}>
              <UserAvatar
                avatarUrl={profile.avatarUrl}
                username={profile.username}
                size={96}
                frameEffect={profile.equippedFrame?.frameEffect}
              />
            </div>
            <div className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <Camera className="h-5 w-5 text-white" />
            </div>
          </div>

          {/* Avatar popup */}
          {showAvatarPopup && (
            <div className="absolute top-full mt-2 left-0 z-30 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl shadow-xl py-1 min-w-[200px]">
              <button
                onClick={() => triggerUpload('avatar')}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <Camera className="h-4 w-4 text-slate-400" />
                Zmień zdjęcie profilowe
              </button>
              {profile.inventory.some((i) => i.item.category === 'unlock' && i.item.name.toLowerCase().includes('animowan')) ? (
                <button
                  onClick={() => triggerUpload('avatarGif')}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  <Zap className="h-4 w-4 text-indigo-400" />
                  Ustaw animowany avatar (GIF)
                </button>
              ) : (
                <Link
                  href="/shop"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-400 hover:bg-slate-700 transition-colors"
                  onClick={() => setShowAvatarPopup(false)}
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Animowany avatar <span className="text-indigo-400">→ Kup w sklepie</span></span>
                </Link>
              )}
            </div>
          )}

          <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          <input ref={avatarGifInputRef} type="file" accept="image/gif" className="hidden" onChange={handleAvatarGifChange} />

          {/* Level badge — sits on top of the frame (z-20) */}
          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap shadow-lg pointer-events-none" style={{ zIndex: 20, backgroundColor: theme.badgeBg, color: theme.badgeText }}>
            Lv. {profile.level}
          </div>
        </div>
      </div>

      {/* Avatar crop modal */}
      {cropSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 space-y-4 max-w-sm w-full shadow-2xl">
            <h2 className="font-bold text-slate-100">Przytnij zdjęcie profilowe</h2>
            {croppingFile?.type === 'image/gif' && (
              <p className="text-xs text-indigo-400">GIF zostanie przycięty z zachowaniem animacji.</p>
            )}
            <ReactCrop crop={crop} onChange={(_, pct) => setCrop(pct)} aspect={1} circularCrop>
              <img ref={cropImgRef} src={cropSrc} alt="crop" className="max-h-72 rounded-lg" onLoad={onCropImageLoad} />
            </ReactCrop>
            <div className="flex gap-2">
              <button
                onClick={handleCropConfirm}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 rounded-xl text-sm transition-all"
              >
                Ustaw zdjęcie
              </button>
              <button
                onClick={() => { setCropSrc(null); setCroppingFile(null) }}
                className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:bg-slate-800 transition-all"
              >
                Anuluj
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Banner crop modal */}
      {bannerCropSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 space-y-4 max-w-2xl w-full shadow-2xl">
            <h2 className="font-bold text-slate-100">Przytnij baner</h2>
            {bannerCroppingFile?.type === 'image/gif' && (
              <p className="text-xs text-indigo-400">GIF zostanie przycięty z zachowaniem animacji.</p>
            )}
            <ReactCrop crop={bannerCrop} onChange={(_, pct) => setBannerCrop(pct)} aspect={4}>
              <img ref={bannerCropImgRef} src={bannerCropSrc} alt="crop" className="max-h-72 w-full rounded-lg object-contain" onLoad={onBannerCropImageLoad} />
            </ReactCrop>
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={bannerCropBlurBg}
                onChange={(e) => setBannerCropBlurBg(e.target.checked)}
                className="w-4 h-4 rounded accent-indigo-500"
              />
              <span className="text-sm text-slate-200">Rozmyte tło</span>
              <span className="text-xs text-slate-500">— pokaż całe zdjęcie z rozmytym wypełnieniem po bokach</span>
            </label>
            <div className="flex gap-2">
              <button
                onClick={handleBannerCropConfirm}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 rounded-xl text-sm transition-all"
              >
                Ustaw baner
              </button>
              <button
                onClick={() => { setBannerCropSrc(null); setBannerCroppingFile(null) }}
                className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:bg-slate-800 transition-all"
              >
                Anuluj
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload consent modal */}
      {showConsent && (
        <UploadConsentModal onAccepted={handleConsentAccepted} onCancel={() => setShowConsent(false)} />
      )}

      {/* ── XP BAR ── */}
      <div className="rounded-xl p-4 border" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-400 font-medium">Poziom {profile.level}</span>
          <span className="text-slate-400 tabular-nums">{xp.current} / {xp.needed} XP</span>
        </div>
        <div style={{ '--color-primary': theme.xpColor } as React.CSSProperties}>
          <Progress value={xp.pct} className="h-2" />
        </div>
        <p className="text-xs text-slate-500 mt-1.5">
          Do poziomu {profile.level + 1}: {xp.needed - xp.current} XP
        </p>
      </div>

      {/* ── ACTIVE BOOSTS ── */}
      {(
        (profile.xpBoostActiveUntil && new Date(profile.xpBoostActiveUntil) > new Date()) ||
        (profile.coinsBoostActiveUntil && new Date(profile.coinsBoostActiveUntil) > new Date())
      ) && (
        <div className="rounded-xl p-4 border border-indigo-500/30 bg-indigo-500/5">
          <p className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-2">Aktywne Boostery</p>
          <div className="flex flex-wrap gap-2">
            {profile.xpBoostActiveUntil && new Date(profile.xpBoostActiveUntil) > new Date() && (
              <div className="flex items-center gap-1.5 text-xs bg-slate-800 border border-indigo-500/30 rounded-lg px-2.5 py-1.5">
                <span>🚀</span>
                <span className="text-indigo-300 font-semibold">XP ×{profile.xpBoostMultiplier}</span>
                <span className="text-slate-500">do {new Date(profile.xpBoostActiveUntil).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            )}
            {profile.coinsBoostActiveUntil && new Date(profile.coinsBoostActiveUntil) > new Date() && (
              <div className="flex items-center gap-1.5 text-xs bg-slate-800 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                <span>💰</span>
                <span className="text-amber-300 font-semibold">Coins ×{profile.coinsBoostMultiplier}</span>
                <span className="text-slate-500">do {new Date(profile.coinsBoostActiveUntil).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── STATS GRID ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Gamepad2, label: 'Gier', value: profile.gamesPlayed, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
          { icon: Trophy, label: 'Wygrane', value: profile.wins, color: 'text-amber-400', bg: 'bg-amber-500/10' },
          { icon: TrendingUp, label: 'Łączny wynik', value: profile.totalScore.toLocaleString(), color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { icon: Star, label: 'Łączne XP', value: profile.experience.toLocaleString(), color: 'text-violet-400', bg: 'bg-violet-500/10' },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="rounded-xl p-4 border flex flex-col items-center text-center gap-2" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
            <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center`}>
              <Icon className={`h-5 w-5 ${color}`} />
            </div>
            <p className="font-bold text-xl leading-none tabular-nums">{value}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      {/* ── COINS + GEMS ── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl p-4 border flex items-center gap-3" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
          <Image src="/icons/Coins_money.png" alt="coins" width={36} height={36} className="w-9 h-9 object-contain" />
          <div>
            <p className="font-bold text-amber-400 text-xl tabular-nums">{profile.coins.toLocaleString()}</p>
            <p className="text-xs text-slate-500">Monety</p>
          </div>
        </div>
        <div className="rounded-xl p-4 border flex items-center gap-3" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
          <Image src="/icons/Diamond_Gems.png" alt="gems" width={36} height={36} className="w-9 h-9 object-contain" />
          <div>
            <p className="font-bold text-cyan-400 text-xl tabular-nums">{profile.gems}</p>
            <p className="text-xs text-slate-500">Gemy</p>
          </div>
        </div>
      </div>

      {/* ── TWOJE PRZEDMIOTY ── */}
      {profile.inventory.length > 0 && (
        <div className="rounded-xl p-5 border space-y-4" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-violet-400" />
            <h2 className="font-semibold text-slate-100">Twoje przedmioty</h2>
          </div>

          {/* Cosmetics: frames, themes, titles, fonts */}
          {(['avatar_frame', 'profile_theme', 'title', 'font'] as const).map((cat) => {
            const catLabel: Record<string, string> = { avatar_frame: 'Ramki avatara', profile_theme: 'Motywy profilu', title: 'Tytuły', font: 'Czcionki' }
            const catItems = profile.inventory.filter((i) => i.item.category === cat)
            if (catItems.length === 0) return null
            return (
              <div key={cat} className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{catLabel[cat]}</p>
                <div className="flex flex-wrap gap-2">
                  {catItems.map((inv) => (
                    <div key={inv.itemId} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ backgroundColor: theme.innerBg }}>
                      <div className="w-8 h-8 bg-slate-700 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                        {cat === 'font' ? (
                          <span className="text-sm font-bold text-slate-100" style={{ fontFamily: FONT_FAMILIES[inv.item.name] }}>Aa</span>
                        ) : inv.item.imageUrl ? (
                          <Image src={inv.item.imageUrl} alt={inv.item.name} width={32} height={32} className="object-contain" unoptimized />
                        ) : (
                          <span className="text-lg">{inv.item.icon}</span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-200">{inv.item.name}</span>
                      {inv.isEquipped ? (
                        <button
                          onClick={() => handleUnequipItem(cat)}
                          title="Kliknij aby zdjąć"
                          className="text-xs font-semibold px-2 py-1 rounded-lg transition-all bg-violet-600/30 hover:bg-slate-700 text-violet-400 hover:text-slate-400"
                        >
                          ★ Założone
                        </button>
                      ) : (
                        <button
                          onClick={() => handleEquipItem(inv.itemId)}
                          className="text-xs font-semibold px-2 py-1 rounded-lg transition-all hover:opacity-85"
                          style={{ backgroundColor: theme.accentBg, color: theme.accentText }}
                        >
                          Załóż
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}

          {/* Consumables */}
          {profile.inventory.filter((i) => i.item.itemType === 'consumable' || i.item.category === 'boost').length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Boostery</p>
              <div className="flex flex-wrap gap-2">
                {profile.inventory.filter((i) => i.item.itemType === 'consumable' || i.item.category === 'boost').map((inv) => (
                  <BoostCard key={inv.itemId} inv={inv} onActivated={() => fetch('/api/profile').then((r) => r.json()).then(setProfile)} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── WISHLIST ── */}
      <div className="rounded-xl p-5 border space-y-4" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-emerald-400" />
            <h2 className="font-semibold text-slate-100">Lista życzeń</h2>
            <span className="text-xs text-slate-500">({wishlist.length}/10)</span>
          </div>
          {wishlist.length < 10 && (
            <button
              onClick={openShopPicker}
              className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border-2 border-[var(--gg-edge)] px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Dodaj
            </button>
          )}
        </div>

        {wishlist.length === 0 ? (
          <p className="text-slate-500 text-sm">Brak przedmiotów. Dodaj coś ze sklepu!</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {wishlist.map((item) => (
              <div key={item.id} className="rounded-xl p-3 flex flex-col gap-2 relative group" style={{ backgroundColor: theme.innerBg }}>
                <button
                  onClick={() => removeWishlistItem(item.id)}
                  className="absolute top-2 right-2 text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <div className="w-10 h-10 bg-slate-700 rounded-lg flex items-center justify-center text-2xl">
                  {item.icon}
                </div>
                <p className="text-xs font-semibold text-slate-200 leading-tight line-clamp-2 pr-4">{item.name}</p>
                <div className={`flex items-center gap-0.5 text-xs font-bold ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                  <span>{item.price}</span>
                  <Image
                    src={item.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'}
                    alt=""
                    width={12}
                    height={12}
                    className="w-3 h-3 object-contain ml-0.5"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shop picker modal */}
      {showShopPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 space-y-4 shadow-2xl max-h-[80vh] flex flex-col">
            <button onClick={() => setShowShopPicker(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 transition-colors">
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-slate-50">Dodaj do listy życzeń</h2>
            </div>
            {shopItems.length === 0 ? (
              <p className="text-slate-500 text-sm">Brak przedmiotów do dodania.</p>
            ) : (
              <div className="overflow-y-auto flex-1 grid grid-cols-2 gap-3 pr-1">
                {shopItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => addToWishlist(item.id)}
                    className="bg-slate-800 hover:bg-slate-700 rounded-xl p-3 flex flex-col gap-2 text-left transition-colors"
                  >
                    <div className="w-10 h-10 bg-slate-700 rounded-lg flex items-center justify-center text-2xl">
                      {item.icon}
                    </div>
                    <p className="text-xs font-semibold text-slate-200 leading-tight line-clamp-2">{item.name}</p>
                    <div className={`flex items-center gap-0.5 text-xs font-bold ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                      <span>{item.price}</span>
                      <Image
                        src={item.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'}
                        alt=""
                        width={12}
                        height={12}
                        className="w-3 h-3 object-contain ml-0.5"
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── FRIENDS ── */}
      <div className="rounded-xl p-5 border space-y-4" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-indigo-400" />
          <h2 className="font-semibold text-slate-100">Znajomi</h2>
          {friends.length > 0 && <span className="text-xs text-slate-500">({friends.length})</span>}
        </div>

        {/* Pending incoming */}
        {pendingIncoming.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Zaproszenia</p>
            {pendingIncoming.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ backgroundColor: theme.innerBg }}>
                <div className="w-8 h-8 rounded-full bg-slate-700 overflow-hidden shrink-0">
                  {p.avatarUrl ? (
                    <Image src={p.avatarUrl} alt={p.displayName || p.username} width={32} height={32} className="object-cover" unoptimized />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm font-black">
                      {(p.displayName || p.username)[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <span className="flex-1 text-sm font-medium text-slate-200">{p.displayName || p.username}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => respondFriendRequest(p.id, 'accept')}
                    className="flex items-center gap-1 text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-2.5 py-1.5 rounded-lg transition-colors"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Akceptuj
                  </button>
                  <button
                    onClick={() => respondFriendRequest(p.id, 'reject')}
                    className="flex items-center gap-1 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 px-2 py-1.5 rounded-lg transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Accepted friends */}
        {friends.length === 0 && pendingIncoming.length === 0 ? (
          <p className="text-slate-500 text-sm">Brak znajomych. Znajdź kogoś na tablicy wyników!</p>
        ) : friends.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {friends.map((f) => (
              <Link
                key={f.id}
                href={`/profile/${f.username}`}
                className="flex items-center gap-2 rounded-xl px-3 py-2 transition-colors hover:opacity-80"
                style={{ backgroundColor: theme.innerBg }}
              >
                <div className="relative w-7 h-7 shrink-0">
                  <div className="w-7 h-7 rounded-full bg-slate-700 overflow-hidden">
                    {f.avatarUrl ? (
                      <Image src={f.avatarUrl} alt={f.displayName || f.username} width={28} height={28} className="object-cover" unoptimized />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs font-black">
                        {(f.displayName || f.username)[0].toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span
                    className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-slate-900 ${f.isOnline ? 'bg-emerald-500' : 'bg-slate-500'}`}
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-200 leading-none">{f.displayName || f.username}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Lv. {f.level}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      {/* ── BIO + SOCIAL ── */}
      <div className="rounded-xl p-5 border space-y-4" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-100">Informacje</h2>
          <button
            onClick={() => setEditOpen(!editOpen)}
            className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
          >
            {editOpen ? (
              <><ChevronUp className="h-3 w-3" /> Zwiń</>
            ) : (
              <><Pencil className="h-3 w-3" /> Edytuj</>
            )}
          </button>
        </div>

        {!editOpen && (
          <div className="space-y-3">
            {profile.bio ? (
              <p className="text-slate-300 text-sm leading-relaxed">{profile.bio}</p>
            ) : (
              <p className="text-slate-500 text-sm italic">Brak opisu. Kliknij Edytuj aby dodać bio.</p>
            )}
            <div className="flex gap-4 flex-wrap">
              {profile.instagram && (
                <a
                  href={`https://instagram.com/${profile.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-medium text-pink-400 hover:text-pink-300 transition-colors"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  @{profile.instagram.replace('@', '')}
                </a>
              )}
              {profile.discord && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-indigo-400">
                  <MessageSquare className="h-3.5 w-3.5" />
                  {profile.discord}
                </span>
              )}
            </div>
          </div>
        )}

        {editOpen && (
          <form onSubmit={handleSaveProfile} className="space-y-4 pt-2 border-t border-slate-800">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nazwa wyświetlana</label>
              <input
                name="displayName"
                defaultValue={profile.displayName || profile.username}
                maxLength={32}
                placeholder="Twoja nazwa widoczna publicznie"
                className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Bio</label>
              <textarea
                name="bio"
                defaultValue={profile.bio}
                maxLength={300}
                rows={3}
                placeholder="Napisz coś o sobie…"
                className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 resize-none transition-all"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Instagram</label>
                <input
                  name="instagram"
                  defaultValue={profile.instagram}
                  placeholder="@username"
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Discord</label>
                <input
                  name="discord"
                  defaultValue={profile.discord}
                  placeholder="username"
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 font-semibold px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-60 hover:opacity-85"
                style={{ backgroundColor: theme.accentBg, color: theme.accentText }}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Zapisz
              </button>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all"
              >
                Anuluj
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ── CHANGE PASSWORD (collapsible) ── */}
      <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <button
          onClick={() => setPwOpen(!pwOpen)}
          className="w-full flex items-center justify-between px-5 py-4 text-sm font-medium text-slate-300 hover:bg-slate-800/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-500" />
            Zmień hasło
          </div>
          {pwOpen
            ? <ChevronUp className="h-4 w-4 text-slate-500" />
            : <ChevronDown className="h-4 w-4 text-slate-500" />}
        </button>
        {pwOpen && (
          <form onSubmit={handleChangePassword} className="px-5 pb-5 space-y-3 border-t border-slate-800">
            <div className="pt-4 space-y-3">
              {[
                { name: 'currentPw', label: 'Obecne hasło', minLength: undefined },
                { name: 'newPw', label: 'Nowe hasło', minLength: 6 },
                { name: 'confirmPw', label: 'Potwierdź nowe hasło', minLength: undefined },
              ].map(({ name, label, minLength }) => (
                <div key={name} className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</label>
                  <input
                    name={name}
                    type="password"
                    required
                    minLength={minLength}
                    className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              disabled={changingPw}
              className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-60"
            >
              {changingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              Zmień hasło
            </button>
          </form>
        )}
      </div>

      {/* ── CHANGE EMAIL (collapsible) ── */}
      <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <button
          onClick={() => { setEmailOpen(!emailOpen); setEmailCodeSent(false); setEmailCode('') }}
          className="w-full flex items-center justify-between px-5 py-4 text-sm font-medium text-slate-300 hover:bg-slate-800/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-500" />
            Zmień adres e-mail
            <span className="text-xs text-slate-600 font-normal">{profile?.email}</span>
          </div>
          {emailOpen
            ? <ChevronUp className="h-4 w-4 text-slate-500" />
            : <ChevronDown className="h-4 w-4 text-slate-500" />}
        </button>
        {emailOpen && !emailCodeSent && (
          <form onSubmit={handleChangeEmail} className="px-5 pb-5 space-y-3 border-t border-slate-800">
            <div className="pt-4 space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nowy adres e-mail</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nowy@email.com"
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition-all"
                />
              </div>
              <p className="text-xs text-slate-500">Na nowy adres zostanie wysłany 6-cyfrowy kod weryfikacyjny.</p>
            </div>
            <button
              type="submit"
              disabled={changingEmail}
              className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-60"
            >
              {changingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
              Wyślij kod weryfikacyjny
            </button>
          </form>
        )}
        {emailOpen && emailCodeSent && (
          <form onSubmit={handleVerifyEmailCode} className="px-5 pb-5 space-y-3 border-t border-slate-800">
            <div className="pt-4 space-y-3">
              <p className="text-xs text-slate-400">
                Wysłaliśmy kod na <span className="text-slate-300 font-medium">{newEmail}</span>. Wpisz go poniżej, aby potwierdzić zmianę.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Kod weryfikacyjny</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 tracking-widest font-mono focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 transition-all"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setEmailCodeSent(false); setEmailCode('') }}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold px-4 py-2 rounded-lg text-sm transition-all"
              >
                Wróć
              </button>
              <button
                type="submit"
                disabled={verifyingEmailCode || emailCode.length < 6}
                className="flex-1 flex items-center justify-center gap-2 bg-cyan-700 hover:bg-cyan-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-60"
              >
                {verifyingEmailCode && <Loader2 className="h-4 w-4 animate-spin" />}
                Potwierdź zmianę
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Logout */}
      <div className="flex justify-center pt-2 pb-4">
        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-rose-400 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Wyloguj się
        </button>
      </div>

    </div>
    </div>
  )
}
