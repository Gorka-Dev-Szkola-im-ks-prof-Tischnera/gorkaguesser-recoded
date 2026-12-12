'use client'

import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName } from '@/components/player/PlayerName'
import { SearchBar } from '@/components/SearchBar'
import BoostBadge from '@/components/BoostBadge'
import NotificationBell from '@/features/notifications/NotificationBell'
import OnlineHudButton from '@/components/realtime/OnlineHudButton'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { ggArt, ggIcon, type GGArtKey } from '@/lib/ggAssets'
import { xpProgress } from '@/lib/levelUtils'
import { cn } from '@/lib/utils'
import { openShellSheet, useShellChrome } from './shellStore'

/* eslint-disable @next/next/no-img-element -- fixed-size design art from /public */

export interface GameHudProps {
  isAuthenticated: boolean
  username: string
  avatarUrl: string | null
  /** Equipped frame's effect key, drawn by the existing frame renderer. */
  frameEffect: string | null
  /** The name shown next to the avatar from xl up, in the player's own style. */
  displayName?: string | null
  /** Equipped nickname style (lib/nameStyles.ts) and font (lib/shopFonts.ts). */
  nameEffect?: string | null
  fontName?: string | null
  /** Server values; the live ones come from AppStateProvider when it is above. */
  coins: number
  gems: number
  level: number
  /** XP inside the current level (`User.experience`). The ring is drawn from
      the live level and experience together, so the two never disagree. */
  experience: number
  streak?: number
  unreadCount: number
  isAdmin?: boolean
  isModerator?: boolean
  /** The live season's label from the database ("Sezon „Plan lekcji”"); no chip when absent. */
  seasonLabel?: string | null
}

/**
 * The top HUD: who you are and what you have, like the strip across the top
 * of a game's main menu.
 *
 *   [avatar + level ring] [coins | gems] [streak]  ·····  [● N] [bell] [gear] [menu]
 *
 * Phone first: at 360 px the whole row fits with every control 44 px square
 * (the wallet stacks coins over gems below `sm`, the online control shows
 * only its dot and number below `sm`, and below 420 px the row's gaps and
 * side padding shrink: `.gg-hud-row` in shell.css). From `lg` the logo,
 * season chip, nick, boost badge and search join in.
 *
 * `● N` (components/realtime/OnlineHudButton.tsx) is the online count and the
 * way into the "Online" sheet. It renders nothing for a guest or while the
 * realtime socket is down, so the row never shows a stale number.
 *
 * The bar is `sticky`, 56 px tall plus a 4 px rule (the same 3.5rem the versus
 * screens subtract), and pads itself by `safe-area-inset-top`. It must never
 * get a transform/filter: NotificationBell renders a `position: fixed` panel
 * from inside it on phones. Only the leaves (chips, icons) tilt.
 *
 * `data-gg-fly-target` = coins / gems / xp are the landing spots for reward
 * pips (features/rewards/flyToTarget.ts). Unlike the old navbar pills they
 * are visible at every width.
 *
 * A screen hides it with `<HideShellChrome hud />`.
 */
export default function GameHud(props: GameHudProps) {
  const { hud } = useShellChrome()
  const app = useAppStateOptional()
  const coins = app ? app.coins : props.coins
  const gems = app ? app.gems : props.gems
  const level = app ? app.level : props.level
  const experience = app ? app.experience : props.experience
  const xpPct = xpProgress(level, experience).pct
  const streak = app ? app.streak : (props.streak ?? 0)

  return (
    <header className="gg-hud" hidden={!hud}>
      <div className="gg-hud-row mx-auto flex h-14 max-w-7xl items-center gap-1 px-2 sm:gap-2 sm:px-4">
        {/* Logo: guests always, players from lg (the avatar is their anchor). */}
        <Link
          href="/home"
          aria-label={props.seasonLabel ? `GórkaGuesser, menu główne, ${props.seasonLabel}` : 'GórkaGuesser, menu główne'}
          className={cn('flex flex-none items-center gap-2 no-underline', props.isAuthenticated && 'hidden lg:flex')}
        >
          <img src={ggArt('logo')} alt="" aria-hidden draggable={false} className="hidden h-10 w-auto -rotate-2 lg:block" />
          <img
            src={ggIcon('logo', 'gorka-guesser-logo')}
            alt=""
            aria-hidden
            draggable={false}
            className="h-10 w-auto -rotate-3 lg:hidden"
          />
          {props.seasonLabel && (
            <span className="hidden rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] xl:inline">
              {props.seasonLabel}
            </span>
          )}
        </Link>

        {props.isAuthenticated ? (
          <>
            <AvatarBlock
              username={props.username}
              avatarUrl={props.avatarUrl}
              frameEffect={props.frameEffect}
              displayName={props.displayName || props.username}
              nameEffect={props.nameEffect ?? null}
              fontName={props.fontName ?? null}
              level={level}
              xpPct={xpPct}
            />
            <Wallet coins={coins} gems={gems} />
            <Streak streak={streak} />
            <BoostBadge compact className="hidden lg:inline-flex" />
          </>
        ) : (
          <span className="hidden font-hand text-[20px] leading-none text-[var(--gg-muted)] sm:inline">
            grasz jako gość
          </span>
        )}

        <span className="min-w-0 flex-1" />

        {props.isAuthenticated ? (
          <>
            <div className="hidden lg:block">
              <SearchBar variant="navbar" />
            </div>
            <OnlineHudButton />
            <div className="gg-hud-bell">
              <NotificationBell initialUnreadCount={props.unreadCount} />
            </div>
          </>
        ) : (
          <Link
            href="/login"
            className="gg-press inline-flex min-h-11 flex-none -rotate-1 items-center gap-1.5 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 font-display text-[13px] uppercase tracking-[1px] text-white no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            <img src={ggIcon('object', 'key')} alt="" aria-hidden draggable={false} className="w-5" />
            Zaloguj
          </Link>
        )}

        <HudButton label="Ustawienia" icon={ggIcon('ui', 'gear')} onClick={() => openShellSheet('settings')} />
        <HudButton label="Więcej" onClick={() => openShellSheet('more')} burger />
      </div>
    </header>
  )
}

/* ── Pieces ─────────────────────────────────────────────────────────────── */

function AvatarBlock({
  username,
  avatarUrl,
  frameEffect,
  displayName,
  nameEffect,
  fontName,
  level,
  xpPct,
}: {
  username: string
  avatarUrl: string | null
  frameEffect: string | null
  displayName: string
  nameEffect: string | null
  fontName: string | null
  level: number
  xpPct: number
}) {
  const pct = Math.max(0, Math.min(100, Math.round(xpPct)))
  return (
    <Link
      href="/profile"
      // The name starts with what is on screen (the ring's level, then the
      // name on wide screens), so a voice user can say what they see.
      aria-label={`${level} ${displayName}: twój profil, poziom ${level}, ${pct}% do następnego`}
      className="gg-hud-avatar group flex flex-none items-center gap-2 no-underline"
    >
      <span className="relative flex h-11 w-11 flex-none items-center justify-center">
        {/* The frame is a bought cosmetic: drawn exactly as the renderer draws
            it, no tilt or recolour from here. The hover wiggle is on the box. */}
        <span className="gg-hud-avatar-art">
          <UserAvatar avatarUrl={avatarUrl} username={username} size={34} frameEffect={frameEffect} />
        </span>
        <span
          data-gg-fly-target="xp"
          className="gg-level-ring"
          style={{ ['--gg-xp' as string]: `${pct}%` }}
          aria-hidden
        >
          <span className="gg-level-ring-num">{level}</span>
        </span>
      </span>
      <span className="hidden max-w-[9rem] min-w-0 font-ui text-[14px] font-bold text-[var(--gg-ink)] xl:block" aria-hidden>
        <PlayerName name={displayName} nameEffect={nameEffect} fontName={fontName} />
      </span>
    </Link>
  )
}

/** Thousands with a thin space; past 99 999 it shortens so the row still fits. */
function short(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} mln`
  if (n >= 100_000) return `${Math.floor(n / 1000)}k`
  return n.toLocaleString('pl-PL')
}

function Wallet({ coins, gems }: { coins: number; gems: number }) {
  return (
    <Link
      href="/earn"
      aria-label={`${short(coins)} monet, ${short(gems)} gemów: zdobywaj więcej`}
      className="gg-wallet flex min-h-11 flex-none items-center no-underline"
    >
      <span className="gg-wallet-pill">
        <span data-gg-fly-target="coins" className="gg-wallet-half bg-[var(--gg-yellow)]">
          <img src={ggArt('coin')} alt="" aria-hidden draggable={false} className="w-[18px]" />
          <span className="font-num text-[14px] leading-none tabular-nums">{short(coins)}</span>
        </span>
        <span data-gg-fly-target="gems" className="gg-wallet-half bg-[var(--gg-cyan)]">
          <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-4" />
          <span className="font-num text-[14px] leading-none tabular-nums">{short(gems)}</span>
        </span>
      </span>
    </Link>
  )
}

/** The flame gets hotter the longer the run, same tiers as StreakPill. */
function streakArt(streak: number): GGArtKey {
  if (streak <= 0) return 'streakFlameOut'
  if (streak >= 30) return 'streakFlameBlue'
  if (streak >= 7) return 'streakFlameBig'
  return 'streakFlameSmall'
}

function Streak({ streak }: { streak: number }) {
  return (
    <Link
      href="/level-rewards"
      aria-label={streak > 0 ? `Seria: ${streak} dni z rzędu` : 'Seria: zagraj dziś, żeby ją zacząć'}
      className="flex min-h-11 flex-none items-center no-underline"
    >
      <span
        className={cn(
          'flex h-8 items-center gap-1 rounded-[4px] border-2 border-[var(--gg-edge)] px-1.5 shadow-[2px_2px_0_var(--gg-shadow)] -rotate-2',
          streak > 0 ? 'bg-[var(--gg-orange)]' : 'bg-[var(--gg-track)]',
        )}
      >
        <img src={ggArt(streakArt(streak))} alt="" aria-hidden draggable={false} className="w-4" />
        <span className={cn('font-num text-[14px] leading-none', streak > 0 ? 'text-[#141118]' : 'text-[var(--gg-muted)]')}>
          {streak}
        </span>
      </span>
    </Link>
  )
}

function HudButton({
  label,
  icon,
  onClick,
  burger = false,
}: {
  label: string
  icon?: string
  onClick: () => void
  burger?: boolean
}) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="gg-hud-btn group">
      <span className="gg-hud-btn-face">
        {burger ? (
          <span aria-hidden className="gg-burger">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <img src={icon} alt="" aria-hidden draggable={false} className="w-6" />
        )}
      </span>
    </button>
  )
}
