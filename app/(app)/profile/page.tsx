'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { getProfileTheme, themeInkVars } from '@/lib/profileThemes'
import { ggIcon } from '@/lib/ggAssets'
import { GGCurrencyIcon, GGMeta, GGNum, GGSectionHeading, GGSurface } from '@/components/gg'
import BoostBadge from '@/components/BoostBadge'
import BotEloCard from '@/features/versus/BotEloCard'
import { PlayerName, PlayerTag } from '@/components/player'
import { AvatarBannerHeader } from '@/features/profile/AvatarBannerHeader'
import { InventoryPanel } from '@/features/profile/InventoryPanel'
import { AboutMeCard } from '@/features/profile/AboutMeCard'
import { AccountSecuritySection } from '@/features/profile/AccountSecuritySection'
import { FriendsPanel } from '@/features/profile/FriendsPanel'
import { WishlistPanel } from '@/features/profile/WishlistPanel'
import { SocialStrip } from '@/features/profile/SocialStrip'
import { StreakCard } from '@/features/profile/StreakCard'
import { PassCard, PuzzleCard, VersusCard } from '@/features/profile/StatsCards'
import { Showcase } from '@/features/profile/Showcase'
import { BadgeShelf } from '@/components/badges'
import type { Profile } from '@/features/profile/types'

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null)

  useEffect(() => {
    fetch('/api/profile').then((r) => r.json()).then(setProfile)
  }, [])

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
  const social = profile.social ?? null
  const cardStyle = themed ? { backgroundColor: theme.cardBg } : undefined
  const innerStyle = themed ? { backgroundColor: theme.innerBg } : undefined
  const nf = (n: number) => n.toLocaleString('pl-PL')

  const xpBoostOn = !!profile.xpBoostActiveUntil && new Date(profile.xpBoostActiveUntil) > new Date()
  const coinsBoostOn = !!profile.coinsBoostActiveUntil && new Date(profile.coinsBoostActiveUntil) > new Date()

  const stats = [
    { icon: ggIcon('fun', 'dice'), value: nf(profile.gamesPlayed), label: 'GIER', tone: 'text-[var(--gg-ink)]', tilt: '-rotate-[0.7deg]' },
    { icon: ggIcon('fun', 'trophy'), value: nf(profile.wins), label: 'WYGRANE', tone: themed ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-yellow-ink)]', tilt: 'rotate-[0.5deg]' },
    { icon: ggIcon('fun', 'chart'), value: nf(profile.totalScore), label: 'ŁĄCZNY WYNIK', tone: themed ? 'text-[var(--gg-lime)]' : 'text-[var(--gg-lime-ink)] dark:text-[var(--gg-lime)]', tilt: '-rotate-[0.4deg]' },
    { icon: ggIcon('ui', 'lightning-bolt'), value: nf(profile.experience), label: 'ŁĄCZNE XP', tone: 'text-[var(--gg-link)] dark:text-[#B18FE0]', tilt: 'rotate-[0.6deg]' },
  ]

  return (
    // The bought font styles the nick only (PlayerName below), never the
    // whole page: it used to sit on this wrapper and restyle every label.
    <div className="min-h-screen">
      {/* Background layer — fixed so it covers the full viewport while scrolling */}
      {themed && (
        theme.animatedBgClass
          ? <div className={`fixed inset-0 ${theme.animatedBgClass}`} aria-hidden="true" />
          : <div className="fixed inset-0" style={theme.backgroundStyle} aria-hidden="true" />
      )}

      {/* A season theme with its own tone (light paper, dark board) sets the
          ink on the content above it; older themes return no overrides. */}
      <div className="relative z-[1] mx-auto max-w-[1100px] px-4 pb-24 pt-9" style={themed ? themeInkVars(theme) : undefined}>

        <AvatarBannerHeader profile={profile} setProfile={setProfile} theme={theme} themed={themed} />

        {/* ── IDENTITY ────────────────────────────────────────────────── */}
        <div className="mb-7 pl-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* The name wears the player's nickname style and font: inline on
                the name, so the h1's font-display class no longer wins. */}
            <h1
              className="m-0 min-w-0 max-w-full font-display text-[clamp(1.5rem,3.4vw,2.125rem)] uppercase leading-[1.15] tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              <PlayerName
                name={profile.displayName || profile.username}
                nameEffect={profile.cosmetics?.nameEffect}
                fontName={profile.cosmetics?.fontName ?? profile.equippedFont?.name}
              />
            </h1>
            {(profile.isAdmin || profile.isModerator) && (
              <span className={`inline-flex -rotate-1 items-center border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${profile.isAdmin ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-cyan)] text-[#141118]'}`}>
                {profile.isAdmin ? 'ADMIN' : 'MOD'}
              </span>
            )}
          </div>
          {profile.equippedTitle && (
            <PlayerTag
              className="mt-2"
              size="md"
              title={profile.cosmetics?.title ?? { name: profile.equippedTitle.name, icon: profile.equippedTitle.icon, effect: profile.equippedTitle.titleEffect ?? null }}
            />
          )}
          <GGMeta className="mt-2 truncate">@{profile.username} · {profile.email}</GGMeta>
          {social && <SocialStrip social={social} status={null} self className="mt-3.5" />}
        </div>

        {/* ── TWO-COLUMN BODY ─────────────────────────────────────────── */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">

          {/* ── MAIN COLUMN ───────────────────────────────────────────── */}
          <div className="flex min-w-0 flex-col gap-5">

            {/* XP + boosts */}
            <GGSurface tilt="l" style={cardStyle} className="p-4">
              <div className="mb-2 flex justify-between font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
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

            {social && (
              <>
                <Showcase
                  showcase={social.showcase}
                  editor={{ badges: social.badges, inventory: profile.inventory }}
                  onSaved={(showcase) => setProfile((p) => (p && p.social ? { ...p, social: { ...p.social, showcase } } : p))}
                  cardStyle={cardStyle}
                  className="mt-2"
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <StreakCard streak={social.streak} style={cardStyle} />
                  <VersusCard versus={social.versus} style={cardStyle} />
                  <PuzzleCard puzzles={social.puzzles} style={cardStyle} />
                  {social.pass && <PassCard pass={social.pass} self style={cardStyle} />}
                </div>

                <section>
                  <GGSectionHeading title="Odznaki" hint={`${social.badges.length} SZT.`} />
                  <BadgeShelf badges={social.badges} progress={social.badgeProgress} />
                </section>
              </>
            )}

            <InventoryPanel profile={profile} setProfile={setProfile} cardStyle={cardStyle} innerStyle={innerStyle} />

            <AboutMeCard profile={profile} setProfile={setProfile} cardStyle={cardStyle} />

            <AccountSecuritySection profile={profile} setProfile={setProfile} cardStyle={cardStyle} />
          </div>

          {/* ── ASIDE ─────────────────────────────────────────────────── */}
          <aside className="flex flex-col gap-5">

            {/* Coins + gems */}
            <div className="grid grid-cols-2 gap-3">
              <GGSurface style={cardStyle} className="-rotate-1 flex flex-col items-center gap-1 px-2.5 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="coins" size={28} />
                <GGNum className={`mt-0.5 text-[21px] ${themed ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-yellow-ink)]'}`}>{nf(profile.coins)}</GGNum>
                <GGMeta>MONETY</GGMeta>
              </GGSurface>
              <GGSurface style={cardStyle} className="rotate-1 flex flex-col items-center gap-1 px-2.5 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
                <GGCurrencyIcon kind="gems" size={26} />
                <GGNum className={`mt-0.5 text-[21px] ${themed ? 'text-[var(--gg-cyan)]' : 'text-[var(--gg-cyan-ink)]'}`}>{nf(profile.gems)}</GGNum>
                <GGMeta>GEMY</GGMeta>
              </GGSurface>
            </div>

            <FriendsPanel cardStyle={cardStyle} />

            <WishlistPanel cardStyle={cardStyle} />
          </aside>
        </div>
      </div>
    </div>
  )
}
