'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter, notFound } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { UserAvatar } from '@/components/UserAvatar'
import { getProfileTheme, themeInkVars } from '@/lib/profileThemes'
import { ProfileActions } from '@/features/profile/ProfileActions'
import { SocialStrip, useProfilePresence } from '@/features/profile/SocialStrip'
import { StreakCard } from '@/features/profile/StreakCard'
import { PassCard, PuzzleCard, VersusCard } from '@/features/profile/StatsCards'
import { Showcase } from '@/features/profile/Showcase'
import { BadgeShelf } from '@/components/badges'
import { useProfileSeed } from '@/features/profile/ProfileSeed'
import type { ProfileRelation, ProfileSocial } from '@/lib/profileSocialTypes'
import GiftFlowModal from '@/features/gifting/GiftFlowModal'
import { ItemArt } from '@/components/ItemArt'
import { PlayerName, PlayerTag } from '@/components/player'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import { ggArt, ggIcon } from '@/lib/ggAssets'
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
  GGSectionHeading,
  GGShowMore,
  GGSticker,
  GGSurface,
  useCollapsedList,
} from '@/components/gg'
import AdSlot from '@/components/ads/AdSlot'
import BotEloCard from '@/features/versus/BotEloCard'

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
  /** Bot-ladder rating, separate from the human versus record. */
  botElo: number
  botPeakElo: number
  botMatchesPlayed: number
  botMatchesWon: number
  createdAt: string
  isAdmin: boolean
  isModerator: boolean
  bannerUnlocked: boolean
  equippedFrame: EquippedItem | null
  equippedTheme: EquippedItem | null
  equippedTitle: EquippedItem | null
  equippedFont: EquippedItem | null
  /** Everything the player wears, as lib/cosmetics.ts loads it for every chip. */
  cosmetics?: PlayerCosmetics
  ownedCosmetics: Array<{
    id: number
    name: string
    icon: string
    imageUrl: string | null
    category: string
    frameEffect?: string | null
    titleEffect?: string | null
    isEquipped: boolean
  }>
  friendStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends'
  /** Badges, streak, versus, puzzles, pass, class, presence, showcase (lib/profileSocial.ts). */
  social: ProfileSocial | null
  wishlist: Array<{
    id: number
    name: string
    icon: string
    imageUrl: string | null
    price: number
    currency: string
    category: string
    itemType: string
    rarity: string
    frameEffect: string | null
    titleEffect: string | null
    /** Informational only — see the note in /api/users/[username]. */
    ownedByViewer: boolean
    /** Whether a gift would actually go through, decided server-side. */
    giftable: boolean
    blockReason: string | null
    blockBadge: string | null
  }>
}

const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'offensive_username', label: 'Obraźliwa nazwa' },
  { value: 'cheating', label: 'Oszustwo' },
  { value: 'harassment', label: 'Nękanie' },
  { value: 'other', label: 'Inne' },
]

/**
 * How many cosmetics and wishlist rows a visitor sees before the "pokaż
 * więcej" band. A collector with a full backpack used to push the wishlist
 * and the rest of the page a couple of screens down on a phone.
 */
const COSMETICS_PREVIEW = { mobile: 6, desktop: 12 }
const WISHLIST_PREVIEW = { mobile: 4, desktop: 6 }

/** Stable empty lists, so the collapse hooks can run before the profile loads. */
const NO_COSMETICS: PublicProfile['ownedCosmetics'] = []
const NO_WISHLIST: PublicProfile['wishlist'] = []
const OFFLINE: ProfileSocial['presence'] = { status: 'offline', room: null }

function joinedLabel(iso: string) {
  const d = new Date(iso)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>()
  const { data: session, status } = useSession()
  // The header the server drew (layout.tsx), shown while the rest loads.
  const seed = useProfileSeed()
  const router = useRouter()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFoundState, setNotFoundState] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [giftTarget, setGiftTarget] = useState<PublicProfile['wishlist'][0] | null>(null)
  const [removingBanner, setRemovingBanner] = useState(false)
  const [removingAvatar, setRemovingAvatar] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [reportReason, setReportReason] = useState('spam')
  const [reportDetails, setReportDetails] = useState('')
  const [submittingReport, setSubmittingReport] = useState(false)
  // How the viewer stands with them, as the action buttons last left it
  // (null: as loaded). Gifting follows it.
  const [relation, setRelation] = useState<ProfileRelation | null>(null)

  // Called before the loading and 404 branches below, because a hook cannot
  // sit behind an early return.
  const cosmetics = useCollapsedList(profile?.ownedCosmetics ?? NO_COSMETICS, COSMETICS_PREVIEW)
  const wishlist = useCollapsedList(profile?.wishlist ?? NO_WISHLIST, WISHLIST_PREVIEW)
  // Their status, live once the realtime socket is up (signed-in viewers only).
  const presence = useProfilePresence(profile?.id ?? 0, profile?.social?.presence ?? OFFLINE, !!session && !!profile)

  useEffect(() => {
    if (status === 'loading') return
    // Redirect to own profile
    if (session?.user?.name === username) {
      router.replace('/profile')
      return
    }
    // A logged-out visitor can land here, so a non-JSON body (an auth redirect)
    // or a network hiccup must land on a real state, never an endless spinner.
    fetch(`/api/users/${username}`)
      .then(async (r) => {
        if (r.status === 404) { setNotFoundState(true); return }
        if (!r.ok) { setLoadFailed(true); return }
        const j = await r.json()
        if (j && typeof j.id === 'number') {
          setProfile(j as PublicProfile)
          setRelation(null)
          setLoadFailed(false)
        } else setLoadFailed(true)
      })
      .catch(() => setLoadFailed(true))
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
    // The first HTML: the server's header (name, @handle, level), so a
    // crawler and a slow phone see whose profile this is before it loads.
    return (
      <div className="mx-auto max-w-3xl px-4 pb-24 pt-9">
        {seed && (
          <header className="mb-6 pl-1">
            <h1
              className="m-0 min-w-0 max-w-full font-display text-[clamp(1.4rem,3.6vw,2rem)] uppercase leading-[1.15] tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              {seed.name}
            </h1>
            <p className="m-0 mt-1.5 font-mono text-[12px] font-bold tracking-[1px] text-[var(--gg-muted)]">
              @{seed.username} · Poziom {seed.level} · {seed.totalScore.toLocaleString('pl-PL')} pkt · {seed.wins.toLocaleString('pl-PL')} wygranych
            </p>
          </header>
        )}
        <div className="flex justify-center py-14" role="status" aria-label="Wczytuję profil">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" aria-hidden />
        </div>
      </div>
    )
  }

  if (loadFailed && !profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-24 pt-9">
        <GGSurface variant="sketch" className="flex flex-col items-center gap-3 px-5 py-16 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-16 opacity-70" />
          <span className="font-hand text-[26px] text-[var(--gg-muted)]">nie udało się wczytać profilu</span>
          <GGMeta>SPRAWDŹ POŁĄCZENIE I ODŚWIEŻ STRONĘ</GGMeta>
          {!session && (
            <GGButton as={Link} href={`/login?callbackUrl=%2Fprofile%2F${encodeURIComponent(String(username))}`} size="sm" className="mt-1 text-sm">
              Zaloguj się
            </GGButton>
          )}
        </GGSurface>
      </div>
    )
  }

  if (notFoundState || !profile) {
    // Trigger Next.js 404
    return notFound()
  }

  const isGuest = !session
  const isModAdmin = session?.user?.isAdmin || session?.user?.isModerator
  const theme = getProfileTheme(profile.equippedTheme?.name)
  const themed = !!profile.equippedTheme
  const cardStyle = themed ? { backgroundColor: theme.cardBg } : undefined
  const innerStyle = themed ? { backgroundColor: theme.innerBg } : undefined
  const social = profile.social
  const rel: ProfileRelation = relation ?? social?.relation ?? profile.friendStatus
  const isFriend = rel === 'friends'
  const name = profile.displayName || profile.username

  const stats = [
    { icon: ggIcon('nature', 'star'), value: profile.level, label: 'POZIOM', tone: 'text-[var(--gg-link)] dark:text-[#B18FE0]', tilt: '-rotate-[0.6deg]' },
    { icon: ggIcon('fun', 'dice'), value: profile.gamesPlayed.toLocaleString('pl-PL'), label: 'GIER', tone: 'text-[var(--gg-ink)]', tilt: 'rotate-[0.5deg]' },
    { icon: ggIcon('fun', 'trophy'), value: profile.totalScore.toLocaleString('pl-PL'), label: 'ŁĄCZNY WYNIK', tone: 'text-[var(--gg-lime-ink)] dark:text-[var(--gg-lime)]', tilt: '-rotate-[0.4deg]' },
  ]

  return (
    // The bought font styles the nick only (PlayerName below), never the
    // whole page: it used to sit on this wrapper and restyle every label.
    <div className="min-h-screen">
      {themed && (
        theme.animatedBgClass
          ? <div className={`fixed inset-0 ${theme.animatedBgClass}`} aria-hidden="true" />
          : <div className="fixed inset-0" style={theme.backgroundStyle} aria-hidden="true" />
      )}

      {/* A season theme with its own tone (light paper, dark board) sets the
          ink on the content above it; older themes return no overrides. */}
      <div className="relative z-[1] mx-auto max-w-3xl px-4 pb-24 pt-9" style={themed ? themeInkVars(theme) : undefined}>

        {/* ── BANNER + AVATAR ─────────────────────────────────────────── */}
        <div className="relative mb-16">
          <div className="relative h-[190px] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#06140D] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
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
              <GGGrain colors={['#8FD41F', '#22C9E0', '#FF3D9A']} back="#06140D" intensity={0.55} className="absolute inset-0" />
            )}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: 'linear-gradient(180deg, rgb(11 7 19 / 0.1) 0%, rgb(11 7 19 / 0.6) 100%)' }}
            />
            <GGSticker art="sparkleWhite" float={3.4} className="absolute right-[8%] top-[16%] w-12 opacity-80" />
          </div>

          {/* Avatar hanging off the bottom-left corner */}
          <div className="absolute -bottom-11 left-6 sm:left-8">
            <div
              className="rounded-full border-2"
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
            </div>
          </div>
        </div>

        {/* ── IDENTITY ────────────────────────────────────────────────── */}
        <div className="mb-6 pl-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Nickname style and font sit on the name itself, so the h1's
                font-display class no longer overrides the bought font. */}
            <h1
              className="m-0 min-w-0 max-w-full font-display text-[clamp(1.4rem,3.6vw,2rem)] uppercase leading-[1.15] tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              <PlayerName
                name={profile.displayName || profile.username}
                nameEffect={profile.cosmetics?.nameEffect}
                fontName={profile.cosmetics?.fontName ?? profile.equippedFont?.name}
              />
            </h1>
            {profile.isAdmin && (
              <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGIcon group="ui" name="shield" size={12} />
                ADMIN
              </span>
            )}
            {profile.isModerator && !profile.isAdmin && (
              <span className="inline-flex rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGIcon group="ui" name="shield" size={12} />
                MOD
              </span>
            )}
            <span
              className="inline-flex rotate-[2deg] items-center border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-num text-[13px] shadow-[2px_2px_0_var(--gg-shadow)]"
              style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
            >
              LVL {profile.level}
            </span>
          </div>
          {profile.equippedTitle && (
            <PlayerTag
              className="mt-2"
              size="md"
              title={profile.cosmetics?.title ?? { name: profile.equippedTitle.name, icon: profile.equippedTitle.icon, effect: profile.equippedTitle.titleEffect ?? null }}
            />
          )}
          <GGMeta className="mt-2 truncate">@{profile.username} · DOŁĄCZYŁ {joinedLabel(profile.createdAt)}</GGMeta>
          {social && (
            <SocialStrip social={social} status={session ? presence.status : null} self={false} className="mt-3.5" />
          )}
        </div>

        {/* ── ACTIONS ─────────────────────────────────────────────────── */}
        <div className="mb-7 flex flex-wrap items-center gap-3">
          {isGuest ? (
            <GGButton
              as={Link}
              href={`/login?callbackUrl=%2Fprofile%2F${encodeURIComponent(profile.username)}`}
              size="sm"
              className="text-sm"
            >
              <GGIcon group="emoji" name="fist-bump" size={18} />
              Zaloguj się, aby dodać znajomego
            </GGButton>
          ) : (
            <div className="w-full">
              <ProfileActions
                userId={profile.id}
                name={name}
                initialRelation={rel}
                status={presence.status}
                room={presence.room}
                onReport={() => setShowReport(true)}
                onRelationChange={setRelation}
              />
            </div>
          )}

          {!isGuest && isFriend && profile.wishlist.length > 0 && (
            <span className="inline-flex items-center gap-2 font-hand text-[18px] text-[var(--gg-muted)]">
              <GGIcon group="fun" name="gift" size={18} />
              przewiń do listy życzeń, żeby coś podarować
            </span>
          )}

          <span className="flex-1" />

          <div className="flex flex-wrap items-center gap-2">
            {isModAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => removeContent('avatar')}
                  disabled={removingAvatar || !profile.avatarUrl}
                  className="inline-flex cursor-pointer items-center gap-2 border-2 border-dashed border-[var(--gg-pink)] bg-transparent px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {removingAvatar && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  MOD: usuń avatar
                </button>
                <button
                  type="button"
                  onClick={() => removeContent('banner')}
                  disabled={removingBanner || !profile.bannerUrl}
                  className="inline-flex cursor-pointer items-center gap-2 border-2 border-dashed border-[var(--gg-pink)] bg-transparent px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {removingBanner && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  MOD: usuń baner
                </button>
              </>
            )}
          </div>
        </div>

        {/* ── SHOWCASE ────────────────────────────────────────────────── */}
        {social && <Showcase showcase={social.showcase} cardStyle={cardStyle} className="mb-8" />}

        {/* ── STATS ───────────────────────────────────────────────────── */}
        <div className="mb-7 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
          {stats.map(({ icon, value, label, tone, tilt }) => (
            <GGSurface
              key={label}
              style={cardStyle}
              className={`flex flex-col items-center gap-1 px-3 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={icon} alt="" aria-hidden draggable={false} className="w-9" />
              <GGNum className={`mt-0.5 text-xl ${tone}`}>{value}</GGNum>
              <GGMeta>{label}</GGMeta>
            </GGSurface>
          ))}
        </div>

        {/* ── BOT LADDER ──────────────────────────────────────────────── */}
        <BotEloCard
          stats={{
            botElo: profile.botElo ?? 1000,
            botPeakElo: profile.botPeakElo ?? 1000,
            botMatchesPlayed: profile.botMatchesPlayed ?? 0,
            botMatchesWon: profile.botMatchesWon ?? 0,
          }}
          className="mb-7"
        />

        {/* ── STREAK, VERSUS, PUZZLE, PASS ────────────────────────────── */}
        {social && (
          <div className="mb-8 grid gap-5 sm:grid-cols-2">
            <StreakCard streak={social.streak} style={cardStyle} />
            <VersusCard versus={social.versus} style={cardStyle} />
            <PuzzleCard puzzles={social.puzzles} style={cardStyle} />
            {social.pass && <PassCard pass={social.pass} style={cardStyle} />}
          </div>
        )}

        {/* ── BADGES ──────────────────────────────────────────────────── */}
        {social && social.badges.length > 0 && (
          <section className="mb-8">
            <GGSectionHeading title="Odznaki" hint={`${social.badges.length} SZT.`} />
            <BadgeShelf badges={social.badges} />
          </section>
        )}

        {/* ── AD ───────────────────────────────────────────────────────
            Under a populated public player card, on one of the few routes a
            logged-out visitor (and a crawler) can actually reach. Gated on the
            profile having loaded, so the skeleton and the "no such player"
            state never carry a unit.
            See components/ads/AdBanner.tsx for the policy this satisfies. */}
        <AdSlot placement="publicProfile" hasContent={Boolean(profile)} className="mb-7 w-full" />

        {/* ── BIO + SOCIALS ───────────────────────────────────────────── */}
        {(profile.bio || profile.instagram || profile.discord) && (
          <GGSurface tilt="r" style={cardStyle} className="mb-7 flex flex-col gap-3 p-4">
            {profile.bio && (
              <p className="m-0 font-ui text-sm leading-relaxed text-[var(--gg-muted)]">{profile.bio}</p>
            )}
            <div className="flex flex-wrap gap-2.5">
              {profile.instagram && (
                <a
                  href={`https://instagram.com/${profile.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[2px_2px_0_var(--gg-shadow)] transition-colors hover:text-[var(--gg-pink)]"
                >
                  <GGIcon group="emoji" name="wink" size={14} />
                  IG: @{profile.instagram.replace('@', '')}
                </a>
              )}
              {profile.discord && (
                <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
                  <GGIcon group="emoji" name="ghost" size={14} />
                  DISCORD: {profile.discord}
                </span>
              )}
            </div>
          </GGSurface>
        )}

        {/* ── OWNED COSMETICS ─────────────────────────────────────────── */}
        {profile.ownedCosmetics.length > 0 && (
          <section className="mb-7">
            <GGSectionHeading title="Kosmetyki" hint={`${profile.ownedCosmetics.length} SZT.`} />
            <div id="gg-owned-cosmetics" className="flex flex-wrap gap-3.5">
              {cosmetics.visible.map((item, i) => (
                <span
                  key={item.id}
                  className={`inline-flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3.5 py-2 shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-shadow)] ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-1'}`}
                  style={cardStyle}
                >
                  <ItemArt item={item} size={42} />
                  <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{item.name}</span>
                  {item.isEquipped && (
                    <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[1px] text-[#141118]">
                      ZAŁOŻONE
                    </span>
                  )}
                </span>
              ))}
            </div>
            {cosmetics.hidden > 0 && (
              <GGShowMore
                expanded={cosmetics.expanded}
                hidden={cosmetics.hidden}
                onToggle={cosmetics.toggle}
                controls="gg-owned-cosmetics"
                className="mt-3.5"
              />
            )}
          </section>
        )}

        {/* ── WISHLIST ────────────────────────────────────────────────── */}
        <GGPanel
          tilt="l"
          title="Lista życzeń"
          action={
            <GGChip tone="lime" className="shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              {profile.wishlist.length}
            </GGChip>
          }
          className="mb-7"
        >
          {profile.wishlist.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 px-4 py-8" style={cardStyle}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggArt('emptyBag')} alt="" aria-hidden draggable={false} className="w-[104px]" />
              <GGMeta>PUSTA LISTA</GGMeta>
            </div>
          ) : (
            <div className="flex flex-col gap-3 p-4" style={cardStyle}>
              <div id="gg-public-wishlist" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {wishlist.visible.map((item, i) => (
                  <div
                    key={item.id}
                    className={`flex flex-col items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-3.5 text-center shadow-[3px_4px_0_var(--gg-shadow)] ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'}`}
                    style={innerStyle}
                  >
                    <ItemArt item={item} size={72} />
                    <p className="m-0 line-clamp-2 font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{item.name}</p>
                    <span className={`flex items-center gap-1 ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
                      <GGCurrencyIcon kind={item.currency === 'coins' ? 'coins' : 'gems'} size={13} />
                      <GGNum className="text-[13px]">{item.price.toLocaleString('pl-PL')}</GGNum>
                    </span>
                    {/* Owning one yourself is a footnote, never a blocker — that
                        was the bug. What decides the button is `giftable`, which
                        the API computes from the RECIPIENT and the item. */}
                    {item.ownedByViewer && !isGuest && <GGMeta>MASZ TO TEŻ</GGMeta>}
                    {isGuest ? (
                      <GGMeta>ZALOGUJ SIĘ, ABY PODAROWAĆ</GGMeta>
                    ) : !isFriend ? (
                      <GGMeta>TYLKO DLA ZNAJOMYCH</GGMeta>
                    ) : item.giftable ? (
                      <button
                        type="button"
                        onClick={() => setGiftTarget(item)}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-1.5 font-display text-[11px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
                      >
                        <GGIcon group="fun" name="gift" size={14} />
                        Podaruj
                      </button>
                    ) : (
                      <GGMeta>{item.blockBadge ?? 'NIEDOSTĘPNE'}</GGMeta>
                    )}
                  </div>
                ))}
              </div>
              {wishlist.hidden > 0 && (
                <GGShowMore
                  expanded={wishlist.expanded}
                  hidden={wishlist.hidden}
                  onToggle={wishlist.toggle}
                  controls="gg-public-wishlist"
                />
              )}
            </div>
          )}
        </GGPanel>
      </div>

      {/* Report modal */}
      {showReport && (
        <GGModal
          title="Zgłoś użytkownika"
          onClose={() => setShowReport(false)}
          width={440}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowReport(false)}
                className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Anuluj
              </button>
              <GGButton onClick={submitReport} disabled={submittingReport} size="sm" className="text-sm">
                {submittingReport ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="flag" size={16} />}
                Zgłoś
              </GGButton>
            </>
          }
        >
          <div className="flex flex-col gap-4 p-5">
            <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
              Zgłaszasz: <span className="font-bold text-[var(--gg-ink)]">{profile.username}</span>
            </p>

            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">Powód</span>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-3 font-mono text-[13px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">Szczegóły (opcjonalnie)</span>
              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Opisz sytuację…"
                className="w-full resize-none border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-3 font-ui text-sm text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]"
              />
            </label>
          </div>
        </GGModal>
      )}

      {/* Gift flow — recipient is already known here, so it opens straight on
          the confirmation and finishes with the ceremony. */}
      {giftTarget && (
        <GiftFlowModal
          item={giftTarget}
          recipient={{
            id: profile.id,
            username: profile.username,
            displayName: profile.displayName || profile.username,
            avatarUrl: profile.avatarUrl,
            cosmetics: profile.cosmetics,
            wishlisted: true,
            giftable: giftTarget.giftable,
            blockReason: giftTarget.blockReason,
            blockBadge: giftTarget.blockBadge,
          }}
          onClose={() => setGiftTarget(null)}
          onGifted={(gift) =>
            // The item left their wishlist server-side; drop it here too so the
            // page agrees with the database without a full refetch.
            setProfile((p) =>
              p ? { ...p, wishlist: p.wishlist.filter((w) => w.id !== gift.item.id) } : p,
            )
          }
        />
      )}
    </div>
  )
}
