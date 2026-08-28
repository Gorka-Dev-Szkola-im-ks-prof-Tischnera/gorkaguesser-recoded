'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { signOut, useSession } from 'next-auth/react'
import { getProfileTheme } from '@/lib/profileThemes'
import { getFontFamily } from '@/lib/shopFonts'
import UploadConsentModal from '@/components/UploadConsentModal'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import { ThemePreviewMini } from '@/components/ThemePreviewCard'
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { ggArt, ggIcon, ggSvg } from '@/lib/ggAssets'
import {
  GGButton,
  GGChip,
  GGCurrencyIcon,
  GGGrain,
  GGIcon,
  GGMeta,
  GGModal,
  GGNum,
  GGPanel,
  GGSticker,
  GGSurface,
  ggTabClass,
} from '@/components/gg'
import BoostBadge from '@/components/BoostBadge'
import BotEloCard from '@/features/versus/BotEloCard'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'

interface EquippedItem { id: number; name: string; icon: string; imageUrl: string | null; category: string; particleColor?: string | null; particleImageUrl?: string | null; titleEffect?: string | null; frameEffect?: string | null }
interface InventoryItem { itemId: number; quantity: number; isEquipped: boolean; item: { id: number; name: string; icon: string; imageUrl: string | null; category: string; itemType: string; frameEffect?: string | null; titleEffect?: string | null } }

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
  /** Bot-ladder rating. Separate from versusWins on purpose. */
  botElo: number
  botPeakElo: number
  botMatchesPlayed: number
  botMatchesWon: number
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

/* The design's die-cut inventory card. */
const ITEM_CARD =
  'flex flex-col items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-3.5 text-center shadow-[3px_4px_0_var(--gg-shadow)]'
const BTN_EQUIP =
  'cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-3 py-1.5 font-display text-[11px] uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5'
const BTN_EQUIPPED =
  'cursor-pointer -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118] transition-transform duration-150 hover:-translate-y-0.5'
const BTN_ACTIVATE =
  'cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-1.5 font-display text-[11px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'
const DISCLOSURE =
  'flex w-full cursor-pointer items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-3.5 text-left transition-colors duration-150 hover:border-[var(--gg-pink)]'

const EQUIP_TABS = [
  { key: 'avatar_frame', label: 'Ramki' },
  { key: 'profile_theme', label: 'Motywy' },
  { key: 'title', label: 'Tytuły' },
  { key: 'font', label: 'Czcionki' },
  { key: 'consumable', label: 'Zużywalne' },
] as const
type EquipTab = (typeof EQUIP_TABS)[number]['key']

function isConsumable(inv: InventoryItem) {
  return inv.item.itemType === 'consumable' || inv.item.category === 'boost'
}

/* The art well from the shop card, reused so an owned cosmetic looks in the
   backpack exactly like it looked on the shelf — a real preview, never the
   raw emoji, which is now only the last-resort fallback. */
const ART_WELL =
  'gg-graph flex flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[3px_4px_0_var(--gg-shadow)]'

function ItemArt({ inv, size = 84 }: { inv: InventoryItem; size?: number }) {
  const it = inv.item
  const box: React.CSSProperties = { width: size, height: size }

  if (it.category === 'avatar_frame' && !it.imageUrl) {
    return (
      <span className={ART_WELL} style={box}>
        <UserAvatar username="A" size={Math.round(size * 0.6)} frameEffect={it.frameEffect} />
      </span>
    )
  }

  if (it.category === 'title') {
    return (
      <span className={`${ART_WELL} w-full overflow-hidden px-2`} style={{ height: size }}>
        <TitleBadge name={it.name} icon={it.icon} effect={it.titleEffect} size="md" />
      </span>
    )
  }

  if (it.category === 'font' && !it.imageUrl) {
    return (
      <span className={ART_WELL} style={box}>
        <span
          style={{
            fontFamily: getFontFamily(it.name),
            fontSize: Math.round(size * 0.45),
            lineHeight: 1,
            fontWeight: 700,
            color: 'var(--gg-ink)',
          }}
        >
          Aa
        </span>
      </span>
    )
  }

  if (it.category === 'profile_theme' && !it.imageUrl) {
    return (
      <span className="flex flex-none shadow-[3px_4px_0_var(--gg-shadow)]" style={box}>
        <ThemePreviewMini name={it.name} />
      </span>
    )
  }

  if (it.imageUrl) {
    return (
      <span className={ART_WELL} style={box}>
        <Image
          src={it.imageUrl}
          alt=""
          width={size - 16}
          height={size - 16}
          className="object-contain drop-shadow-[2px_3px_0_var(--gg-shadow)]"
          unoptimized
        />
      </span>
    )
  }

  return (
    <span className={ART_WELL} style={box}>
      <span aria-hidden className="leading-none" style={{ fontSize: Math.round(size * 0.5) }}>
        {it.icon}
      </span>
    </span>
  )
}

function BoostCard({ inv, onActivated }: { inv: InventoryItem; onActivated: () => void }) {
  const [activating, setActivating] = useState(false)
  const app = useAppStateOptional()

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
        toast.success(
          data.extended ? `Boost przedłużony do ${label}!` : `Boost aktywowany do ${label}!`,
        )
        onActivated()
        // Refresh the navbar badge and the edge glow, which read app state, not
        // this page's `profile` fetch.
        void app?.sync()
      } else {
        // The route now refuses to let a weaker potion overwrite a stronger
        // running one, and explains why in `message`.
        toast.error(data.message ?? data.error ?? 'Nie udało się aktywować.')
      }
    } catch {
      toast.error('Błąd połączenia.')
    } finally {
      setActivating(false)
    }
  }

  return (
    <div className={`${ITEM_CARD} rotate-[0.8deg]`}>
      <ItemArt inv={inv} />
      <span className="font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{inv.item.name}</span>
      <GGMeta>×{inv.quantity}</GGMeta>
      <button type="button" onClick={handleActivate} disabled={activating} className={BTN_ACTIVATE}>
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

  // Inventory tab
  const [equipTab, setEquipTab] = useState<EquipTab>('avatar_frame')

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
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
      </div>
    )
  }

  const xp = profile.xpProgress
  const theme = getProfileTheme(profile.equippedTheme?.name)
  const themed = !!profile.equippedTheme
  const fontFamily = getFontFamily(profile.equippedFont?.name) ?? 'var(--font-sans)'
  const cardStyle = themed ? { backgroundColor: theme.cardBg } : undefined
  const innerStyle = themed ? { backgroundColor: theme.innerBg } : undefined
  const nf = (n: number) => n.toLocaleString('pl-PL')

  const consumables = profile.inventory.filter(isConsumable)
  const tabItems = equipTab === 'consumable'
    ? consumables
    : profile.inventory.filter((i) => i.item.category === equipTab)

  const xpBoostOn = !!profile.xpBoostActiveUntil && new Date(profile.xpBoostActiveUntil) > new Date()
  const coinsBoostOn = !!profile.coinsBoostActiveUntil && new Date(profile.coinsBoostActiveUntil) > new Date()

  const stats = [
    { icon: ggIcon('fun', 'dice'), value: nf(profile.gamesPlayed), label: 'GIER', tone: 'text-[var(--gg-ink)]', tilt: '-rotate-[0.7deg]' },
    { icon: ggIcon('fun', 'trophy'), value: nf(profile.wins), label: 'WYGRANE', tone: 'text-[var(--gg-yellow)]', tilt: 'rotate-[0.5deg]' },
    { icon: ggIcon('fun', 'chart'), value: nf(profile.totalScore), label: 'ŁĄCZNY WYNIK', tone: 'text-[var(--gg-lime)]', tilt: '-rotate-[0.4deg]' },
    { icon: ggIcon('ui', 'lightning-bolt'), value: nf(profile.experience), label: 'ŁĄCZNE XP', tone: 'text-[#B18FE0]', tilt: 'rotate-[0.6deg]' },
  ]

  return (
    <div className="min-h-screen" style={{ fontFamily } as React.CSSProperties}>
      {/* Background layer — fixed so it covers the full viewport while scrolling */}
      {themed && (
        theme.animatedBgClass
          ? <div className={`fixed inset-0 ${theme.animatedBgClass}`} aria-hidden="true" />
          : <div className="fixed inset-0" style={theme.backgroundStyle} aria-hidden="true" />
      )}

      <div className="relative z-[1] mx-auto max-w-[1100px] px-4 pb-24 pt-9">

        {/* ── BANNER + AVATAR ─────────────────────────────────────────── */}
        <div className="relative mb-16">
          <div className="relative h-[190px] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] sm:h-[230px]">
            {profile.bannerUrl ? (
              <>
                {profile.bannerBlurBg && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={profile.bannerUrl} alt="" aria-hidden
                    className="absolute inset-0 h-full w-full scale-110 object-cover brightness-50 blur-2xl saturate-150" />
                )}
                <Image src={profile.bannerUrl} alt="" fill
                  className={profile.bannerBlurBg ? 'object-contain' : 'object-cover'} unoptimized />
              </>
            ) : themed ? (
              <div className="absolute inset-0" style={{ background: theme.bannerGradient }} />
            ) : (
              <GGGrain className="absolute inset-0" />
            )}

            <span
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: 'linear-gradient(180deg, rgb(11 7 19 / 0.1) 0%, rgb(11 7 19 / 0.55) 100%)' }}
            />
            <GGSticker art="sparkleWhite" float={3.4} className="absolute right-[8%] top-[18%] w-8 opacity-80" />

            {profile.bannerUnlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => triggerUpload('banner')}
                  className="absolute bottom-3.5 right-3.5 z-[2] cursor-pointer -rotate-1 border-2 border-[#141118] bg-[var(--gg-yellow)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  Zmień baner
                </button>
                <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleBannerChange} />
                <input ref={bannerGifInputRef} type="file" accept="image/gif" className="hidden" onChange={handleBannerChange} />
              </>
            ) : (
              <Link
                href="/shop?category=unlock"
                className="absolute bottom-3.5 right-3.5 z-[2] inline-flex -rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[var(--gg-yellow)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] no-underline shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggSvg('lock')} alt="" aria-hidden draggable={false} className="w-3" />
                Odblokuj baner
              </Link>
            )}
          </div>

          {/* Avatar hanging off the banner */}
          <div className="absolute -bottom-11 left-6 sm:left-8" ref={avatarPopupRef}>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAvatarPopup((v) => !v)}
                aria-expanded={showAvatarPopup}
                aria-label="Zmień zdjęcie profilowe"
                className="group relative block cursor-pointer rounded-full border-2 bg-transparent p-0"
                style={{
                  borderColor: theme.avatarRingColor,
                  boxShadow: `0 0 0 4px ${theme.avatarOutlineRing}`,
                  filter: 'drop-shadow(4px 5px 0 var(--gg-shadow))',
                }}
              >
                <UserAvatar
                  avatarUrl={profile.avatarUrl}
                  username={profile.username}
                  size={96}
                  frameEffect={profile.equippedFrame?.frameEffect}
                />
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggIcon('fun', 'paintbrush')} alt="" aria-hidden draggable={false} className="w-7" />
                </span>
              </button>

              {profile.equippedFrame && (
                <GGSticker art="star" rotate={14} float={3.6} className="pointer-events-none absolute -right-6 -top-5 w-10" />
              )}

              <span className="pointer-events-none absolute -bottom-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-num text-xs shadow-[2px_2px_0_var(--gg-shadow)]"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                LVL {profile.level}
              </span>
            </div>

            {/* Avatar popup */}
            {showAvatarPopup && (
              <div className="absolute left-0 top-full z-30 mt-5 min-w-[230px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
                <button
                  type="button"
                  onClick={() => triggerUpload('avatar')}
                  className="flex w-full cursor-pointer items-center gap-2.5 border-0 border-b-2 border-dashed border-[var(--gg-rule)] bg-transparent px-4 py-3 text-left font-ui text-[13px] font-bold text-[var(--gg-ink)] transition-colors hover:text-[var(--gg-pink)]"
                >
                  <GGIcon group="object" name="scissors" size={18} />
                  Zmień zdjęcie profilowe
                </button>
                {profile.inventory.some((i) => i.item.category === 'unlock' && i.item.name.toLowerCase().includes('animowan')) ? (
                  <button
                    type="button"
                    onClick={() => triggerUpload('avatarGif')}
                    className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-4 py-3 text-left font-ui text-[13px] font-bold text-[var(--gg-ink)] transition-colors hover:text-[var(--gg-pink)]"
                  >
                    <GGIcon group="ui" name="lightning-bolt" size={18} />
                    Animowany avatar (GIF)
                  </button>
                ) : (
                  <Link
                    href="/shop"
                    className="flex items-center gap-2.5 px-4 py-3 font-ui text-[13px] font-bold text-[var(--gg-muted)] no-underline transition-colors hover:text-[var(--gg-pink)]"
                    onClick={() => setShowAvatarPopup(false)}
                  >
                    <GGIcon group="object" name="shopping-cart" size={18} />
                    <span>Animowany avatar <span className="text-[var(--gg-pink)]">→ kup w sklepie</span></span>
                  </Link>
                )}
              </div>
            )}

            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            <input ref={avatarGifInputRef} type="file" accept="image/gif" className="hidden" onChange={handleAvatarGifChange} />
          </div>
        </div>

        {/* ── IDENTITY ────────────────────────────────────────────────── */}
        <div className="mb-7 pl-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className="m-0 font-display text-[clamp(1.5rem,3.4vw,2.125rem)] uppercase leading-[1.05] tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              {profile.displayName || profile.username}
            </h1>
            {(profile.isAdmin || profile.isModerator) && (
              <span className={`inline-flex -rotate-1 items-center border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${profile.isAdmin ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-cyan)] text-[#141118]'}`}>
                {profile.isAdmin ? 'ADMIN' : 'MOD'}
              </span>
            )}
            {profile.equippedTitle && (
              <TitleBadge name={profile.equippedTitle.name} icon={profile.equippedTitle.icon} effect={profile.equippedTitle.titleEffect} size="md" />
            )}
          </div>
          <GGMeta className="mt-2">@{profile.username} · {profile.email}</GGMeta>
        </div>

        {/* ── TWO-COLUMN BODY ─────────────────────────────────────────── */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">

          {/* ── MAIN COLUMN ───────────────────────────────────────────── */}
          <div className="flex min-w-0 flex-col gap-5">

            {/* XP + boosts */}
            <GGSurface tilt="l" style={cardStyle} className="p-4">
              <div className="mb-2 flex justify-between font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                <span>XP do poziomu {profile.level + 1}</span>
                <span>{nf(xp.current)} / {nf(xp.needed)}</span>
              </div>
              <div
                className="relative h-[22px] overflow-hidden rounded-xl bg-[var(--gg-track)] shadow-[inset_3px_4px_6px_rgb(0_0_0_/_0.35)]"
                role="progressbar"
                aria-valuenow={Math.round(xp.pct)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Postęp do poziomu ${profile.level + 1}`}
              >
                <span
                  className={themed ? 'absolute inset-y-1 left-1 rounded-[10px]' : 'gg-xp-fill absolute inset-y-1 left-1 rounded-[10px]'}
                  style={{
                    width: `calc(${Math.max(xp.pct, 2)}% - 8px)`,
                    ...(themed ? { background: theme.xpColor } : null),
                  }}
                />
              </div>

              {/* BoostBadge instead of hand-rolled chips: these used to be computed
                  once at render from a bare `new Date()` with no ticker, so an
                  expired boost stayed on screen until something unrelated caused
                  a re-render. The badge owns its own countdown. */}
              <BotEloCard
                stats={{
                  botElo: profile.botElo ?? 1000,
                  botPeakElo: profile.botPeakElo ?? 1000,
                  botMatchesPlayed: profile.botMatchesPlayed ?? 0,
                  botMatchesWon: profile.botMatchesWon ?? 0,
                }}
                className="mt-5"
              />

              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <BoostBadge />
                <GGMeta className="inline self-center">
                  {xpBoostOn || coinsBoostOn ? 'AKTYWNE BOOSTY' : 'BRAK AKTYWNYCH BOOSTÓW'}
                </GGMeta>
              </div>
            </GGSurface>

            {/* Stat tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map(({ icon, value, label, tone, tilt }) => (
                <GGSurface
                  key={label}
                  style={cardStyle}
                  className={`flex flex-col items-center gap-1 px-3 py-3 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={icon} alt="" aria-hidden draggable={false} className="w-[26px]" />
                  <GGNum className={`mt-0.5 text-xl ${tone}`}>{value}</GGNum>
                  <GGMeta>{label}</GGMeta>
                </GGSurface>
              ))}
            </div>

            {/* Twoje przedmioty */}
            <GGPanel
              tilt="r"
              title="Twoje przedmioty"
              headClassName="flex-wrap"
              action={
                <span role="tablist" className="flex flex-wrap gap-1.5">
                  {EQUIP_TABS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={equipTab === t.key}
                      onClick={() => setEquipTab(t.key)}
                      className={ggTabClass(equipTab === t.key, 'lime', 'sm')}
                    >
                      {t.label}
                    </button>
                  ))}
                </span>
              }
            >
              {tabItems.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-9" style={cardStyle}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggIcon('object', 'backpack')} alt="" aria-hidden draggable={false} className="w-20 opacity-70" />
                  <span className="font-hand text-[22px] text-[var(--gg-muted)]">pusty plecak</span>
                  <GGMeta>KOSMETYKI KUPISZ W SKLEPIE</GGMeta>
                </div>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3.5 p-4" style={cardStyle}>
                  {tabItems.map((inv, i) =>
                    equipTab === 'consumable' ? (
                      <BoostCard
                        key={inv.itemId}
                        inv={inv}
                        onActivated={() => fetch('/api/profile').then((r) => r.json()).then(setProfile)}
                      />
                    ) : (
                      <div key={inv.itemId} className={`${ITEM_CARD} ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'}`} style={innerStyle}>
                        <ItemArt inv={inv} />
                        <span className="font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{inv.item.name}</span>
                        {inv.isEquipped ? (
                          <button
                            type="button"
                            onClick={() => handleUnequipItem(inv.item.category)}
                            title="Kliknij aby zdjąć"
                            className={BTN_EQUIPPED}
                          >
                            ✓ Założone
                          </button>
                        ) : (
                          <button type="button" onClick={() => handleEquipItem(inv.itemId)} className={BTN_EQUIP}>
                            Załóż
                          </button>
                        )}
                      </div>
                    )
                  )}
                </div>
              )}
            </GGPanel>

            {/* O mnie */}
            <GGPanel
              tilt="l"
              title="O mnie"
              action={
                <button
                  type="button"
                  onClick={() => setEditOpen(!editOpen)}
                  className="cursor-pointer border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  {editOpen ? 'Zwiń' : 'Edytuj'}
                </button>
              }
            >
              <div className="flex flex-col gap-3 p-4" style={cardStyle}>
                {!editOpen && (
                  <>
                    {profile.bio ? (
                      <p className="m-0 font-ui text-sm leading-relaxed text-[var(--gg-muted)]">{profile.bio}</p>
                    ) : (
                      <p className="m-0 font-hand text-[20px] text-[var(--gg-muted)]">brak opisu — kliknij „Edytuj”, żeby coś napisać</p>
                    )}
                    <div className="flex flex-wrap gap-2.5">
                      {profile.instagram && (
                        <a
                          href={`https://instagram.com/${profile.instagram.replace('@', '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[2px_2px_0_var(--gg-shadow)] transition-colors hover:text-[var(--gg-pink)]"
                        >
                          <GGIcon group="emoji" name="wink" size={14} />
                          IG: @{profile.instagram.replace('@', '')}
                        </a>
                      )}
                      {profile.discord && (
                        <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
                          <GGIcon group="emoji" name="ghost" size={14} />
                          DISCORD: {profile.discord}
                        </span>
                      )}
                    </div>
                  </>
                )}

                {editOpen && (
                  <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
                    <label className="flex flex-col gap-1.5">
                      <GGMeta>NAZWA WYŚWIETLANA</GGMeta>
                      <input
                        name="displayName"
                        defaultValue={profile.displayName || profile.username}
                        maxLength={32}
                        placeholder="Twoja nazwa widoczna publicznie"
                        className="gg-field px-3.5 py-2.5 font-ui text-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <GGMeta>BIO</GGMeta>
                      <textarea
                        name="bio"
                        defaultValue={profile.bio}
                        maxLength={300}
                        rows={3}
                        placeholder="Napisz coś o sobie…"
                        className="gg-field resize-none px-3.5 py-2.5 font-ui text-sm"
                      />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1.5">
                        <GGMeta>INSTAGRAM</GGMeta>
                        <input name="instagram" defaultValue={profile.instagram} placeholder="@username" className="gg-field px-3.5 py-2.5 font-ui text-sm" />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <GGMeta>DISCORD</GGMeta>
                        <input name="discord" defaultValue={profile.discord} placeholder="username" className="gg-field px-3.5 py-2.5 font-ui text-sm" />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <GGButton type="submit" disabled={saving} size="sm" className="text-sm">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="checkmark" size={16} />}
                        Zapisz
                      </GGButton>
                      <button
                        type="button"
                        onClick={() => setEditOpen(false)}
                        className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                      >
                        Anuluj
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </GGPanel>

            {/* Account disclosures */}
            <div className="flex flex-col gap-2.5">
              <button type="button" onClick={() => setPwOpen(!pwOpen)} aria-expanded={pwOpen} className={DISCLOSURE} style={cardStyle}>
                <GGIcon group="object" name="key" size={24} />
                <span className="flex-1 font-ui text-sm font-bold text-[var(--gg-ink)]">Zmień hasło</span>
                <span className="font-mono text-[13px] text-[var(--gg-meta)]">{pwOpen ? '▴' : '▾'}</span>
              </button>

              {pwOpen && (
                <GGSurface style={cardStyle} className="p-4">
                  <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
                    {[
                      { name: 'currentPw', label: 'OBECNE HASŁO', minLength: undefined },
                      { name: 'newPw', label: 'NOWE HASŁO', minLength: 6 },
                      { name: 'confirmPw', label: 'POTWIERDŹ NOWE HASŁO', minLength: undefined },
                    ].map(({ name, label, minLength }) => (
                      <label key={name} className="flex flex-col gap-1.5">
                        <GGMeta>{label}</GGMeta>
                        <input name={name} type="password" required minLength={minLength} className="gg-field px-3.5 py-2.5 font-mono text-sm" />
                      </label>
                    ))}
                    <GGButton type="submit" disabled={changingPw} size="sm" className="self-start text-sm">
                      {changingPw && <Loader2 className="h-4 w-4 animate-spin" />}
                      Zmień hasło
                    </GGButton>
                  </form>
                </GGSurface>
              )}

              <button
                type="button"
                onClick={() => { setEmailOpen(!emailOpen); setEmailCodeSent(false); setEmailCode('') }}
                aria-expanded={emailOpen}
                className={DISCLOSURE}
                style={cardStyle}
              >
                <GGIcon group="object" name="book" size={24} />
                <span className="flex-1 font-ui text-sm font-bold text-[var(--gg-ink)]">
                  Zmień adres e-mail <span className="font-mono text-[10px] font-normal text-[var(--gg-meta)]">(kod 6-cyfrowy)</span>
                </span>
                <span className="font-mono text-[13px] text-[var(--gg-meta)]">{emailOpen ? '▴' : '▾'}</span>
              </button>

              {emailOpen && !emailCodeSent && (
                <GGSurface style={cardStyle} className="p-4">
                  <form onSubmit={handleChangeEmail} className="flex flex-col gap-3">
                    <label className="flex flex-col gap-1.5">
                      <GGMeta>NOWY ADRES E-MAIL</GGMeta>
                      <input
                        type="email"
                        required
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="nowy@email.com"
                        className="gg-field px-3.5 py-2.5 font-mono text-sm"
                      />
                    </label>
                    <GGMeta>NA NOWY ADRES WYŚLEMY 6-CYFROWY KOD WERYFIKACYJNY</GGMeta>
                    <GGButton type="submit" disabled={changingEmail} size="sm" className="self-start text-sm">
                      {changingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
                      Wyślij kod
                    </GGButton>
                  </form>
                </GGSurface>
              )}

              {emailOpen && emailCodeSent && (
                <GGSurface style={cardStyle} className="p-4">
                  <form onSubmit={handleVerifyEmailCode} className="flex flex-col gap-3">
                    <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
                      Wysłaliśmy kod na <span className="font-bold text-[var(--gg-ink)]">{newEmail}</span>. Wpisz go poniżej, aby potwierdzić zmianę.
                    </p>
                    <label className="flex flex-col gap-1.5">
                      <GGMeta>KOD WERYFIKACYJNY</GGMeta>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={emailCode}
                        onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="000000"
                        className="gg-field px-3.5 py-2.5 text-center font-num text-xl tracking-[8px]"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => { setEmailCodeSent(false); setEmailCode('') }}
                        className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                      >
                        Wróć
                      </button>
                      <GGButton type="submit" disabled={verifyingEmailCode || emailCode.length < 6} size="sm" className="text-sm">
                        {verifyingEmailCode && <Loader2 className="h-4 w-4 animate-spin" />}
                        Potwierdź zmianę
                      </GGButton>
                    </div>
                  </form>
                </GGSurface>
              )}

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="mt-1 inline-flex cursor-pointer items-center gap-2 self-start border-0 border-b-[3px] border-dashed border-[var(--gg-pink)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggSvg('log-out')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="w-3.5"
                  style={{ filter: 'invert(38%) sepia(84%) saturate(3243%) hue-rotate(310deg) brightness(101%) contrast(101%)' }}
                />
                Wyloguj się
              </button>
            </div>
          </div>

          {/* ── ASIDE ─────────────────────────────────────────────────── */}
          <aside className="flex flex-col gap-5">

            {/* Coins + gems */}
            <div className="grid grid-cols-2 gap-3">
              <GGSurface style={cardStyle} className="-rotate-1 flex flex-col items-center gap-1 px-2.5 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="coins" size={28} />
                <GGNum className="mt-0.5 text-[21px] text-[var(--gg-yellow)]">{nf(profile.coins)}</GGNum>
                <GGMeta>MONETY</GGMeta>
              </GGSurface>
              <GGSurface style={cardStyle} className="rotate-1 flex flex-col items-center gap-1 px-2.5 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="gems" size={26} />
                <GGNum className="mt-0.5 text-[21px] text-[var(--gg-cyan)]">{nf(profile.gems)}</GGNum>
                <GGMeta>GEMY</GGMeta>
              </GGSurface>
            </div>

            {/* Znajomi */}
            <GGPanel
              tilt="r"
              title="Znajomi"
              action={<GGChip tone="lime" className="shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">{friends.length}</GGChip>}
            >
              <div style={cardStyle}>
                {pendingIncoming.length > 0 && (
                  <div className="border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-3">
                    <GGMeta className="mb-2">ZAPROSZENIA ({pendingIncoming.length})</GGMeta>
                    <div className="flex flex-col gap-2.5">
                      {pendingIncoming.map((p) => (
                        <div key={p.id} className="flex items-center gap-2.5">
                          <span className="h-8 w-8 flex-none overflow-hidden rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                            {p.avatarUrl ? (
                              <Image src={p.avatarUrl} alt="" width={32} height={32} className="h-full w-full object-cover" unoptimized />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center font-ui text-xs font-black text-[var(--gg-ink)]">
                                {(p.displayName || p.username)[0].toUpperCase()}
                              </span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                            {p.displayName || p.username}
                          </span>
                          <button
                            type="button"
                            onClick={() => respondFriendRequest(p.id, 'accept')}
                            aria-label={`Akceptuj zaproszenie od ${p.displayName || p.username}`}
                            className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-6" />
                          </button>
                          <button
                            type="button"
                            onClick={() => respondFriendRequest(p.id, 'reject')}
                            aria-label={`Odrzuć zaproszenie od ${p.displayName || p.username}`}
                            className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={ggIcon('fun', 'cross')} alt="" aria-hidden draggable={false} className="w-6" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {friends.length === 0 && pendingIncoming.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-10 opacity-70" />
                    <GGMeta>ZERO ZNAJOMYCH —<br />ZAPROŚ KOGOŚ Z RANKINGU</GGMeta>
                    <Link
                      href="/leaderboard"
                      className="mt-1 inline-flex items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] no-underline shadow-[2px_2px_0_var(--gg-shadow)]"
                    >
                      Zobacz ranking
                    </Link>
                  </div>
                ) : (
                  friends.map((f) => (
                    <Link
                      key={f.id}
                      href={`/profile/${f.username}`}
                      className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 no-underline transition-colors last:border-0 hover:bg-[var(--gg-paper)]"
                    >
                      <span className="h-7 w-7 flex-none overflow-hidden rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                        {f.avatarUrl ? (
                          <Image src={f.avatarUrl} alt="" width={28} height={28} className="h-full w-full object-cover" unoptimized />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center font-ui text-[11px] font-black text-[var(--gg-ink)]">
                            {(f.displayName || f.username)[0].toUpperCase()}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                        {f.displayName || f.username}
                      </span>
                      <span
                        className={
                          f.isOnline
                            ? 'border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-0.5 font-mono text-[8px] font-bold tracking-[1px] text-[#141118]'
                            : 'border-2 border-dashed border-[var(--gg-sketch)] px-1.5 py-0.5 font-mono text-[8px] font-bold tracking-[1px] text-[var(--gg-meta)]'
                        }
                      >
                        {f.isOnline ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </GGPanel>

            {/* Lista życzeń */}
            <GGPanel
              tilt="l"
              title="Lista życzeń"
              action={
                wishlist.length < 10 ? (
                  <button
                    type="button"
                    onClick={openShopPicker}
                    className="cursor-pointer border-2 border-[#141118] bg-[var(--gg-yellow)] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    + ze sklepu
                  </button>
                ) : (
                  <GGChip tone="cream" className="shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">10/10</GGChip>
                )
              }
            >
              <div style={cardStyle}>
                {wishlist.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-6">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ggArt('emptyBag')} alt="" aria-hidden draggable={false} className="w-[70px]" />
                    <GGMeta>PUSTA LISTA</GGMeta>
                  </div>
                ) : (
                  wishlist.map((item) => (
                    <div key={item.id} className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 last:border-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={ggArt('pixelHeart')} alt="" aria-hidden draggable={false} className="w-[22px] flex-none" />
                      <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{item.name}</span>
                      <span className={`inline-flex flex-none items-center gap-1 ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
                        <GGCurrencyIcon kind={item.currency === 'coins' ? 'coins' : 'gems'} size={12} />
                        <GGNum className="text-[13px]">{nf(item.price)}</GGNum>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeWishlistItem(item.id)}
                        aria-label={`Usuń ${item.name} z listy życzeń`}
                        className="cursor-pointer border-0 bg-transparent p-0 font-mono text-sm font-bold text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </GGPanel>
          </aside>
        </div>
      </div>

      {/* ── Avatar crop modal ─────────────────────────────────────────── */}
      {cropSrc && (
        <GGModal
          title="Przytnij zdjęcie"
          onClose={() => { setCropSrc(null); setCroppingFile(null) }}
          width={430}
          dismissible={false}
          footer={
            <>
              <button
                type="button"
                onClick={() => { setCropSrc(null); setCroppingFile(null) }}
                className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Anuluj
              </button>
              <GGButton onClick={handleCropConfirm} size="sm" className="text-sm">Ustaw zdjęcie</GGButton>
            </>
          }
        >
          <div className="flex flex-col gap-3 p-5">
            {croppingFile?.type === 'image/gif' && (
              <GGMeta>GIF ZOSTANIE PRZYCIĘTY Z ZACHOWANIEM ANIMACJI</GGMeta>
            )}
            <ReactCrop crop={crop} onChange={(_, pct) => setCrop(pct)} aspect={1} circularCrop>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={cropImgRef} src={cropSrc} alt="Podgląd przycinania" className="max-h-72 border-2 border-[var(--gg-edge)]" onLoad={onCropImageLoad} />
            </ReactCrop>
          </div>
        </GGModal>
      )}

      {/* ── Banner crop modal ─────────────────────────────────────────── */}
      {bannerCropSrc && (
        <GGModal
          title="Przytnij baner"
          onClose={() => { setBannerCropSrc(null); setBannerCroppingFile(null) }}
          width={720}
          dismissible={false}
          footer={
            <>
              <button
                type="button"
                onClick={() => { setBannerCropSrc(null); setBannerCroppingFile(null) }}
                className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Anuluj
              </button>
              <GGButton onClick={handleBannerCropConfirm} size="sm" className="text-sm">Ustaw baner</GGButton>
            </>
          }
        >
          <div className="flex flex-col gap-3 p-5">
            {bannerCroppingFile?.type === 'image/gif' && (
              <GGMeta>GIF ZOSTANIE PRZYCIĘTY Z ZACHOWANIEM ANIMACJI</GGMeta>
            )}
            <ReactCrop crop={bannerCrop} onChange={(_, pct) => setBannerCrop(pct)} aspect={4}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={bannerCropImgRef} src={bannerCropSrc} alt="Podgląd przycinania baneru" className="max-h-72 w-full border-2 border-[var(--gg-edge)] object-contain" onLoad={onBannerCropImageLoad} />
            </ReactCrop>
            <label className="flex cursor-pointer select-none items-center gap-2.5">
              <input
                type="checkbox"
                checked={bannerCropBlurBg}
                onChange={(e) => setBannerCropBlurBg(e.target.checked)}
                className="h-4 w-4 accent-[var(--gg-pink)]"
              />
              <span className="font-ui text-sm font-bold text-[var(--gg-ink)]">Rozmyte tło</span>
              <GGMeta className="inline">— POKAŻ CAŁE ZDJĘCIE Z ROZMYTYM WYPEŁNIENIEM PO BOKACH</GGMeta>
            </label>
          </div>
        </GGModal>
      )}

      {/* Upload consent modal */}
      {showConsent && (
        <UploadConsentModal onAccepted={handleConsentAccepted} onCancel={() => setShowConsent(false)} />
      )}

      {/* ── Shop picker modal ─────────────────────────────────────────── */}
      {showShopPicker && (
        <GGModal title="Dodaj do listy życzeń" onClose={() => setShowShopPicker(false)} width={520}>
          <div className="p-5">
            {shopItems.length === 0 ? (
              <GGMeta>BRAK PRZEDMIOTÓW DO DODANIA</GGMeta>
            ) : (
              <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3.5 overflow-y-auto pr-1">
                {shopItems.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToWishlist(item.id)}
                    className={`${ITEM_CARD} cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'}`}
                  >
                    <span className="flex h-11 w-11 flex-none items-center justify-center overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-xl shadow-[2px_2px_0_var(--gg-shadow)]">
                      {item.imageUrl ? (
                        <Image src={item.imageUrl} alt="" width={40} height={40} className="object-contain" unoptimized />
                      ) : (
                        item.icon
                      )}
                    </span>
                    <span className="line-clamp-2 font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{item.name}</span>
                    <span className={`inline-flex items-center gap-1 ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
                      <GGCurrencyIcon kind={item.currency === 'coins' ? 'coins' : 'gems'} size={12} />
                      <GGNum className="text-[13px]">{nf(item.price)}</GGNum>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </GGModal>
      )}
    </div>
  )
}
