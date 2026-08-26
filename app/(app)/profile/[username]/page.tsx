'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter, notFound } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, Trophy, Gamepad2, Star, Link2, MessageSquare, Gift, ImageOff, Flag, X, Shield, ShieldCheck } from 'lucide-react'
import { UserAvatar } from '@/components/UserAvatar'
import { getProfileTheme } from '@/lib/profileThemes'
import { getFontFamily } from '@/lib/shopFonts'
import FriendButton from '@/features/profile/FriendButton'
import GiftModal from '@/features/profile/GiftModal'
import TitleBadge from '@/components/TitleBadge'

interface EquippedItem { id: number; name: string; icon: string; imageUrl: string | null; category: string; particleColor?: string | null; particleImageUrl?: string | null; titleEffect?: string | null; frameEffect?: string | null }

interface PublicProfile {
  id: number
  username: string
  displayName: string
  level: number
  avatarUrl: string | null
  bannerUrl: string | null
  bannerBlurBg: boolean
  bio: string
  instagram: string
  discord: string
  totalScore: number
  gamesPlayed: number
  wins: number
  createdAt: string
  isAdmin: boolean
  isModerator: boolean
  bannerUnlocked: boolean
  equippedFrame: EquippedItem | null
  equippedTheme: EquippedItem | null
  equippedTitle: EquippedItem | null
  equippedFont: EquippedItem | null
  ownedCosmetics: Array<{ id: number; name: string; icon: string; imageUrl: string | null; category: string; isEquipped: boolean }>
  friendStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends'
  wishlist: Array<{
    id: number
    name: string
    icon: string
    price: number
    currency: string
    ownedByViewer: boolean
  }>
}

export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>()
  const { data: session, status } = useSession()
  const router = useRouter()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFoundState, setNotFoundState] = useState(false)
  const [giftTarget, setGiftTarget] = useState<PublicProfile['wishlist'][0] | null>(null)
  const [removingBanner, setRemovingBanner] = useState(false)
  const [removingAvatar, setRemovingAvatar] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [reportReason, setReportReason] = useState('spam')
  const [reportDetails, setReportDetails] = useState('')
  const [submittingReport, setSubmittingReport] = useState(false)

  useEffect(() => {
    if (status === 'loading') return
    // Redirect to own profile
    if (session?.user?.name === username) {
      router.replace('/profile')
      return
    }
    fetch(`/api/users/${username}`)
      .then(async (r) => {
        if (r.status === 404) { setNotFoundState(true); return }
        setProfile(await r.json())
      })
      .finally(() => setLoading(false))
  }, [username, session, status, router])

  async function removeContent(type: 'banner' | 'avatar') {
    const setter = type === 'banner' ? setRemovingBanner : setRemovingAvatar
    setter(true)
    try {
      const res = await fetch(`/api/moderate/users/${profile!.id}/remove-${type}`, { method: 'POST' })
      if (res.ok) {
        toast.success(`${type === 'banner' ? 'Baner' : 'Avatar'} usunięty`)
        setProfile((p) => p ? { ...p, [`${type}Url`]: null } : p)
      } else {
        const j = await res.json()
        toast.error(j.error)
      }
    } finally {
      setter(false)
    }
  }

  async function submitReport() {
    setSubmittingReport(true)
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportedId: profile!.id, reason: reportReason, details: reportDetails || null }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Zgłoszenie wysłane')
        setShowReport(false)
        setReportDetails('')
        setReportReason('spam')
      } else {
        toast.error(j.error)
      }
    } finally {
      setSubmittingReport(false)
    }
  }

  if (loading || status === 'loading') {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
      </div>
    )
  }

  if (notFoundState || !profile) {
    // Trigger Next.js 404
    return notFound()
  }

  const isModAdmin = session?.user?.isAdmin || session?.user?.isModerator
  const theme = getProfileTheme(profile.equippedTheme?.name)
  const fontFamily = getFontFamily(profile.equippedFont?.name) ?? 'var(--font-sans)'

  return (
    <div className="min-h-screen" style={{ fontFamily } as React.CSSProperties}>
      {theme.animatedBgClass
        ? <div className={`fixed inset-0 ${theme.animatedBgClass}`} aria-hidden="true" />
        : <div className="fixed inset-0" style={theme.backgroundStyle} aria-hidden="true" />
      }
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6 relative z-[1]">

      {/* ── BANNER + AVATAR ── */}
      <div className="relative mb-14">
        <div className="relative h-40 rounded-2xl overflow-hidden">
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
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          <div className="absolute bottom-4 left-[132px] right-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white drop-shadow truncate">{profile.displayName || profile.username}</h1>
              {profile.isAdmin && (
                <span className="flex items-center gap-1 text-[11px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded-md">
                  <Shield className="h-3 w-3" />
                  ADMIN
                </span>
              )}
              {profile.isModerator && !profile.isAdmin && (
                <span className="flex items-center gap-1 text-[11px] font-bold bg-indigo-600 text-white px-2 py-0.5 rounded-md">
                  <ShieldCheck className="h-3 w-3" />
                  MOD
                </span>
              )}
              {profile.equippedTitle && (
                <TitleBadge name={profile.equippedTitle.name} icon={profile.equippedTitle.icon} effect={profile.equippedTitle.titleEffect} size="md" />
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-bold px-2 py-0.5 rounded-full inline-block" style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}>Lv. {profile.level}</span>
              <span className="text-xs text-slate-400">@{profile.username}</span>
            </div>
          </div>
        </div>

        {/* Avatar */}
        <div className="absolute -bottom-10 left-6">
          <div className="rounded-full border-2" style={{ borderColor: theme.avatarRingColor, boxShadow: `0 0 0 4px ${theme.avatarOutlineRing}` }}>
            <UserAvatar
              avatarUrl={profile.avatarUrl}
              username={profile.username}
              size={96}
              frameEffect={profile.equippedFrame?.frameEffect}
            />
          </div>
        </div>
      </div>

      {/* ── ACTIONS ROW ── */}
      <div className="flex flex-wrap items-center gap-3">
        <FriendButton targetUserId={profile.id} initialStatus={profile.friendStatus} />

        {profile.friendStatus === 'friends' && profile.wishlist.length > 0 && (
          <span className="text-xs text-slate-500">
            <Gift className="inline h-3.5 w-3.5 mr-1 text-emerald-400" />
            Przewiń do listy życzeń, aby podarować prezent
          </span>
        )}

        {/* Right-side actions */}
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {session && (
            <button
              onClick={() => setShowReport(true)}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-400 hover:bg-rose-950 border-2 border-[var(--gg-edge)] hover:border-rose-800 px-3 py-1.5 rounded-lg transition-all"
            >
              <Flag className="h-3.5 w-3.5" />
              Zgłoś
            </button>
          )}
          {isModAdmin && (
            <>
              <button
                onClick={() => removeContent('avatar')}
                disabled={removingAvatar || !profile.avatarUrl}
                className="flex items-center gap-1.5 text-xs bg-rose-950 hover:bg-rose-900 disabled:opacity-40 text-rose-300 border border-rose-800 px-3 py-1.5 rounded-lg transition-all"
              >
                {removingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageOff className="h-3.5 w-3.5" />}
                Usuń avatar
              </button>
              <button
                onClick={() => removeContent('banner')}
                disabled={removingBanner || !profile.bannerUrl}
                className="flex items-center gap-1.5 text-xs bg-rose-950 hover:bg-rose-900 disabled:opacity-40 text-rose-300 border border-rose-800 px-3 py-1.5 rounded-lg transition-all"
              >
                {removingBanner ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageOff className="h-3.5 w-3.5" />}
                Usuń baner
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── STATS ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Star, label: 'Poziom', value: profile.level, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
          { icon: Gamepad2, label: 'Gier', value: profile.gamesPlayed, color: 'text-slate-300', bg: 'bg-slate-800' },
          { icon: Trophy, label: 'Łączny wynik', value: profile.totalScore.toLocaleString(), color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="rounded-xl p-4 border flex flex-col items-center text-center gap-2" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
            <div className={`w-9 h-9 ${bg} rounded-xl flex items-center justify-center`}>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <p className="font-bold text-lg leading-none tabular-nums">{value}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      {/* ── BIO + SOCIALS ── */}
      {(profile.bio || profile.instagram || profile.discord) && (
        <div className="rounded-xl p-5 border space-y-3" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
          {profile.bio && <p className="text-slate-300 text-sm leading-relaxed">{profile.bio}</p>}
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

      {/* ── OWNED COSMETICS ── */}
      {profile.ownedCosmetics.length > 0 && (
        <div className="rounded-xl p-5 border space-y-3" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-violet-400" />
            <h2 className="font-semibold text-slate-100">Kosmetyki</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {profile.ownedCosmetics.map((item) => (
              <div key={item.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${item.isEquipped ? 'border border-violet-500/30' : ''}`} style={{ backgroundColor: item.isEquipped ? undefined : theme.innerBg, ...(item.isEquipped ? { backgroundColor: theme.accentBg + '22', borderColor: theme.avatarRingColor } : {}) }}>
                <div className="w-7 h-7 bg-slate-700 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt={item.name} width={28} height={28} className="object-contain" unoptimized />
                  ) : (
                    <span className="text-base">{item.icon}</span>
                  )}
                </div>
                <span className="text-xs font-medium text-slate-200">{item.name}</span>
                {item.isEquipped && <span className="text-[10px] text-violet-400 font-bold">★</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── WISHLIST ── */}
      <div className="rounded-xl p-5 border space-y-4" style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}>
        <div className="flex items-center gap-2">
          <Gift className="h-4 w-4 text-emerald-400" />
          <h2 className="font-semibold text-slate-100">Lista życzeń</h2>
        </div>

        {profile.wishlist.length === 0 ? (
          <p className="text-slate-500 text-sm">Brak przedmiotów na liście życzeń.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {profile.wishlist.map((item) => (
              <div key={item.id} className="rounded-xl p-3 flex flex-col gap-2" style={{ backgroundColor: theme.innerBg }}>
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
                {item.ownedByViewer ? (
                  <span className="text-[10px] text-slate-500 font-medium">Już posiadasz</span>
                ) : profile.friendStatus === 'friends' ? (
                  <button
                    onClick={() => setGiftTarget(item)}
                    className="flex items-center justify-center gap-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg py-1.5 transition-colors"
                  >
                    <Gift className="h-3 w-3" />
                    Podaruj
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-600 font-medium">Musisz być znajomym</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report modal */}
      {showReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 space-y-4 shadow-2xl">
            <button onClick={() => setShowReport(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 transition-colors">
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <Flag className="h-5 w-5 text-rose-400" />
              <h2 className="text-lg font-bold text-slate-50">Zgłoś użytkownika</h2>
            </div>
            <p className="text-sm text-slate-400">
              Zgłaszasz: <span className="font-semibold text-slate-200">{profile.username}</span>
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Powód</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-rose-500 transition-colors"
              >
                <option value="spam">Spam</option>
                <option value="offensive_username">Obraźliwa nazwa</option>
                <option value="cheating">Oszustwo</option>
                <option value="harassment">Nękanie</option>
                <option value="other">Inne</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Szczegóły (opcjonalnie)</label>
              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Opisz sytuację…"
                className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500 resize-none transition-colors"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowReport(false)}
                className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors"
              >
                Anuluj
              </button>
              <button
                onClick={submitReport}
                disabled={submittingReport}
                className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {submittingReport ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
                Zgłoś
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gift modal */}
      {giftTarget && (
        <GiftModal
          item={giftTarget}
          receiverId={profile.id}
          receiverUsername={profile.username}
          receiverDisplayName={profile.displayName || profile.username}
          onClose={() => setGiftTarget(null)}
          onGifted={() => setGiftTarget(null)}
        />
      )}

    </div>
    </div>
  )
}
