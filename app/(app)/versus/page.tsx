'use client'

import React, { useEffect, useRef, useState } from 'react'
import { type Socket } from 'socket.io-client'
import { useSession } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import { FLOOR_MAP_IMAGES } from '@/lib/constants'
import type { Floor, Building } from '@/lib/constants'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'
import { ggArt, ggBotAvatar, ggIcon, ggSvg } from '@/lib/ggAssets'
import { GGGrain, GGModal, GGSticker, GGVideoTexture } from '@/components/gg'
import { getVersusSocket, leaveVersusRoom } from '@/features/versus/versusSocket'
import type { PlayerFinalResult, ServerToClientEvents, VersusPlayer } from '@/lib/versusTypes'
import BotPicker from '@/features/versus/BotPicker'
import { getBot } from '@/lib/bots/roster'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

/** Design icon art standing in for the old lucide modifier glyphs. */
const MODIFIER_ICON_SRC: Record<string, string> = {
  Grid2x2:        ggIcon('fun', 'puzzle'),
  Contrast:       ggIcon('nature', 'moon'),
  CloudFog:       ggIcon('nature', 'cloud'),
  Crop:           ggIcon('object', 'scissors'),
  ZoomIn:         ggSvg('magnifying-glass'),
  FlipHorizontal: ggIcon('ui', 'refresh'),
  SunMoon:        ggIcon('nature', 'sun'),
  Crosshair:      ggArt('crosshair'),
}

function ModIcon({ icon, size = 14, ink = false }: { icon?: string; size?: number; ink?: boolean }) {
  const src = icon ? MODIFIER_ICON_SRC[icon] : undefined
  if (!src) return null
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      width={size}
      height={size}
      className={ink ? 'gg-inkart inline-block flex-none object-contain' : 'inline-block flex-none object-contain'}
      style={{ width: size, height: size }}
    />
  )
}

const MAP_THUMBNAIL_SRC = FLOOR_MAP_IMAGES['WF-1'][1] ?? '/maps/gg_floor_1.png'

// ── Design tokens used inline ─────────────────────────────────────────────────

const PINK = '#FF3D9A'
const YELLOW = '#FFD02E'
const LIME = '#8FD41F'
const CYAN = '#22C9E0'
const PURPLE = '#7B2FF2'
const ORANGE = '#FF6B1A'

/** The die-cut card: hard edge, cream halo, hard offset shadow. */
const CARD = 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
/** Same, on the ink surfaces where the shadow has to be its own black. */
const PLATE = 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]'
const SKETCH = 'border-[3px] border-dashed border-[var(--gg-sketch)]'
/** Loud pink primary. */
const SOLID_BTN = 'cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] font-display uppercase tracking-[1px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_6px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'
const GHOST_BTN = 'cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
const TAPE = 'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'
const PINK_TEXT_SHADOW = { textShadow: '1px 1px 0 var(--gg-pink-deep)' } as const

// ── Types ──────────────────────────────────────────────────────────────────────

/**
 * A player in the room IS the server's broadcast shape.
 *
 * This was a hand-copied interface, and it had already drifted: it was missing
 * `disconnected`, `isBot` and `botKey`, so the page could not tell a bot from a
 * person and offered to kick one. Aliasing the shared contract is what stops
 * that happening a third time — `PodiumEntry` below has the same story.
 */
type Player = VersusPlayer

interface RoomSettings {
  gamemode: 'standard' | 'health_loss' | 'best_score'
  restriction: 'none' | 'no_zoom' | 'no_move' | 'no_move_no_zoom'
  maxPlayers: number
  rounds: number
  timePerRound: number
  modifiers: ModifierKey[]
  guessStress?: boolean
  guessStressPercent?: number
}

interface RoomState {
  code: string
  players: Player[]
  status: 'lobby' | 'playing' | 'results'
  currentRound: number
  totalRounds: number
  hostUsername: string
  settings: RoomSettings
  countdownEndsAt?: number
}

interface PlayerRoundResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  score: number
  distance: number | null
  wrongFloor: boolean
  totalScore: number
  hp: number
  eliminated: boolean
  guessX?: number
  guessY?: number
  guessFloor?: number
}

/**
 * The podium row IS the server's final result. This used to be a hand-copied
 * interface that omitted `xpFromBoost` / `coinsFromBoost`, so the server
 * computed the boost split, put it on the wire, and the podium threw it away.
 * Aliasing the shared contract is what stops that drifting again.
 */
type PodiumEntry = PlayerFinalResult

/** What `bot_match:settled` reports back after a match against a roster bot. */
interface BotSettlement {
  result: 'win' | 'loss' | 'draw' | 'forfeit'
  eloBefore: number
  eloAfter: number
  eloDelta: number
  coinsEarned: number
  xpEarned: number
  /** False once the daily paid-match cap is hit — the rating still moved. */
  paid: boolean
}

interface ChatMsg {
  username: string
  text: string
  timestamp: number
  isSystem?: boolean
}

type Phase = 'browser' | 'quick-match' | 'lobby' | 'playing' | 'round-results' | 'finished'

// ── Helpers ───────────────────────────────────────────────────────────────────

function scoreColor(score: number) {
  if (score >= 400) return LIME
  if (score >= 200) return YELLOW
  return PINK
}

function hpColor(hp: number) {
  if (hp > 1000) return LIME
  if (hp > 500) return ORANGE
  return PINK
}

function formatTime(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return m > 0 ? `${m}:${sec.toString().padStart(2, '0')}` : `${sec}s`
}

// ── Post-round read-only map with all guess pins ──────────────────────────────

const PLAYER_COLORS = [PINK, CYAN, YELLOW, LIME, PURPLE, ORANGE, '#B18FE0', '#9C0055']

function RoundResultsMap({
  results,
  panorama,
  selfUsername,
}: {
  results: PlayerRoundResult[]
  panorama: { floor: number; x: number; y: number }
  selfUsername: string
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const imgRef = React.useRef<HTMLImageElement>(null)
  const [activeFloor, setActiveFloor] = React.useState<Floor>(panorama.floor as Floor)
  const [zoom, setZoom] = React.useState(1)
  const [pan, setPan] = React.useState({ x: 0, y: 0 })

  const initView = React.useCallback(() => {
    const c = containerRef.current
    const img = imgRef.current
    if (!c || !img || !img.naturalWidth) return
    const scale = Math.min(c.clientWidth / img.naturalWidth, c.clientHeight / img.naturalHeight, 1)
    setPan({ x: (c.clientWidth - img.naturalWidth * scale) / 2, y: (c.clientHeight - img.naturalHeight * scale) / 2 })
    setZoom(scale)
  }, [])

  const dragRef = React.useRef({ active: false, startX: 0, startY: 0, panX: 0, panY: 0 })
  const movedRef = React.useRef(false)

  const handleWheel = React.useCallback((e: WheelEvent) => {
    e.preventDefault()
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const factor = e.deltaY > 0 ? 0.85 : 1.18
    setZoom((prevZoom: number) => {
      const nz = Math.max(0.1, Math.min(5, prevZoom * factor))
      setPan((prevPan: { x: number; y: number }) => ({
        x: mouseX - (mouseX - prevPan.x) * (nz / prevZoom),
        y: mouseY - (mouseY - prevPan.y) * (nz / prevZoom),
      }))
      return nz
    })
  }, [])

  React.useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  function toScreen(nx: number, ny: number) {
    return { x: nx * zoom + pan.x, y: ny * zoom + pan.y }
  }

  const imgSrc = `/maps/gg_floor_${activeFloor}.png`
  const correctScreen = toScreen(panorama.x, panorama.y)

  const guessesOnFloor = results.filter((r) => r.guessFloor === activeFloor && r.guessX !== undefined && r.guessY !== undefined)

  return (
    <div className={`gg-graph flex h-full flex-col overflow-hidden ${CARD}`}>
      {/* Floor tabs */}
      <div className="flex shrink-0 gap-1 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] p-1.5">
        {[1, 2, 3, 4, 5].map((f) => (
          <button
            key={f}
            onClick={() => setActiveFloor(f as Floor)}
            className={`flex-1 cursor-pointer py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-colors duration-150 ${
              activeFloor === f
                ? 'border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.45)]'
                : 'border-2 border-dashed border-[#5E4F7C] text-[#C2B2D8] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
            }`}
          >
            P{f}
            {f === panorama.floor && <span className="ml-1 text-[9px]">★</span>}
          </button>
        ))}
      </div>

      {/* Map */}
      <div
        ref={containerRef}
        className="relative overflow-hidden flex-1"
        style={{ minHeight: 0, touchAction: 'none' }}
        onPointerDown={(e) => {
          dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y }
          movedRef.current = false
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return
          const dx = e.clientX - dragRef.current.startX
          const dy = e.clientY - dragRef.current.startY
          if (!movedRef.current && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) movedRef.current = true
          if (movedRef.current) setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy })
        }}
        onPointerUp={() => { dragRef.current.active = false }}
      >
        <img
          ref={imgRef}
          key={activeFloor}
          src={imgSrc}
          alt={`Piętro ${activeFloor}`}
          draggable={false}
          className="absolute top-0 left-0 pointer-events-none"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0', imageRendering: 'crisp-edges', maxWidth: 'none' }}
          onLoad={initView}
        />

        {/* SVG lines from each guess to correct location */}
        {activeFloor === panorama.floor && (
          <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%" style={{ zIndex: 10 }}>
            {guessesOnFloor.map((r, i) => {
              const gs = toScreen(r.guessX!, r.guessY!)
              return (
                <line key={r.username}
                  x1={gs.x} y1={gs.y} x2={correctScreen.x} y2={correctScreen.y}
                  stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]} strokeWidth="3" strokeDasharray="7,5" opacity="0.85"
                />
              )
            })}
          </svg>
        )}

        {/* Correct location pin */}
        {activeFloor === panorama.floor && (
          <div className="pointer-events-none absolute" style={{ left: correctScreen.x, top: correctScreen.y, transform: 'translate(-50%, -100%)', zIndex: 22 }}>
            <img
              src={ggArt('pinTarget')}
              alt=""
              aria-hidden
              draggable={false}
              className="w-[48px] max-w-none"
              style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
            />
            <span
              className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-px font-mono text-[9px] font-bold text-[#141118]"
            >
              CEL
            </span>
          </div>
        )}

        {/* Player guess pins */}
        {guessesOnFloor.map((r, i) => {
          const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
          const gs = toScreen(r.guessX!, r.guessY!)
          const mine = r.username === selfUsername
          return (
            <div key={r.username} className="pointer-events-none absolute" style={{ left: gs.x, top: gs.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}>
              <img
                src={ggArt(mine ? 'pinYou' : 'pinRival')}
                alt=""
                aria-hidden
                draggable={false}
                className="w-[34px] max-w-none"
                style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
              />
              <span
                className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[9px] font-bold"
                style={{ background: color, color: '#141118' }}
              >
                {r.displayName || r.username}
              </span>
            </div>
          )
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2">
        <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>Cel</span>
        {results.filter((r) => r.guessX !== undefined).map((r, i) => (
          <span
            key={r.username}
            className={TAPE}
            style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length], color: '#141118' }}
          >
            {r.displayName || r.username}
          </span>
        ))}
      </div>
    </div>
  )
}

// ── Decorative Background ─────────────────────────────────────────────────────

function ArenaGridBG() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0"
      style={{
        backgroundImage: `
          linear-gradient(var(--gg-grid) 1px, transparent 1px),
          linear-gradient(90deg, var(--gg-grid) 1px, transparent 1px)
        `,
        backgroundSize: '26px 26px',
      }}
    />
  )
}

// ── VS Divider ────────────────────────────────────────────────────────────────

function VsDivider() {
  return (
    <div className="flex shrink-0 select-none flex-col items-center gap-2">
      <span aria-hidden className="w-[3px] flex-1 bg-[var(--gg-rule)]" />
      <img
        src={ggArt('vs')}
        alt="kontra"
        draggable={false}
        className="w-[92px] max-w-none"
        style={{ filter: 'drop-shadow(5px 6px 0 var(--gg-shadow))', animation: 'ggfloat 4s ease-in-out infinite' }}
      />
      <span aria-hidden className="w-[3px] flex-1 bg-[var(--gg-rule)]" />
    </div>
  )
}

// ── HP Bar ────────────────────────────────────────────────────────────────────

function HpBar({ hp, max = 2000 }: { hp: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100))
  const color = hpColor(hp)
  return (
    <div className="flex w-full items-center gap-1.5">
      <span className="relative h-2 flex-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
        <span
          className="absolute inset-y-px left-px transition-[width] duration-500"
          style={{ width: `calc(${pct}% - 2px)`, background: color }}
        />
      </span>
      <span className="font-num text-[11px] leading-none tabular-nums" style={{ color }}>{hp}</span>
    </div>
  )
}

// ── Context Menu ──────────────────────────────────────────────────────────────

interface ContextMenuProps {
  isHost: boolean
  isAdminOrMod: boolean
  isMuted: boolean
  onKick?: () => void
  onGlobalMute?: () => void
  onLocalMute: () => void
  onBan?: () => void
  onClose: () => void
}

function ContextMenu({ isHost, isAdminOrMod, isMuted, onKick, onGlobalMute, onLocalMute, onBan, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [onClose])

  return (
    <div
      ref={ref}
      className={`absolute right-0 top-8 z-50 min-w-[176px] overflow-hidden ${CARD}`}
    >
      {isHost && onKick && (
        <button
          onClick={() => { onKick(); onClose() }}
          className="flex w-full cursor-pointer items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-colors hover:bg-[var(--gg-pink)] hover:text-white"
        >
          <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-5" />
          Wyrzuć
        </button>
      )}
      {isHost && onGlobalMute && (
        <button
          onClick={() => { onGlobalMute(); onClose() }}
          className="flex w-full cursor-pointer items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors hover:bg-[var(--gg-yellow)] hover:text-[#141118]"
        >
          <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-5" />
          Wycisz (globalnie)
        </button>
      )}
      {isAdminOrMod && onBan && (
        <button
          onClick={() => { onBan(); onClose() }}
          className="flex w-full cursor-pointer items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-colors hover:bg-[var(--gg-pink)] hover:text-white"
        >
          <img src={ggIcon('ui', 'shield')} alt="" aria-hidden draggable={false} className="w-5" />
          Ban
        </button>
      )}
      <button
        onClick={() => { onLocalMute(); onClose() }}
        className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:bg-[var(--gg-track)] hover:text-[var(--gg-ink)]"
      >
        <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-5" />
        {isMuted ? 'Odcisz dla siebie' : 'Wycisz dla siebie'}
      </button>
    </div>
  )
}

// ── Player Lobby Card ─────────────────────────────────────────────────────────

interface PlayerLobbyCardProps {
  player: Player | null
  isCurrentUser: boolean
  isHost: boolean
  playerIsHost?: boolean
  isAdminOrMod: boolean
  isMuted: boolean
  showHp: boolean
  openMenuFor: string | null
  setOpenMenuFor: (u: string | null) => void
  onKick?: () => void
  onGlobalMute?: () => void
  onLocalMute?: () => void
  onBan?: () => void
  emptyLabel?: string
  index?: number
}

function PlayerLobbyCard({
  player, isCurrentUser, isHost, playerIsHost, isAdminOrMod, isMuted, showHp,
  openMenuFor, setOpenMenuFor, onKick, onGlobalMute, onLocalMute, onBan,
  emptyLabel = 'wolny slot',
  index = 0,
}: PlayerLobbyCardProps) {
  const tilt = index % 2 === 0 ? '-rotate-[0.6deg]' : 'rotate-[0.5deg]'

  if (!player) {
    return (
      <div
        className={`flex min-h-[212px] flex-col items-center justify-center gap-2 px-3 py-5 text-center opacity-70 ${SKETCH}`}
      >
        <span className="font-hand text-[22px] leading-none text-[var(--gg-meta)]">{emptyLabel}</span>
        <span className="gg-meta">Czekamy na gracza</span>
      </div>
    )
  }

  const isReady = !player.eliminated && player.ready
  const isElim = player.eliminated

  const menuOpen = openMenuFor === player.username
  const canShowMenu = !isCurrentUser && (isHost || isAdminOrMod || !!onLocalMute)

  return (
    <div
      className={`relative flex min-h-[212px] flex-col items-center justify-center gap-2.5 rounded-[4px] border-[3px] bg-[var(--gg-card)] px-3 py-5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${tilt}`}
      style={{
        borderColor: isCurrentUser ? PINK : 'var(--gg-edge)',
        opacity: isElim ? 0.6 : 1,
      }}
    >
      {/* Host hat */}
      {playerIsHost && (
        <img
          src={ggIcon('object', 'hat')}
          alt="Host pokoju"
          title="Host pokoju"
          draggable={false}
          className="absolute -top-6 right-[-14px] w-14 max-w-none rotate-[14deg]"
          style={{ filter: 'drop-shadow(2px 3px 0 var(--gg-shadow))' }}
        />
      )}

      {/* Player menu */}
      {canShowMenu && (
        <div className="absolute right-2 top-1.5">
          <button
            onClick={() => setOpenMenuFor(menuOpen ? null : player.username)}
            aria-label={`Menu gracza ${player.displayName || player.username}`}
            className="cursor-pointer border-0 bg-transparent px-1 font-mono text-[15px] font-bold leading-none text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
          >
            ⋮
          </button>
          {menuOpen && (
            <ContextMenu
              isHost={isHost}
              isAdminOrMod={isAdminOrMod}
              isMuted={isMuted}
              onKick={onKick}
              onGlobalMute={onGlobalMute}
              onLocalMute={onLocalMute ?? (() => {})}
              onBan={onBan}
              onClose={() => setOpenMenuFor(null)}
            />
          )}
        </div>
      )}

      {/* Avatar */}
      <div className="relative shrink-0" style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}>
        <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={78} />
        {isElim && (
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center rounded-full font-mono text-xl font-bold text-[var(--gg-pink)]"
            style={{ background: 'rgb(0 0 0 / 0.6)' }}
          >
            ×
          </span>
        )}
      </div>

      {/* Nick */}
      <span className="max-w-full truncate font-ui text-[15px] font-bold text-[var(--gg-ink)]">
        {player.displayName || player.username}
      </span>
      <span className="gg-meta">
        {isCurrentUser ? 'TY' : 'GRACZ'}
        {player.title ? ` · ${player.title}` : ''}
        {playerIsHost ? ' · HOST' : ''}
      </span>

      {/* State chip */}
      <span
        className={
          isElim
            ? `${TAPE} -rotate-2 bg-[var(--gg-pink)] text-white`
            : isReady
              ? `${TAPE} -rotate-2 bg-[var(--gg-lime)] text-[#141118]`
              : 'inline-flex items-center border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]'
        }
      >
        {isElim ? 'Wyeliminowany' : isReady ? 'Gotowy' : 'Czeka…'}
      </span>

      {showHp && !isElim && (
        <div className="w-full max-w-[120px]">
          <HpBar hp={player.hp} />
        </div>
      )}
      {isMuted && (
        <span className="gg-meta flex items-center gap-1">
          <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-4" />
          Wyciszony
        </span>
      )}
    </div>
  )
}

// ── Slider ────────────────────────────────────────────────────────────────────

function SettingSlider({
  label, min, max, value, step = 1, onChange, format,
}: {
  label: string
  min: number
  max: number
  value: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="gg-meta">{label}</label>
        <span className="font-num text-base text-[var(--gg-ink)]">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider-thumb h-3.5 w-full cursor-pointer appearance-none border-2 border-[var(--gg-edge)] outline-none"
        style={{
          background: `linear-gradient(to right, ${PINK} ${pct}%, var(--gg-track) ${pct}%)`,
        }}
      />
    </div>
  )
}

/** Square pink slider thumb with the hard black edge — the design's handle. */
const SLIDER_CSS = `.slider-thumb::-webkit-slider-thumb{appearance:none;width:16px;height:20px;background:${PINK};cursor:pointer;border:3px solid #141118;box-shadow:2px 2px 0 rgba(0,0,0,.35);}.slider-thumb::-moz-range-thumb{width:16px;height:20px;border-radius:0;background:${PINK};cursor:pointer;border:3px solid #141118;}`

// ── Game Mode Button ──────────────────────────────────────────────────────────

const GAMEMODE_META = {
  standard: { label: 'Klasyk', icon: ggIcon('fun', 'target'), desc: 'Suma punktów', color: CYAN },
  health_loss: { label: 'Utrata HP', icon: ggArt('pixelHeart'), desc: 'Strać HP za błędy', color: YELLOW, gemBonus: 25 },
  best_score: { label: 'Najlepszy wynik', icon: ggIcon('fun', 'trophy'), desc: 'Eliminacja po rundzie', color: LIME, gemBonus: 20 },
} as const

const RESTRICTION_META = {
  none:            { label: 'Brak',      desc: 'Pełna swoboda',       color: 'var(--gg-track)', ink: 'var(--gg-ink)', gemBonus: 0  },
  no_zoom:         { label: 'Bez zoomu', desc: 'Brak scrollowania',   color: CYAN,   ink: '#141118', gemBonus: 20 },
  no_move:         { label: 'Bez ruchu', desc: 'Brak obrotu kamery',  color: PURPLE, ink: '#ffffff', gemBonus: 25 },
  no_move_no_zoom: { label: 'Hardcore',  desc: 'Brak ruchu i zoomu',  color: PINK,   ink: '#ffffff', gemBonus: 50 },
} as const

/** Solid colour block when picked, dashed outline when not — the design's selector voice. */
function pickClass(active: boolean, extra = '') {
  return active
    ? `cursor-pointer border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-edge)] -rotate-[0.8deg] transition-transform duration-150 ${extra}`
    : `cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] ${extra}`
}

// ── Room Card ─────────────────────────────────────────────────────────────────

interface RoomInfo {
  code: string
  name: string
  hostUsername?: string
  maxPlayers: number
  currentPlayers: number
  isPrivate: boolean
  status: 'waiting' | 'playing' | 'finished'
  gamemode: string
  players: { username: string; avatarUrl?: string | null }[]
}

function RoomCard({ room, onJoin, index = 0 }: { room: RoomInfo; onJoin: (code: string) => void; index?: number }) {
  const waiting = room.status === 'waiting'
  const playing = room.status === 'playing'
  const isFull = room.currentPlayers >= room.maxPlayers
  const meta = GAMEMODE_META[room.gamemode as keyof typeof GAMEMODE_META] ?? GAMEMODE_META.standard
  const tilt = index % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.4deg]'

  return (
    <div className={`mb-4 flex flex-wrap items-center gap-4 px-4 py-3.5 ${CARD} ${tilt}`}>
      <img
        src={meta.icon}
        alt=""
        aria-hidden
        draggable={false}
        className="w-14 max-w-none flex-none"
        style={{ filter: 'drop-shadow(3px 4px 0 var(--gg-shadow))' }}
      />

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-ui text-base font-bold text-[var(--gg-ink)]">
            {room.name || `Pokój ${room.code}`}
          </span>
          <span
            className={`${TAPE} -rotate-1`}
            style={{ background: meta.color, color: meta.color === YELLOW || meta.color === LIME || meta.color === CYAN ? '#141118' : '#ffffff' }}
          >
            {meta.label}
          </span>
          {room.isPrivate && (
            <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
              <img src={ggIcon('object', 'lock')} alt="" aria-hidden draggable={false} className="w-4" />
              Prywatny
            </span>
          )}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-2">
          <span className="gg-meta">Kod {room.code}</span>
          <span
            className="border-2 border-[var(--gg-edge)] px-2 py-px font-mono text-[9px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]"
            style={{
              background: waiting ? LIME : playing ? YELLOW : 'var(--gg-track)',
              color: waiting || playing ? '#141118' : 'var(--gg-muted)',
            }}
          >
            {waiting ? 'Czeka' : playing ? 'W grze' : 'Skończona'}
          </span>
        </span>
      </span>

      <span className="flex flex-none -space-x-2">
        {room.players.slice(0, 5).map((p, i) => (
          <span key={i} className="shrink-0 rounded-full border-2 border-[var(--gg-edge)]">
            <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={34} />
          </span>
        ))}
        {room.currentPlayers > 5 && (
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] font-num text-[11px] text-[var(--gg-ink)]">
            +{room.currentPlayers - 5}
          </span>
        )}
      </span>

      <span className="inline-flex flex-none items-center gap-1.5 font-num text-[15px] text-[var(--gg-ink)]">
        <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-[18px]" />
        {room.currentPlayers}/{room.maxPlayers}
      </span>

      <button
        disabled={isFull || !waiting}
        onClick={() => onJoin(room.code)}
        className="flex-none cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] px-5 py-2 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Dołącz
      </button>
    </div>
  )
}

// ── Create Room Modal ─────────────────────────────────────────────────────────

interface CreateRoomModalProps {
  onClose: () => void
  onCreate: (opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; restriction: string; rounds: number; timePerRound: number; modifiers: ModifierKey[]; guessStress: boolean; guessStressPercent: number }) => void
  submitLabel?: string
  title?: string
}

function CreateRoomModal({ onClose, onCreate, submitLabel = 'Stwórz pokój', title = 'Stwórz pokój' }: CreateRoomModalProps) {
  const [name, setName] = useState('')
  const [maxPlayers, setMaxPlayers] = useState(10)
  // TODO: re-enable ad-gated slot unlock when rewarded ads are live
  // const [slotUnlocked, setSlotUnlocked] = useState(false)
  // const [showSlotAdModal, setShowSlotAdModal] = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)
  const [gamemode, setGamemode] = useState<keyof typeof GAMEMODE_META>('standard')
  const [restriction, setRestriction] = useState<keyof typeof RESTRICTION_META>('none')
  const [rounds, setRounds] = useState(5)
  const [time, setTime] = useState(60)
  const [modifiers, setModifiers] = useState<ModifierKey[]>([])
  const [guessStress, setGuessStress] = useState(false)
  const [guessStressPercent, setGuessStressPercent] = useState(25)

  function toggleModifier(key: ModifierKey) {
    setModifiers((prev) => prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key])
  }

  return (
    <GGModal
      title={title}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button
            onClick={onClose}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <button
            onClick={() => onCreate({ name: name || 'Pokój', maxPlayers, isPrivate, gamemode, restriction, rounds, timePerRound: time, modifiers, guessStress, guessStressPercent })}
            className={`${SOLID_BTN} -rotate-1 px-7 py-3 text-[17px] tracking-[1.5px]`}
            style={PINK_TEXT_SHADOW}
          >
            {submitLabel}
          </button>
        </>
      }
    >
      <style>{SLIDER_CSS}</style>
      <div className="flex flex-col gap-5 p-5">
          {/* Room name */}
          <div>
            <span className="gg-meta mb-2 block">Nazwa pokoju</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              aria-label="Nazwa pokoju"
              placeholder="Górka ze znajomymi"
              className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-ui text-[15px] font-bold text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
            />
          </div>

          {/* Max players slider */}
          <SettingSlider
            label="Gracze"
            min={2}
            max={10}
            value={maxPlayers}
            onChange={setMaxPlayers}
            format={(v) => `${v} graczy`}
          />
          {/* TODO: ad-gated slot unlock — re-enable when rewarded ads are live
          {!slotUnlocked ? (
            <button
              type="button"
              onClick={() => setShowSlotAdModal(true)}
              className="w-full flex items-center gap-2.5 p-3 rounded-xl transition-colors text-sm"
              style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.25)', color: '#fbbf24' }}
            >
              <PlayCircle className="h-4 w-4 shrink-0" />
              <span className="font-medium">Odblokuj do 10 graczy — obejrzyj reklamę</span>
            </button>
          ) : (
            <p className="flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle className="h-3.5 w-3.5" />
              Odblokowane dla tej sesji
            </p>
          )}
          {showSlotAdModal && (
            <RewardedAdModal
              adSlotId="REWARDED_SLOT_ID"
              rewardLabel="Odblokowanie pokoju (do 10 graczy)"
              onReward={() => { setSlotUnlocked(true); setMaxPlayers(Math.max(maxPlayers, 4)); setShowSlotAdModal(false) }}
              onClose={() => setShowSlotAdModal(false)}
            />
          )}
          */}

          {/* Rounds slider */}
          <SettingSlider
            label="Rundy"
            min={3}
            max={10}
            value={rounds}
            onChange={setRounds}
            format={(v) => `${v} rund`}
          />

          {/* Time slider */}
          <SettingSlider
            label="Czas na rundę"
            min={15}
            max={180}
            step={15}
            value={time}
            onChange={setTime}
            format={(v) => v >= 60 ? `${v / 60}min` : `${v}s`}
          />

          {/* Game mode */}
          <div>
            <span className="gg-meta mb-2 block">Tryb gry</span>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.entries(GAMEMODE_META) as [keyof typeof GAMEMODE_META, typeof GAMEMODE_META[keyof typeof GAMEMODE_META]][]).map(([k, meta]) => {
                const active = gamemode === k
                return (
                  <button
                    key={k}
                    onClick={() => setGamemode(k)}
                    className={pickClass(active, 'flex flex-col items-center gap-2 px-2 py-3.5 text-center')}
                    style={active ? { background: meta.color, color: '#141118' } : undefined}
                  >
                    <img src={meta.icon} alt="" aria-hidden draggable={false} className="w-12" />
                    <span className="font-ui text-[13px] font-bold leading-tight">{meta.label}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-center font-ui text-xs text-[var(--gg-meta)]">{GAMEMODE_META[gamemode].desc}</p>
          </div>

          {/* Restriction */}
          <div>
            <span className="gg-meta mb-2 block">Tryb panoramy</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.entries(RESTRICTION_META) as [keyof typeof RESTRICTION_META, typeof RESTRICTION_META[keyof typeof RESTRICTION_META]][]).map(([k, meta]) => {
                const active = restriction === k
                return (
                  <button
                    key={k}
                    onClick={() => setRestriction(k)}
                    className={pickClass(active, 'flex flex-col gap-0.5 p-3 text-left')}
                    style={active ? { background: meta.color, color: meta.ink } : undefined}
                  >
                    <span className="font-ui text-[13px] font-bold">{meta.label}</span>
                    <span className="font-ui text-[10px] opacity-80">{meta.desc}</span>
                    {meta.gemBonus > 0 && (
                      <span className="font-mono text-[10px] font-bold">+{meta.gemBonus}% 💎</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Modifiers */}
          <div>
            <span className="gg-meta mb-2 block">Modyfikatory</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.entries(MODIFIERS) as [ModifierKey, typeof MODIFIERS[ModifierKey]][]).map(([key, conf]) => {
                const active = modifiers.includes(key)
                return (
                  <button
                    key={key}
                    onClick={() => toggleModifier(key)}
                    className={pickClass(active, 'flex flex-col gap-1 p-2.5 text-left')}
                    style={active ? { background: PURPLE, color: '#ffffff' } : undefined}
                  >
                    <span className="flex items-center gap-1.5">
                      <ModIcon icon={conf.icon} size={19} />
                      <span className="font-ui text-[13px] font-bold">{conf.label}</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold opacity-80">
                      +{Math.round(conf.xpBoost * 100)}% XP · +{Math.round(conf.coinsBoost * 100)}% 🪙
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Guess Stress toggle */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              aria-pressed={guessStress}
              onClick={() => setGuessStress((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
                guessStress
                  ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                  : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
              }`}
            >
              <span
                aria-hidden
                className="h-3.5 w-3.5 flex-none border-[3px]"
                style={{
                  background: guessStress ? '#141118' : 'transparent',
                  borderColor: guessStress ? '#141118' : 'var(--gg-sketch)',
                }}
              />
              Guess Stress
            </button>
            <p className="m-0 font-ui text-xs text-[var(--gg-muted)]">Zgadnięcie skraca czas pozostałym graczom</p>
            {guessStress && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="gg-meta">Skrócenie czasu po zgadnięciu</span>
                  <span className="font-num text-base text-[var(--gg-pink)]">−{guessStressPercent}%</span>
                </div>
                <input
                  type="range" min={5} max={75} step={5}
                  value={guessStressPercent}
                  aria-label="Skrócenie czasu po zgadnięciu"
                  onChange={(e) => setGuessStressPercent(Number(e.target.value))}
                  className="slider-thumb h-3.5 w-full cursor-pointer appearance-none border-2 border-[var(--gg-edge)] outline-none"
                  style={{ background: `linear-gradient(to right, ${PINK} ${((guessStressPercent - 5) / 70) * 100}%, var(--gg-track) ${((guessStressPercent - 5) / 70) * 100}%)` }}
                />
                <div className="mt-1 flex justify-between">
                  <span className="gg-meta">5%</span><span className="gg-meta">75%</span>
                </div>
              </div>
            )}
          </div>

          {/* Private toggle */}
          <button
            type="button"
            aria-pressed={isPrivate}
            onClick={() => setIsPrivate(!isPrivate)}
            className={`inline-flex cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
              isPrivate
                ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
            }`}
          >
            <span
              aria-hidden
              className="h-3.5 w-3.5 flex-none border-[3px]"
              style={{
                background: isPrivate ? '#141118' : 'transparent',
                borderColor: isPrivate ? '#141118' : 'var(--gg-sketch)',
              }}
            />
            Prywatny pokój · tylko po kodzie
          </button>
      </div>
    </GGModal>
  )
}

// ── Ban Modal ─────────────────────────────────────────────────────────────────

interface BanModalProps {
  targetUsername: string
  onConfirm: (days: number | null, reason: string) => void
  onCancel: () => void
}

function BanModal({ targetUsername, onConfirm, onCancel }: BanModalProps) {
  const [days, setDays] = useState<number | null>(1)
  const [reason, setReason] = useState('')

  return (
    <GGModal
      title="Zablokuj gracza"
      onClose={onCancel}
      width={420}
      footer={
        <>
          <button
            onClick={onCancel}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <button
            onClick={() => { onConfirm(days, reason); onCancel() }}
            disabled={!reason.trim()}
            className={`${SOLID_BTN} px-6 py-2.5 text-base`}
            style={PINK_TEXT_SHADOW}
          >
            Zablokuj
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
          Blokowanie <span className="font-bold text-[var(--gg-pink)]">{targetUsername}</span>
        </p>
        <div>
          <span className="gg-meta mb-2 block">Czas blokady</span>
          <div className="flex flex-wrap gap-2">
            {[1, 3, 7, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={pickClass(days === d, 'px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px]')}
                style={days === d ? { background: PINK, color: '#ffffff' } : undefined}
              >{d} dni</button>
            ))}
            <button
              onClick={() => setDays(null)}
              className={pickClass(days === null, 'px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px]')}
              style={days === null ? { background: PINK, color: '#ffffff' } : undefined}
            >Permanentnie</button>
          </div>
        </div>
        <div>
          <span className="gg-meta mb-2 block">Powód</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            aria-label="Powód blokady"
            placeholder="Podaj powód blokady…"
            className="w-full resize-y border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-ui text-sm text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
            rows={3}
          />
        </div>
      </div>
    </GGModal>
  )
}

// ── Leave Confirm Modal ───────────────────────────────────────────────────────

function LeaveConfirmModal({ onLeave, onStay, message }: { onLeave: () => void; onStay: () => void; message?: string }) {
  return (
    <GGModal
      title="Opuścić grę?"
      onClose={onStay}
      width={420}
      footer={
        <>
          <button
            onClick={onStay}
            className="cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Zostań
          </button>
          <button onClick={onLeave} className={`${SOLID_BTN} px-6 py-2.5 text-base`} style={PINK_TEXT_SHADOW}>
            Opuść
          </button>
        </>
      }
    >
      <div className="flex items-center gap-4 p-5">
        <img src={ggArt('blobSad')} alt="" aria-hidden draggable={false} className="w-16 max-w-none flex-none" />
        <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
          {message ?? 'Jeśli opuścisz teraz, zostaniesz rozłączony z pokojem.'}
        </p>
      </div>
    </GGModal>
  )
}

// ── Chat Panel ────────────────────────────────────────────────────────────────

function ChatPanel({ messages, onSend, username, onClose, canChat = true }: { messages: ChatMsg[]; onSend: (text: string) => void; username: string; onClose?: () => void; canChat?: boolean }) {
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  function send() {
    if (!input.trim() || !canChat) return
    onSend(input.trim())
    setInput('')
  }

  const grouped: { sender: string; msgs: ChatMsg[]; isOwn: boolean; isSystem: boolean }[] = []
  for (const msg of messages) {
    const last = grouped[grouped.length - 1]
    const isOwn = msg.username === username
    const isSystem = !!msg.isSystem
    if (last && last.sender === msg.username && !isSystem && !last.isSystem) {
      last.msgs.push(msg)
    } else {
      grouped.push({ sender: msg.username, msgs: [msg], isOwn, isSystem })
    }
  }

  const NICK_COLOURS = [CYAN, YELLOW, LIME, PURPLE, ORANGE]

  return (
    <div className="flex h-full flex-col bg-[var(--gg-card)]">
      <div className="gg-panel-head shrink-0">
        <span className="flex items-center gap-2">
          <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-7" />
          <span className="font-num text-[13px] tracking-[2px] text-white">CZAT</span>
        </span>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Zamknij czat"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
        {grouped.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-2.5 py-8 opacity-70">
            <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-12" />
            <span className="gg-meta">Napisz coś pierwszy!</span>
          </div>
        )}
        {grouped.map((g, gi) => (
          g.isSystem ? (
            <p key={gi} className="m-0 font-mono text-[11px] text-[var(--gg-meta)]">{g.msgs[0].text}</p>
          ) : (
            <div key={gi} className={`flex flex-col gap-0.5 ${g.isOwn ? 'items-end' : 'items-start'}`}>
              <span
                className="font-mono text-[10px] font-bold tracking-[1px]"
                style={{ color: g.isOwn ? PINK : NICK_COLOURS[gi % NICK_COLOURS.length] }}
              >
                {g.sender}
              </span>
              {g.msgs.map((m, mi) => (
                <div
                  key={mi}
                  className={`max-w-[220px] break-words font-ui text-[13px] leading-relaxed ${
                    g.isOwn
                      ? '-rotate-[0.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1.5 text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]'
                      : 'text-[var(--gg-ink)]'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
          )
        ))}
        <div ref={endRef} />
      </div>
      {canChat ? (
        <div className="flex shrink-0 gap-2 border-t-[3px] border-[var(--gg-edge)] p-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="Napisz wiadomość…"
            aria-label="Wiadomość na czacie"
            maxLength={200}
            className="min-w-0 flex-1 border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[13px] text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
          />
          <button
            onClick={send}
            aria-label="Wyślij"
            className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform duration-150 hover:translate-x-[3px]"
          >
            <img
              src={ggIcon('ui', 'arrow-right')}
              alt=""
              aria-hidden
              draggable={false}
              className="block w-9"
              style={{ filter: 'var(--gg-inkart) drop-shadow(2px 3px 0 var(--gg-shadow))' }}
            />
          </button>
        </div>
      ) : (
        <div className="shrink-0 border-t-[3px] border-[var(--gg-edge)] px-3 py-3 text-center">
          <span className="gg-meta">Goście nie mogą pisać na czacie</span>
        </div>
      )}
    </div>
  )
}

// ── Lobby Countdown ───────────────────────────────────────────────────────────

function LobbyCountdown({ endsAt }: { endsAt: number }) {
  const [secs, setSecs] = useState(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))

  useEffect(() => {
    const id = setInterval(() => {
      setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))
    }, 500)
    return () => clearInterval(id)
  }, [endsAt])

  const pct = (secs / 60) * 100
  const color = secs > 20 ? LIME : secs > 10 ? YELLOW : PINK

  return (
    <div
      className={`flex items-center gap-3 p-3 ${CARD} -rotate-[0.4deg]`}
      style={{ animation: 'ggtick 1s ease-in-out infinite' }}
    >
      <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-7 flex-none" />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="gg-meta">Start za…</span>
          <span className="font-num text-lg leading-none" style={{ color }}>{secs}s</span>
        </div>
        <span className="relative block h-3 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
          <span
            className="absolute inset-y-px left-px transition-[width] duration-500"
            style={{ width: `calc(${pct}% - 2px)`, background: color }}
          />
        </span>
      </div>
    </div>
  )
}

// ── Post-game Podium ──────────────────────────────────────────────────────────

function GamePodium({ results, onPlayAgain, onLeave, username, gameId, botSettlement }: {
  results: PodiumEntry[]
  onPlayAgain: () => void
  onLeave: () => void
  username: string
  gameId: string
  /** Present only for a match against a roster bot — the rating change. */
  botSettlement?: BotSettlement | null
}) {
  const sorted = [...results].sort((a, b) => b.totalScore - a.totalScore)
  const [visible, setVisible] = useState(0)
  const [multiplierUsedToday, setMultiplierUsedToday] = useState(3)
  const [bonusCoins, setBonusCoins] = useState(0)
  const [bonusGems, setBonusGems] = useState(0)

  useEffect(() => {
    fetch('/api/ads/status')
      .then((r) => r.json())
      .then((d) => setMultiplierUsedToday(d?.multiplier?.usedToday ?? 3))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const timers = [
      setTimeout(() => setVisible(1), 400),
      setTimeout(() => setVisible(2), 900),
      setTimeout(() => setVisible(3), 1400),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

  const myEntry = sorted.find((r) => r.username === username)
  const top3 = sorted.slice(0, 3)
  const podiumOrder = [top3[1], top3[0], top3[2]]
  const podiumRanks = [2, 1, 3]
  const podiumPlinths = [
    { height: 110, bg: '#D9DEE8', numSize: 38, inset: 'inset -6px -8px 12px rgb(70 80 105 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.7)' },
    { height: 150, bg: YELLOW, numSize: 48, inset: 'inset -6px -8px 12px rgb(150 100 0 / 0.45), inset 6px 8px 12px rgb(255 255 255 / 0.65), 0 0 22px rgb(255 208 46 / 0.55)' },
    { height: 82, bg: '#D69A5B', numSize: 34, inset: 'inset -6px -8px 12px rgb(90 50 10 / 0.4), inset 6px 8px 12px rgb(255 255 255 / 0.55)' },
  ]
  // The multiplier the server actually paid, not one re-derived from how many
  // rows happen to be in this array — a dropped seat still has a row.
  const xpMultiplier = myEntry?.crowdMultiplier ?? 1

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#140B20]">
      <GGGrain className="fixed inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.5} />
      <GGVideoTexture name="foil" opacity={0.28} className="fixed inset-0" />

      <GGSticker art="blobCool" rotate={8} float={4} className="absolute right-[6%] top-[7%] hidden w-[120px] lg:block" />
      <GGSticker art="star" rotate={-12} float={3.4} delay={0.4} className="absolute left-[6%] top-[12%] hidden w-[70px] lg:block" />
      <GGSticker art="butterfly" rotate={10} float={4.6} delay={0.8} className="absolute bottom-[14%] right-[12%] hidden w-[90px] lg:block" />

      <div className="relative mx-auto flex max-w-[640px] flex-col items-center gap-5 px-4 py-10">
        <span
          className="-rotate-3 border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-5 py-2 font-hand text-[30px] leading-none text-[#141118] shadow-[0_0_0_3px_#F3ECDE,5px_6px_0_rgb(0_0_0_/_0.4)]"
        >
          Koniec gry!
        </span>
        <img
          src={ggArt('winStamp')}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute right-[2%] top-[110px] hidden w-[150px] rotate-[9deg] md:block"
          style={{ filter: 'drop-shadow(4px 6px 0 rgb(0 0 0 / 0.35))' }}
        />
        <span className="font-mono text-[11px] font-bold uppercase tracking-[3px] text-[#CDB9F2]">
          Wyniki końcowe · pokój {gameId}
        </span>
        {sorted.length > 1 && (
          <span className="inline-flex items-center gap-2 border-2 border-[#141118] bg-[var(--gg-purple)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
            <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-3.5" />
            {sorted.length} graczy · ×{xpMultiplier.toFixed(1)} XP
          </span>
        )}

        {/* Podium */}
        <div className="flex w-full items-end justify-center gap-3">
          {podiumOrder.map((player, pi) => {
            const rank = podiumRanks[pi]
            const plinth = podiumPlinths[pi]
            if (!player || rank > visible) return <div key={pi} className="max-w-[170px] flex-1" />
            return (
              <div
                key={pi}
                className="flex max-w-[190px] flex-1 flex-col items-center gap-2.5 transition-all duration-500"
                style={{ opacity: rank <= visible ? 1 : 0, transform: rank <= visible ? 'translateY(0)' : 'translateY(20px)' }}
              >
                {rank === 1 && (
                  <img
                    src={ggIcon('fun', 'trophy')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="w-[78px]"
                    style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.4))', animation: 'ggfloat 3s ease-in-out infinite' }}
                  />
                )}
                <span style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}>
                  <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={rank === 1 ? 88 : 68} />
                </span>
                <span
                  className="max-w-full truncate px-1 text-center font-ui text-sm font-bold"
                  style={{ color: rank === 1 ? YELLOW : '#ffffff' }}
                >
                  {player.displayName || player.username}
                </span>
                <span
                  className="font-num text-[19px] leading-none"
                  style={{ color: plinth.bg === YELLOW ? YELLOW : plinth.bg, textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}
                >
                  {player.totalScore.toLocaleString('pl-PL')}
                </span>
                <div
                  className="flex w-full items-center justify-center border-[3px] border-[#141118]"
                  style={{
                    height: plinth.height,
                    borderRadius: '14px 14px 0 0',
                    background: plinth.bg,
                    boxShadow: `${plinth.inset}, 0 0 0 3px #F3ECDE`,
                  }}
                >
                  <span className="font-num leading-none text-[#141118]" style={{ fontSize: plinth.numSize }}>{rank}</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Rest of results */}
        {sorted.length > 3 && (
          <div className="flex w-full flex-col gap-2.5">
            {sorted.slice(3).map((p, i) => (
              <div
                key={p.username}
                className={`flex items-center gap-3 px-4 py-2.5 ${CARD} ${i % 2 === 0 ? '-rotate-[0.3deg]' : 'rotate-[0.3deg]'}`}
              >
                <span className="w-6 text-center font-num text-[15px] text-[var(--gg-meta)]">{i + 4}</span>
                <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={34} />
                <span
                  className="flex-1 truncate font-ui text-sm font-bold"
                  style={{ color: p.username === username ? PINK : 'var(--gg-ink)' }}
                >
                  {p.displayName || p.username}
                </span>
                <span className="font-num text-base text-[var(--gg-muted)]">{p.totalScore.toLocaleString('pl-PL')}</span>
              </div>
            ))}
          </div>
        )}

        {/* My rewards */}
        {/* Rating change, for a bot match. Shown above the currency chips because
            on this screen it is the result that actually matters — a bot match
            deliberately pays very little. */}
        {botSettlement && (
          <div className="flex w-full flex-col items-center gap-1.5">
            <span className="inline-flex items-center gap-2 border-[3px] border-[#141118] bg-[var(--gg-purple)] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[1px] text-white shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)]">
              Ranking
              <span className="font-num text-base leading-none">{botSettlement.eloBefore}</span>
              <span aria-hidden>→</span>
              <span className="font-num text-lg leading-none text-[var(--gg-yellow)]">{botSettlement.eloAfter}</span>
              <span className={botSettlement.eloDelta >= 0 ? 'text-[var(--gg-lime)]' : 'text-[var(--gg-pink)]'}>
                {botSettlement.eloDelta >= 0 ? `+${botSettlement.eloDelta}` : botSettlement.eloDelta}
              </span>
            </span>
            {!botSettlement.paid && (
              <span className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#9587AE]">
                Dzienny limit nagród wyczerpany — ranking dalej się liczy
              </span>
            )}
          </div>
        )}

        {myEntry && (
          <div className="flex w-full flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1.5 font-mono text-xs font-bold text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              <img src={ggArt('coin')} alt="" aria-hidden draggable={false} className="w-4" />
              +{myEntry.coinsEarned + bonusCoins} MONET
              {bonusCoins > 0 && <span className="opacity-70">(×1,5)</span>}
            </span>
            <span className="inline-flex rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[var(--gg-cyan)] px-2.5 py-1.5 font-mono text-xs font-bold text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-4" />
              +{myEntry.gemsEarned + bonusGems} GEMÓW
              {bonusGems > 0 && <span className="opacity-70">(×1,5)</span>}
            </span>
            <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[#141118] bg-[#B18FE0] px-2.5 py-1.5 font-mono text-xs font-bold text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
              <img src={ggArt('xpOrb')} alt="" aria-hidden draggable={false} className="w-4" />
              +{myEntry.xpEarned} XP
              {myEntry.xpFromBoost > 0 && (
                <span className="opacity-70">(+{myEntry.xpFromBoost} z boosta)</span>
              )}
            </span>
            {(xpMultiplier > 1 || myEntry.coinsFromBoost > 0) && (
              <span className="w-full text-center font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                {xpMultiplier > 1 && `Bonus za grę wieloosobową: ×${xpMultiplier.toFixed(1)} XP`}
                {xpMultiplier > 1 && myEntry.coinsFromBoost > 0 && ' · '}
                {myEntry.coinsFromBoost > 0 && `+${myEntry.coinsFromBoost} monet z boosta`}
              </span>
            )}
          </div>
        )}

        {/* Reward multiplier offer — in-flow, above action buttons */}
        {myEntry && bonusCoins === 0 && bonusGems === 0 && (
          <div className="w-full max-w-sm">
            <RewardMultiplierButton
              baseCoins={myEntry.coinsEarned}
              baseGems={myEntry.gemsEarned}
              gameId={gameId}
              gameType="versus"
              multiplierUsedToday={multiplierUsedToday}
              onMultiplied={(bc, bg) => { setBonusCoins(bc); setBonusGems(bg) }}
            />
          </div>
        )}

        <div className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
          <button
            onClick={onPlayAgain}
            className={`${SOLID_BTN} -rotate-[0.6deg] py-3.5 text-[17px] tracking-[1.5px]`}
            style={PINK_TEXT_SHADOW}
          >
            Zagraj ponownie
          </button>
          <button
            onClick={onLeave}
            className="cursor-pointer border-[3px] border-dashed border-[#9587AE] py-3.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#F5EDFF] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Opuść pokój
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Quick Match Waiting Panel ─────────────────────────────────────────────────

function QuickMatchPanel({ queueCount, onCancel }: { queueCount: number; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#140B20] p-4">
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.55} />
      <img
        src={ggArt('clashBoom')}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute right-[6%] top-[6%] hidden w-[220px] opacity-90 lg:block"
      />
      <GGSticker art="vs" rotate={10} float={4} className="absolute right-[10%] top-[13%] hidden w-[120px] lg:block" />
      <GGSticker art="knot" rotate={-6} float={4.8} delay={0.5} className="absolute bottom-[16%] left-[8%] hidden w-[86px] lg:block" />

      <div
        className="relative flex w-full max-w-[430px] -rotate-[0.8deg] flex-col items-center gap-4 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-6 py-8 shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.5)]"
      >
        <span className="gg-tape absolute -top-3.5 left-4 bg-[var(--gg-yellow)] text-[#141118]">Szybka gra</span>

        <img
          src={ggArt('cd')}
          alt=""
          aria-hidden
          draggable={false}
          className="w-[88px]"
          style={{ animation: 'ggspin 1.7s linear infinite' }}
        />
        <span
          className="text-center font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]"
          style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}
        >
          Szukam rywali…
        </span>
        <span className="gg-meta" style={{ animation: 'ggpulse 1.8s infinite' }}>Szybka gra 1v1 · 5 rund</span>

        <div className="flex justify-center gap-3 py-2" aria-hidden>
          {[0, 0.4, 0.8].map((delay) => (
            <img
              key={delay}
              src={ggArt('pixelHeart')}
              alt=""
              draggable={false}
              className="w-[26px]"
              style={{ animation: `ggpulse 1.2s steps(1) ${delay}s infinite` }}
            />
          ))}
        </div>

        <span className="inline-flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]">
          Graczy w kolejce
          <span className="font-num text-base leading-none">{queueCount}</span>
        </span>

        <p className="m-0 text-center font-ui text-[13px] text-[var(--gg-muted)]">
          Kiedy ktoś wskoczy, wrzucimy Was od razu do wspólnego pokoju.
        </p>

        <button onClick={onCancel} className={`${GHOST_BTN} px-5 py-3`}>
          Anuluj
        </button>
      </div>
    </div>
  )
}

/**
 * The bot's speech bubble.
 *
 * Anchored bottom-left rather than over the panorama: the panorama is the thing
 * being guessed, and nothing may cover it mid-round.
 */
function BotTauntBubble({ botKey, text }: { botKey: string; text: string }) {
  const bot = getBot(botKey)
  if (!bot) return null
  return (
    <div className="pointer-events-none fixed bottom-24 left-3 z-40 flex max-w-[min(320px,calc(100vw-1.5rem))] items-end gap-2 lg:bottom-6 lg:left-6">
      <img
        src={ggBotAvatar(bot.avatar)}
        alt=""
        aria-hidden
        draggable={false}
        className="h-10 w-10 flex-none rounded-full border-2 border-[var(--gg-edge)] object-cover"
      />
      <div className="relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
        <span className="block font-mono text-[8px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">
          {bot.name}
        </span>
        <span className="block font-ui text-[13px] leading-snug text-[var(--gg-ink)]">{text}</span>
      </div>
    </div>
  )
}

// -- Main Component ------------------------------------------------------------

export default function VersusPage() {
  const { data: session, status: sessionStatus } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const socketRef = useRef<Socket | null>(null)
  const hasAutoJoinedRef = useRef(false)

  const [phase, setPhase] = useState<Phase>('browser')
  const [room, setRoom] = useState<RoomState | null>(null)
  const [roomCode, setRoomCode] = useState('')
  const [error, setError] = useState('')
  const [currentPanorama, setCurrentPanorama] = useState<{ id: number; panoramaPath: string; initialYaw: number } | null>(null)
  const [roundNumber, setRoundNumber] = useState(1)
  const [totalRounds, setTotalRounds] = useState(5)
  const [gamemode, setGamemode] = useState<string>('standard')
  const [restriction, setRestriction] = useState<string>('none')
  const [timePerRound, setTimePerRound] = useState(0)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const roundEndsAtRef = useRef<number | null>(null)
  const [nextRoundIn, setNextRoundIn] = useState<number | null>(null)
  const [roundResults, setRoundResults] = useState<PlayerRoundResult[]>([])
  const [roundPanorama, setRoundPanorama] = useState<{ floor: number; x: number; y: number } | null>(null)
  const [finalResults, setFinalResults] = useState<PodiumEntry[]>([])
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [showMap, setShowMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [hasGuessed, setHasGuessed] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [copied, setCopied] = useState(false)
  const [availableRooms, setAvailableRooms] = useState<RoomInfo[]>([])
  const [loadingRooms, setLoadingRooms] = useState(false)
  const [banModalTarget, setBanModalTarget] = useState<string | null>(null)
  const [localMutes, setLocalMutes] = useState<Set<string>>(new Set())
  const [quickMatchQueueCount, setQuickMatchQueueCount] = useState(1)

  /* ── Bots ────────────────────────────────────────────────────────────────
     A bot match is an ordinary room with one synthetic seat, so the lobby, the
     round loop and the podium all work unchanged; only these four pieces of
     presentation are new. */
  const [showBotPicker, setShowBotPicker] = useState(false)
  const [botPickerReason, setBotPickerReason] = useState<string | null>(null)
  const [suggestedBotKey, setSuggestedBotKey] = useState<string | null>(null)
  const [botBusy, setBotBusy] = useState(false)
  const [activeBotKey, setActiveBotKey] = useState<string | null>(null)
  const [botTaunt, setBotTaunt] = useState<{ botKey: string; text: string } | null>(null)
  const [botSettlement, setBotSettlement] = useState<{
    result: 'win' | 'loss' | 'draw' | 'forfeit'
    eloBefore: number
    eloAfter: number
    eloDelta: number
    coinsEarned: number
    xpEarned: number
    paid: boolean
  } | null>(null)
  const [playerElo, setPlayerElo] = useState(1000)
  const [openMenuFor, setOpenMenuFor] = useState<string | null>(null)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [lobbyCountdownEndsAt, setLobbyCountdownEndsAt] = useState<number | null>(null)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [activeModifiers, setActiveModifiers] = useState<ModifierKey[]>([])
  const [isMutedByHost, setIsMutedByHost] = useState(false)
  const [settingsSuggestion, setSettingsSuggestion] = useState<{ fromUsername: string; settings: Partial<Pick<RoomSettings, 'gamemode' | 'rounds' | 'timePerRound' | 'modifiers'>> } | null>(null)
  const roomCodeInputRef = useRef<HTMLInputElement>(null)
  const [socketDisconnected, setSocketDisconnected] = useState(false)
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const phaseRef = useRef<Phase>('browser')

  const guestParam = searchParams.get('guest')
  const username = session?.user?.name ?? guestParam ?? 'Gracz'
  const isAdmin = session?.user?.isAdmin
  const isModerator = session?.user?.isModerator
  const myEntry = room?.players.find((p) => p.username === username)
  const isHost = room?.hostUsername === username
  const showHp = gamemode === 'health_loss' || room?.settings?.gamemode === 'health_loss'

  // Guests may browse the Versus lobby; account-only actions prompt login.
  function requireAccount(): boolean {
    if (sessionStatus === 'authenticated' || guestParam) return true
    router.push('/login?callbackUrl=/versus')
    return false
  }

  // Keep phaseRef in sync so socket disconnect handler can read current phase without stale closure
  useEffect(() => { phaseRef.current = phase }, [phase])

  /* The bot picker states the odds against each opponent, which needs the
     player's own rating. One fetch on mount; a guest simply keeps the 1000
     default and sees the ladder as a newcomer would. */
  useEffect(() => {
    if (sessionStatus !== 'authenticated') return
    let cancelled = false
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && typeof d?.botElo === 'number') setPlayerElo(d.botElo) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [sessionStatus])

  // Prevent browser navigation during active game
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'lobby') return
    function handler(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [phase])

  // Timer for round countdown
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (phase !== 'playing' || timePerRound <= 0) { setTimeLeft(null); return }

    const compute = () => roundEndsAtRef.current !== null
      ? Math.max(0, Math.ceil((roundEndsAtRef.current - Date.now()) / 1000))
      : null
    setTimeLeft(compute())

    timerRef.current = setInterval(() => {
      const left = compute()
      setTimeLeft(left)
      if (left !== null && left <= 0 && timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }, 500)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [phase, timePerRound])

  // Auto-join from URL param — wait for session to resolve so username is correct
  useEffect(() => {
    if (sessionStatus === 'loading') return
    if (hasAutoJoinedRef.current) return
    const joinCode = searchParams.get('join')
    if (joinCode) {
      hasAutoJoinedRef.current = true
      const timer = setTimeout(() => { joinRoom(joinCode.toUpperCase()) }, 600)
      return () => clearTimeout(timer)
    }
    /* `?quick=1` is where /queue now lands. That page used to run a second,
       socket-free matchmaker that could never match anyone and then dropped the
       player into a solo game; this is the real queue. */
    if (searchParams.get('quick') === '1' && sessionStatus === 'authenticated') {
      hasAutoJoinedRef.current = true
      const timer = setTimeout(() => { handleQuickMatch() }, 400)
      return () => clearTimeout(timer)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, sessionStatus])

  // Socket setup
  useEffect(() => {
    const socket = getVersusSocket()
    socketRef.current = socket

    /* Handlers are bound by reference so the cleanup can remove exactly these
       and leave the singleton's permanent ones (seat token, room state, kick)
       in place — `socket.off(event)` with no handler would strip those too,
       and the dock would go blind the moment you left this page. */
    type Bound = [string, (...args: never[]) => void]
    const bound: Bound[] = []
    /* Generic over the server event map so each handler still gets its real
       payload type from the shared contract in lib/versusTypes.ts. */
    const on = <E extends keyof ServerToClientEvents>(event: E, fn: ServerToClientEvents[E]) => {
      socket.on(event, fn as never)
      bound.push([event as string, fn as unknown as Bound[1]])
    }
    /* `connect` and `disconnect` are socket.io's own, not ours. */
    const onReserved = (event: 'connect' | 'disconnect', fn: (...args: never[]) => void) => {
      socket.on(event as never, fn as never)
      bound.push([event, fn])
    }
    socketRef.current = socket

    on('room_updated', (r) => {
      setRoom(r)
      if (r.countdownEndsAt) setLobbyCountdownEndsAt(r.countdownEndsAt)
    })

    on('game_started', ({ panorama, roundNumber: rn, totalRounds: tr, gamemode: gm, restriction: restr, timePerRound: tpr, modifiers: mods, roundEndsAt: rea, initialYaw: yaw }) => {
      roundEndsAtRef.current = rea ?? null
      setCurrentPanorama({ ...panorama, initialYaw: yaw })
      setRoundNumber(rn)
      setTotalRounds(tr)
      setGamemode(gm)
      setRestriction(restr ?? 'none')
      setTimePerRound(tpr)
      setActiveModifiers(mods ?? [])
      setPhase('playing')
      setHasGuessed(false)
      setShowMap(false)
      setShowChat(false)
      setLobbyCountdownEndsAt(null)
    })

    on('round_timer_updated', ({ endsAt }) => {
      roundEndsAtRef.current = endsAt
      setTimeLeft(Math.max(0, Math.round((endsAt - Date.now()) / 1000)))
    })

    on('round_results', ({ results, panorama }: { results: PlayerRoundResult[]; panorama: { floor: number; x: number; y: number } }) => {
      setRoundResults(results)
      setRoundPanorama(panorama)
      setPhase('round-results')
      // Sync HP and eliminated status back into room.players so the live leaderboard stays accurate
      setRoom((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          players: prev.players.map((p) => {
            const r = results.find((r) => r.username === p.username)
            return r ? { ...p, score: r.totalScore, hp: r.hp, eliminated: r.eliminated } : p
          }),
        }
      })
    })

    on('game_finished', (results) => {
      setFinalResults(results)
      setPhase('finished')
    })

    on('chat_message', (msg) => setChat((c) => [...c.slice(-99), msg]))

    on('error', (msg) => setError(msg))

    on('kicked', () => {
      setPhase('browser')
      setRoom(null)
      setRoomCode('')
      setError('Zostałeś wyrzucony z pokoju')
    })

    on('player_muted', (u) => {
      setChat((c) => [...c, { username: 'System', text: `${u} został wyciszony`, timestamp: Date.now(), isSystem: true }])
    })

    on('player_eliminated', (u) => {
      setChat((c) => [...c, { username: 'System', text: `${u} został wyeliminowany!`, timestamp: Date.now(), isSystem: true }])
    })

    on('you_were_muted', () => setIsMutedByHost(true))
    on('settings_suggestion', (data) => setSettingsSuggestion(data))
    on('lobby_countdown', ({ endsAt }) => setLobbyCountdownEndsAt(endsAt))
    on('lobby_countdown_cancelled', () => setLobbyCountdownEndsAt(null))

    on('quickMatch:queueCount', (count) => setQuickMatchQueueCount(count))
    on('quickMatch:found', ({ roomCode: code }) => {
      setRoomCode(code)
      setPhase('lobby')
      setLobbyCountdownEndsAt(null)
    })

    /* Nobody turned up. The old behaviour here was to wait forever (socket
       queue) or to drop the player into a SOLO game (the /queue poller) --
       neither is what someone who pressed "1v1" asked for. Offer a bot. */
    on('quickMatch:noOpponent', ({ suggestedBotKey }) => {
      setSuggestedBotKey(suggestedBotKey)
      setBotPickerReason('Nikt się nie zgłosił. Zagraj z botem — ranking i tak leci.')
      setShowBotPicker(true)
    })

    on('bot_match:started', ({ roomCode: code, botKey }) => {
      setShowBotPicker(false)
      setBotBusy(false)
      setActiveBotKey(botKey)
      setBotTaunt(null)
      setRoomCode(code)
      setPhase('lobby')
      setLobbyCountdownEndsAt(null)
    })

    on('bot_taunt', ({ botKey, text }) => setBotTaunt({ botKey, text }))

    on('bot_match:settled', (data) => setBotSettlement(data))

    onReserved('disconnect', (reason: string) => {
      if (reason === 'io client disconnect') return
      setSocketDisconnected(true)
      disconnectTimerRef.current = setTimeout(() => {
        setSocketDisconnected(false)
        const p = phaseRef.current
        if (p === 'playing' || p === 'lobby' || p === 'round-results') {
          setPhase('browser')
          setRoom(null)
          setRoomCode('')
          setError('Połączenie zostało przerwane. Dołącz ponownie do pokoju.')
        }
      }, 6000)
    })

    onReserved('connect', () => {
      if (disconnectTimerRef.current) { clearTimeout(disconnectTimerRef.current); disconnectTimerRef.current = null }
      setSocketDisconnected(false)
    })

    return () => {
      for (const [event, fn] of bound) socket.off(event as never, fn as never)
    }
  }, [])

  // Next-round countdown
  useEffect(() => {
    if (phase !== 'round-results') { setNextRoundIn(null); return }
    setNextRoundIn(9)
    const id = setInterval(() => {
      setNextRoundIn((prev) => {
        if (prev === null || prev <= 1) { clearInterval(id); return 0 }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [phase])

  // Auto-refresh room list
  useEffect(() => {
    if (phase !== 'browser') return
    fetchRooms()
    const interval = setInterval(fetchRooms, 5000)
    return () => clearInterval(interval)
  }, [phase])

  async function fetchRooms() {
    setLoadingRooms(true)
    try {
      const res = await fetch('/api/versus/rooms')
      if (res.ok) setAvailableRooms(await res.json())
    } catch {}
    setLoadingRooms(false)
  }

  function createRoom(opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; restriction: string; rounds: number; timePerRound: number; modifiers: ModifierKey[]; guessStress: boolean; guessStressPercent: number }) {
    if (!requireAccount()) return
    socketRef.current?.emit('create_room', { username, ...opts }, (code: string) => {
      setRoomCode(code)
      setPhase('lobby')
      setShowCreateModal(false)
    })
  }

  function joinRoom(code: string) {
    if (!requireAccount()) return
    setError('')
    socketRef.current?.emit('join_room', { roomCode: code, username }, (ok: boolean, err?: string) => {
      if (ok) { setRoomCode(code); setPhase('lobby') }
      else setError(err ?? 'Błąd dołączania')
    })
  }

  function handleReady(ready: boolean) {
    socketRef.current?.emit('set_ready', ready)
  }

  function handleGuess(x: number, y: number, floor: Floor, _building: Building) {
    socketRef.current?.emit('submit_guess', { guessedX: x, guessedY: y, guessedFloor: floor })
    setHasGuessed(true)
  }

  function openMap() {
    setShowMap(true)
    if (!hasOpenedMap) setHasOpenedMap(true)
  }

  function sendChat(text: string) {
    socketRef.current?.emit('send_chat', text)
  }

  function copyCode() {
    navigator.clipboard.writeText(`${window.location.origin}/versus/${roomCode}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function leaveRoom() {
    // Goes through the module so the seat is released AND the dock stops
    // claiming we are still in a room.
    leaveVersusRoom()
    setPhase('browser')
    setRoom(null)
    setRoomCode('')
    setChat([])
    setLobbyCountdownEndsAt(null)
    setShowLeaveConfirm(false)
    setIsMutedByHost(false)
    setSettingsSuggestion(null)
  }

  function handleKickPlayer(targetUsername: string) {
    socketRef.current?.emit('kick_player', targetUsername)
  }

  function handleMutePlayer(targetUsername: string) {
    socketRef.current?.emit('mute_player', targetUsername)
    setChat((c) => [...c, { username: 'System', text: `${targetUsername} został wyciszony`, timestamp: Date.now(), isSystem: true }])
  }

  function handleLocalMutePlayer(targetUsername: string) {
    setLocalMutes((mutes) => {
      const next = new Set(mutes)
      if (next.has(targetUsername)) next.delete(targetUsername)
      else next.add(targetUsername)
      return next
    })
  }

  async function handleBanPlayer(days: number | null, reason: string) {
    if (!banModalTarget) return
    try {
      await fetch(`/api/moderate/users/${banModalTarget}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      })
      setChat((c) => [...c, { username: 'System', text: `${banModalTarget} został zablokowany`, timestamp: Date.now(), isSystem: true }])
    } catch {}
    setBanModalTarget(null)
  }

  function handleSuggestSettings(opts: { gamemode: string; rounds: number; timePerRound: number; modifiers: ModifierKey[] }) {
    socketRef.current?.emit('suggest_settings', opts)
  }

  function handleAcceptSuggestion() {
    if (!settingsSuggestion?.settings) return
    const { gamemode, rounds, timePerRound, modifiers } = settingsSuggestion.settings
    socketRef.current?.emit('change_settings', { gamemode, rounds, timePerRound, modifiers })
    setSettingsSuggestion(null)
  }

  function handleQuickMatch() {
    if (!requireAccount()) return
    setPhase('quick-match')
    setQuickMatchQueueCount(1)
    socketRef.current?.emit('quickMatch:join', { username })
  }

  function handleCancelQuickMatch() {
    socketRef.current?.emit('quickMatch:cancel')
    setPhase('browser')
  }

  function openBotPicker(reason?: string) {
    if (!requireAccount()) return
    setBotPickerReason(reason ?? null)
    setSuggestedBotKey(null)
    setShowBotPicker(true)
  }

  function handlePickBot(botKey: string) {
    if (!requireAccount()) return
    setBotBusy(true)
    // socketRef holds an untyped socket.io Socket, so the ack signature comes
    // from the shared contract by hand rather than by inference.
    socketRef.current?.emit('bot_match:start', { username, botKey }, (ok: boolean, codeOrError?: string) => {
      setBotBusy(false)
      if (!ok) {
        setShowBotPicker(false)
        setError(codeOrError ?? 'Nie udało się rozpocząć gry z botem')
        return
      }
      // `bot_match:started` does the phase change; this callback only reports
      // failures, so a dropped event cannot leave the button spinning forever.
    })
  }

  const xpBonus = room ? Math.round((room.players.length - 1) * 10) : 0

  // ── Auth guard ───────────────────────────────────────────────────────────────

  if (sessionStatus === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--gg-paper)]">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        <span className="gg-meta">Ładowanie areny…</span>
      </div>
    )
  }

  // ── Browser ──────────────────────────────────────────────────────────────────
  if (phase === 'browser' || phase === 'quick-match') return (
    <div className="relative overflow-hidden bg-[var(--gg-paper)]" style={{ height: 'calc(100dvh - 3.5rem)' }}>
      <style>{SLIDER_CSS}</style>
      <ArenaGridBG />
      {showCreateModal && <CreateRoomModal onClose={() => setShowCreateModal(false)} onCreate={createRoom} />}
      {phase === 'quick-match' && <QuickMatchPanel queueCount={quickMatchQueueCount} onCancel={handleCancelQuickMatch} />}
      {showBotPicker && (
        <BotPicker
          playerElo={playerElo}
          suggestedKey={suggestedBotKey}
          reason={botPickerReason ?? undefined}
          busy={botBusy}
          onPick={handlePickBot}
          onClose={() => { setShowBotPicker(false); handleCancelQuickMatch() }}
        />
      )}

      <div className="relative z-10 h-full overflow-y-auto">
        <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8">

          {/* Banner */}
          <div className="relative mb-6 -rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]">
            <img src={ggArt('bannerY2k')} alt="" aria-hidden draggable={false} className="block h-[110px] w-full object-cover" />
            <img
              src={ggArt('vs')}
              alt=""
              aria-hidden
              draggable={false}
              className="absolute right-5 top-1/2 w-[112px] max-w-none -translate-y-1/2 -rotate-6"
              style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.45))' }}
            />
            <Link
              href="/home"
              className="gg-tape absolute left-3 top-3 bg-[var(--gg-yellow)] text-[#141118] no-underline"
            >
              ← Wróć
            </Link>
          </div>

          {/* Title row */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                className="m-0 font-display text-[clamp(2.1rem,4.6vw,3.25rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
                style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
              >
                Versus
              </h1>
              <p className="mt-1.5 font-ui text-[15px] text-[var(--gg-muted)]">
                Multiplayer na żywo · do 10 graczy w pokoju
              </p>
            </div>
            <div className="flex flex-wrap gap-3.5">
              <button onClick={handleQuickMatch} className={`${SOLID_BTN} px-5 py-2.5 text-[15px]`} style={PINK_TEXT_SHADOW}>
                <img src={ggIcon('ui', 'lightning-bolt')} alt="" aria-hidden draggable={false} className="mr-2 inline-block w-4" />
                Szybka gra
              </button>
              <button onClick={() => openBotPicker()} className={`${GHOST_BTN} px-4 py-2.5`}>
                <img src={ggArt('vs')} alt="" aria-hidden draggable={false} className="mr-2 inline-block w-4" />
                Graj z botem
              </button>
              <button onClick={() => setShowCreateModal(true)} className="gg-chrome cursor-pointer px-5 py-2.5 font-display text-sm uppercase tracking-[2px]">
                Stwórz pokój
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-ui text-sm font-bold text-white shadow-[3px_4px_0_var(--gg-shadow)]">
              <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-5 shrink-0" />
              {error}
              <button onClick={() => setError('')} aria-label="Zamknij" className="ml-auto cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white">×</button>
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* Room list */}
            <div className="flex flex-col gap-4">
              {/* Join by code */}
              <div className={`flex flex-wrap items-center gap-3 px-3.5 py-3 ${CARD} -rotate-[0.3deg]`}>
                <input
                  ref={roomCodeInputRef}
                  type="text"
                  placeholder="KOD POKOJU (NP. ABC123)"
                  aria-label="Kod pokoju"
                  maxLength={6}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.currentTarget.value) joinRoom(e.currentTarget.value.toUpperCase())
                  }}
                  className="min-w-[180px] flex-1 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-[2px] text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
                />
                <button
                  onClick={() => { const v = roomCodeInputRef.current?.value; if (v) joinRoom(v.toUpperCase()) }}
                  className="cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-5 py-2.5 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
                >
                  Dołącz
                </button>
                <button
                  onClick={fetchRooms}
                  title="Odśwież listę"
                  aria-label="Odśwież listę pokoi"
                  className="cursor-pointer border-0 bg-transparent p-0"
                >
                  <img
                    src={ggIcon('ui', 'refresh')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="block w-9 transition-transform duration-300 hover:rotate-180"
                    style={{ filter: 'var(--gg-inkart) drop-shadow(2px 3px 0 var(--gg-shadow))', animation: loadingRooms ? 'ggspin 1s linear infinite' : undefined }}
                  />
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="gg-meta">Aktywne pokoje · {availableRooms.length}</span>
                <span className="gg-rule flex-1" />
              </div>

              {availableRooms.length === 0 ? (
                <div className={`flex flex-col items-center gap-2.5 px-5 py-12 text-center ${SKETCH} bg-[var(--gg-card)]`}>
                  <img src={ggIcon('emoji', 'ghost')} alt="" aria-hidden draggable={false} className="w-16 opacity-75" />
                  <span className="font-hand text-[26px] text-[var(--gg-muted)]">pusto tu…</span>
                  <span className="gg-meta">Brak aktywnych pokoi — stwórz swój lub spróbuj szybkiej gry!</span>
                </div>
              ) : (
                availableRooms.map((r, i) => <RoomCard key={r.code} room={r} onJoin={joinRoom} index={i} />)
              )}
            </div>

            {/* Aside */}
            <aside className="flex flex-col gap-5">
              {/* Arena stats */}
              <div className="relative min-h-[200px] overflow-hidden rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)]">
                <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.55} />
                <img
                  src={ggIcon('ui', 'shield')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="absolute bottom-2.5 right-2.5 w-[68px]"
                  style={{ filter: 'drop-shadow(4px 5px 0 rgb(0 0 0 / 0.35))', animation: 'ggfloat 4s ease-in-out infinite' }}
                />
                <div className="relative p-5">
                  <span className="font-mono text-[9px] font-bold uppercase tracking-[2px] text-[#CDB9F2]">Arena · na żywo</span>
                  <div className="my-2 font-display text-[26px] uppercase tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
                    Versus
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="font-num text-[26px] leading-none text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                        {availableRooms.length}
                      </div>
                      <div className="mt-1 font-ui text-[10px] text-[#E7DBFA]">pokoi aktywnych</div>
                    </div>
                    <div>
                      <div className="font-num text-[26px] leading-none text-[var(--gg-lime)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                        {availableRooms.reduce((s, r) => s + r.currentPlayers, 0)}
                      </div>
                      <div className="mt-1 font-ui text-[10px] text-[#E7DBFA]">graczy online</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Referral invite */}
              {session?.user?.name && (
                <div className={`relative -rotate-[0.5deg] p-4 ${CARD}`}>
                  <img
                    src={ggArt('sparkleBlack')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="gg-inkart absolute right-2.5 top-2.5 w-[26px] opacity-60"
                  />
                  <div className="mb-2 flex items-center gap-2.5">
                    <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-8" />
                    <span className="font-hand text-[22px] text-[var(--gg-pink)]">Zaproś ziomka!</span>
                  </div>
                  <p className="m-0 mb-3 font-ui text-xs leading-relaxed text-[var(--gg-muted)]">
                    Zagrajcie razem — za każde zaproszenie wpada +50 🪙 i +10 💎.
                  </p>
                  <div className="mb-3 truncate select-all border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2 py-1.5 font-mono text-[10px] text-[var(--gg-muted)]">
                    {typeof window !== 'undefined' ? window.location.origin : ''}/register/referral/{session.user.name}
                  </div>
                  <button
                    onClick={async () => {
                      const url = `${window.location.origin}/register/referral/${session?.user?.name ?? ''}`
                      try {
                        await navigator.clipboard.writeText(url)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 2000)
                      } catch { /* ignore */ }
                    }}
                    className="w-full cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
                  >
                    {copied ? 'Skopiowano!' : 'Skopiuj link polecający'}
                  </button>
                  <Link
                    href="/referrals"
                    className="mt-2.5 block text-center font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] no-underline hover:text-[var(--gg-pink)]"
                  >
                    Zobacz program poleceń →
                  </Link>
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>
    </div>
  )

  // ── Lobby ──────────────────────────────────────────────────────────────────

  if (phase === 'lobby') {
    const players = room?.players ?? []
    const maxPlayers = room?.settings?.maxPlayers ?? 8
    const isTwoPlayer = maxPlayers === 2
    const readyCount = players.filter((p) => p.ready).length
    const roomGamemode = room?.settings?.gamemode ?? 'standard'
    const modeMeta = GAMEMODE_META[roomGamemode as keyof typeof GAMEMODE_META] ?? GAMEMODE_META.standard
    const restrictionKey = (room?.settings?.restriction ?? 'none') as keyof typeof RESTRICTION_META
    const restrictMeta = RESTRICTION_META[restrictionKey] ?? RESTRICTION_META.none
    const emptySlots = Math.max(0, maxPlayers - players.length)
    const roundsLabel = `${room?.settings?.rounds ?? 5} rund`
    const timeLabel = room?.settings?.timePerRound
      ? (room.settings.timePerRound >= 60 ? `${room.settings.timePerRound / 60} min / runda` : `${room.settings.timePerRound} s / runda`)
      : 'bez limitu czasu'

    return (
      <div className="relative flex flex-col bg-[var(--gg-paper)]" style={{ height: 'calc(100dvh - 3.5rem)' }}>
        <style>{SLIDER_CSS}</style>
        <ArenaGridBG />
        {socketDisconnected && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[rgb(11_7_19_/_0.8)]">
            <div className={`flex flex-col items-center gap-2 px-8 py-6 text-center ${CARD} -rotate-1`}>
              <img src={ggArt('blobBroken')} alt="" aria-hidden draggable={false} className="w-16" />
              <div className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-pink)]">Utracono połączenie</div>
              <span className="gg-meta">Trwa ponowne łączenie…</span>
            </div>
          </div>
        )}
        {showLeaveConfirm && (
          <LeaveConfirmModal onLeave={leaveRoom} onStay={() => setShowLeaveConfirm(false)} />
        )}
        {banModalTarget && (
          <BanModal targetUsername={banModalTarget} onConfirm={handleBanPlayer} onCancel={() => setBanModalTarget(null)} />
        )}
        {showSettingsModal && (
          <CreateRoomModal
            onClose={() => setShowSettingsModal(false)}
            title={isHost ? 'Ustawienia pokoju' : 'Zaproponuj ustawienia'}
            submitLabel={isHost ? 'Zapisz' : 'Zaproponuj hostowi'}
            onCreate={(opts) => {
              if (isHost) {
                socketRef.current?.emit('change_settings', {
                  gamemode: opts.gamemode as RoomSettings['gamemode'],
                  restriction: opts.restriction,
                  maxPlayers: opts.maxPlayers,
                  rounds: opts.rounds,
                  timePerRound: opts.timePerRound,
                  modifiers: opts.modifiers,
                  guessStress: opts.guessStress,
                  guessStressPercent: opts.guessStressPercent,
                } as Parameters<typeof socketRef.current.emit>[1])
              } else {
                handleSuggestSettings(opts)
              }
              setShowSettingsModal(false)
            }}
          />
        )}

        <div className="relative z-10 h-full overflow-y-auto">
          <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8">

            {/* ── Header ── */}
            <div className="mb-6 flex flex-wrap items-center gap-3.5">
              <h1
                className="m-0 font-display text-[clamp(1.6rem,3.6vw,2.5rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
                style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
              >
                Lobby
              </h1>
              <button
                onClick={copyCode}
                title="Skopiuj link zaproszenia"
                className="gg-tape cursor-pointer bg-[var(--gg-yellow)] font-mono text-[12px] tracking-[2px] text-[#141118] shadow-[3px_3px_0_var(--gg-shadow)]"
              >
                {copied ? 'Skopiowano!' : `Kod: ${roomCode}`}
              </button>
              <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                <img src={ggIcon('object', 'lock')} alt="" aria-hidden draggable={false} className="w-3.5" />
                Pokój prywatny
              </span>
              <span className="flex-1" />
              <span className="inline-flex items-center gap-1.5 font-num text-[15px] text-[var(--gg-ink)]">
                <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-[18px]" />
                {players.length}/{maxPlayers}
              </span>
              <span className="font-num text-[15px] text-[var(--gg-ink)]">{readyCount}/{players.length} gotowych</span>
              <button
                onClick={copyCode}
                className="cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
              >
                {copied ? 'Skopiowano!' : 'Zaproś'}
              </button>
              <button
                onClick={() => setShowChat(!showChat)}
                aria-pressed={showChat}
                aria-label="Czat"
                className={`relative flex h-[38px] w-[38px] cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[2px_3px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 ${showChat ? 'bg-[var(--gg-pink)]' : 'bg-[var(--gg-card)]'}`}
              >
                <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-6" />
                {chat.filter((m) => !m.isSystem).length > 0 && !showChat && (
                  <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]" />
                )}
              </button>
              <button
                onClick={() => setShowLeaveConfirm(true)}
                className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
              >
                Opuść
              </button>
            </div>

            {error && (
              <p className="mb-4 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-ui text-sm font-bold text-white shadow-[3px_4px_0_var(--gg-shadow)]">
                {error}
              </p>
            )}

            <div className={`grid items-start gap-6 ${showChat ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''}`}>
              {/* ── Main column ── */}
              <div className="flex flex-col gap-5">

                {isMutedByHost && (
                  <div className={`flex items-center gap-2.5 px-4 py-3 ${CARD} -rotate-[0.3deg]`}>
                    <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-6 shrink-0" />
                    <p className="m-0 font-ui text-xs font-bold text-[var(--gg-pink)]">
                      Zostałeś wyciszony przez hosta. Twoje wiadomości nie są widoczne dla innych.
                    </p>
                  </div>
                )}

                {settingsSuggestion && isHost && (
                  <div className={`flex flex-col gap-2 px-4 py-3 ${CARD} rotate-[0.3deg]`}>
                    <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                      <span className="text-[var(--gg-pink)]">{settingsSuggestion.fromUsername}</span> proponuje zmianę ustawień:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {settingsSuggestion.settings.gamemode && (
                        <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>
                          Tryb: {GAMEMODE_META[settingsSuggestion.settings.gamemode as keyof typeof GAMEMODE_META]?.label ?? settingsSuggestion.settings.gamemode}
                        </span>
                      )}
                      {settingsSuggestion.settings.rounds && (
                        <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>Rundy: {settingsSuggestion.settings.rounds}</span>
                      )}
                      {settingsSuggestion.settings.timePerRound !== undefined && (
                        <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                          Czas: {settingsSuggestion.settings.timePerRound > 0 ? `${settingsSuggestion.settings.timePerRound}s` : '∞'}
                        </span>
                      )}
                      {settingsSuggestion.settings.modifiers?.length ? (
                        <span className={`${TAPE} bg-[var(--gg-purple)] text-white`}>
                          Modyfikatory: {settingsSuggestion.settings.modifiers.map((m) => MODIFIERS[m]?.label).join(', ')}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={handleAcceptSuggestion}
                        className="cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
                      >
                        Zastosuj
                      </button>
                      <button
                        onClick={() => setSettingsSuggestion(null)}
                        className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                      >
                        Odrzuć
                      </button>
                    </div>
                  </div>
                )}

                {lobbyCountdownEndsAt && <LobbyCountdown endsAt={lobbyCountdownEndsAt} />}

                {players.length >= 2 && (
                  <div className={`flex items-center gap-3 px-4 py-3 ${CARD} rotate-[0.3deg]`}>
                    <img src={ggIcon('fun', 'gift')} alt="" aria-hidden draggable={false} className="w-7 shrink-0" />
                    <div className="min-w-0 flex-1">
                      {(() => {
                        const rMeta = RESTRICTION_META[room?.settings?.restriction as keyof typeof RESTRICTION_META]
                        const gMeta = GAMEMODE_META[room?.settings?.gamemode as keyof typeof GAMEMODE_META]
                        const tpr = room?.settings?.timePerRound ?? 60
                        const timeBonus = tpr > 0 && tpr <= 15 ? 50 : tpr > 0 && tpr <= 30 ? 30 : tpr > 0 && tpr <= 45 ? 15 : 0
                        const gemBonus = (rMeta?.gemBonus ?? 0) + ('gemBonus' in (gMeta ?? {}) ? (gMeta as { gemBonus?: number }).gemBonus ?? 0 : 0) + timeBonus
                        return (
                          <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                            {players.length} graczy · <span className="text-[var(--gg-pink)]">+{xpBonus}% XP</span>
                            {gemBonus > 0 && <span className="text-[var(--gg-cyan)]"> · +{gemBonus}% 💎</span>}
                          </p>
                        )
                      })()}
                      <span className="gg-meta mt-0.5">Zaproś znajomych — zarabiaj więcej!</span>
                    </div>
                    <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-5 shrink-0" />
                  </div>
                )}

                {/* Section header */}
                <div className="flex items-center gap-3">
                  <span className="gg-meta">Skład · {players.length}/{maxPlayers}</span>
                  {isHost && (
                    <span className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                      <img src={ggIcon('object', 'hat')} alt="" aria-hidden draggable={false} className="w-3.5" />
                      Ty jesteś hostem
                    </span>
                  )}
                  <span className="gg-rule flex-1" />
                </div>

                {/* 1v1 layout */}
                {isTwoPlayer && (
                  <div className="flex items-stretch gap-3">
                    <div className="flex-1">
                      <PlayerLobbyCard
                        player={players[0] ?? null}
                        playerIsHost={players[0]?.username === room?.hostUsername}
                        isCurrentUser={players[0]?.username === username}
                        isHost={isHost}
                        isAdminOrMod={!!(isAdmin || isModerator)}
                        isMuted={localMutes.has(players[0]?.username ?? '')}
                        showHp={showHp}
                        openMenuFor={openMenuFor}
                        setOpenMenuFor={setOpenMenuFor}
                        index={0}
                        onKick={players[0] && isHost && !players[0].isBot && players[0].username !== username ? () => handleKickPlayer(players[0].username) : undefined}
                        onGlobalMute={players[0] && isHost && !players[0].isBot && players[0].username !== username ? () => handleMutePlayer(players[0].username) : undefined}
                        onLocalMute={players[0] && players[0].username !== username ? () => handleLocalMutePlayer(players[0].username) : undefined}
                        onBan={players[0] && (isAdmin || isModerator) && players[0].username !== username ? () => setBanModalTarget(players[0].username) : undefined}
                        emptyLabel="czekamy na gracza"
                      />
                    </div>
                    <VsDivider />
                    <div className="flex-1">
                      <PlayerLobbyCard
                        player={players[1] ?? null}
                        playerIsHost={players[1]?.username === room?.hostUsername}
                        isCurrentUser={players[1]?.username === username}
                        isHost={isHost}
                        isAdminOrMod={!!(isAdmin || isModerator)}
                        isMuted={localMutes.has(players[1]?.username ?? '')}
                        showHp={showHp}
                        openMenuFor={openMenuFor}
                        setOpenMenuFor={setOpenMenuFor}
                        index={1}
                        onKick={players[1] && isHost && !players[1].isBot && players[1].username !== username ? () => handleKickPlayer(players[1].username) : undefined}
                        onGlobalMute={players[1] && isHost && !players[1].isBot && players[1].username !== username ? () => handleMutePlayer(players[1].username) : undefined}
                        onLocalMute={players[1] && players[1].username !== username ? () => handleLocalMutePlayer(players[1].username) : undefined}
                        onBan={players[1] && (isAdmin || isModerator) && players[1].username !== username ? () => setBanModalTarget(players[1].username) : undefined}
                        emptyLabel="czekamy na rywala"
                      />
                    </div>
                  </div>
                )}

                {/* Multi-player grid */}
                {!isTwoPlayer && (
                  <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
                    {players.map((p, i) => (
                      <PlayerLobbyCard
                        key={p.socketId}
                        player={p}
                        index={i}
                        playerIsHost={p.username === room?.hostUsername}
                        isCurrentUser={p.username === username}
                        isHost={isHost}
                        isAdminOrMod={!!(isAdmin || isModerator)}
                        isMuted={localMutes.has(p.username)}
                        showHp={showHp}
                        openMenuFor={openMenuFor}
                        setOpenMenuFor={setOpenMenuFor}
                        onKick={isHost && !p.isBot && p.username !== username ? () => handleKickPlayer(p.username) : undefined}
                        onGlobalMute={isHost && !p.isBot && p.username !== username ? () => handleMutePlayer(p.username) : undefined}
                        onLocalMute={p.username !== username ? () => handleLocalMutePlayer(p.username) : undefined}
                        onBan={(isAdmin || isModerator) && p.username !== username ? () => setBanModalTarget(p.username) : undefined}
                      />
                    ))}
                    {Array.from({ length: emptySlots }).map((_, i) => (
                      <PlayerLobbyCard
                        key={`empty-${i}`}
                        player={null}
                        index={players.length + i}
                        isCurrentUser={false}
                        isHost={isHost}
                        isAdminOrMod={false}
                        isMuted={false}
                        showHp={false}
                        openMenuFor={null}
                        setOpenMenuFor={() => {}}
                      />
                    ))}
                  </div>
                )}

                {players.length < 2 && (
                  <div className={`flex items-center gap-2.5 px-4 py-3 ${SKETCH} bg-[var(--gg-card)]`}>
                    <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-6 shrink-0" />
                    <span className="font-ui text-sm text-[var(--gg-muted)]">Potrzeba min. 2 graczy, żeby zacząć</span>
                  </div>
                )}

                {/* ── Room settings panel ── */}
                <div className={`overflow-hidden ${CARD} -rotate-[0.3deg]`}>
                  <div className="gg-panel-head">
                    <span className="font-num text-[13px] tracking-[2px] text-white">Ustawienia pokoju</span>
                    <button
                      onClick={() => setShowSettingsModal(true)}
                      className="cursor-pointer border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      {isHost ? 'Zmień ustawienia' : 'Zaproponuj'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2.5 px-4 py-3.5">
                    <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>{roundsLabel}</span>
                    <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>{timeLabel}</span>
                    <span
                      className={`${TAPE} -rotate-1`}
                      style={{ background: modeMeta.color, color: '#141118' }}
                    >
                      <img src={modeMeta.icon} alt="" aria-hidden draggable={false} className="w-3.5" />
                      Tryb: {modeMeta.label}
                    </span>
                    <span className={`${TAPE} rotate-1`} style={{ background: restrictMeta.color, color: restrictMeta.ink }}>
                      Panorama: {restrictMeta.label}
                    </span>
                    {room?.settings?.guessStress && (
                      <span className={`${TAPE} bg-[var(--gg-purple)] text-white`}>
                        Guess Stress −{room.settings.guessStressPercent ?? 25}%
                      </span>
                    )}
                    {room?.settings?.modifiers?.length ? (
                      room.settings.modifiers.map((m) => (
                        <span key={m} className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
                          <ModIcon icon={MODIFIERS[m]?.icon} size={13} />
                          {MODIFIERS[m]?.label ?? m}
                        </span>
                      ))
                    ) : (
                      <span className="inline-flex items-center border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                        Bez modyfikatorów
                      </span>
                    )}
                  </div>
                  <p className="m-0 px-4 pb-3.5 font-ui text-xs text-[var(--gg-meta)]">
                    {isHost
                      ? 'Jesteś hostem — zmień ustawienia, zanim wszyscy klikną „Gotowy”.'
                      : 'Nie jesteś hostem? Kliknij „Zaproponuj”, aby zasugerować zmiany.'}
                  </p>
                </div>

                {/* ── Ready ── */}
                {!myEntry?.ready ? (
                  <button
                    onClick={() => handleReady(true)}
                    disabled={players.length < 2}
                    className="w-full -rotate-[0.4deg] cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] py-4 font-display text-xl uppercase tracking-[1.5px] text-[#141118] shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-1 active:translate-x-1 active:translate-y-1 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Gotowy · {readyCount}/{players.length}
                  </button>
                ) : (
                  <button
                    onClick={() => handleReady(false)}
                    className="w-full rotate-[0.4deg] cursor-pointer rounded-[4px] border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] py-4 font-display text-xl uppercase tracking-[1.5px] text-[var(--gg-lime)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                  >
                    ✓ Gotowy · {readyCount}/{players.length}
                  </button>
                )}
                {isHost && players.length >= 2 && (
                  <span className="gg-meta text-center">
                    Jako host: zaznacz gotowość, żeby rozpocząć 60-sekundowe odliczanie
                  </span>
                )}
              </div>

              {/* ── Chat aside (lg+) ── */}
              {showChat && (
                <aside className={`hidden min-h-[480px] overflow-hidden rotate-[0.4deg] lg:flex lg:flex-col ${CARD}`}>
                  <ChatPanel
                    messages={chat.filter((m) => !localMutes.has(m.username))}
                    onSend={sendChat}
                    username={username}
                    canChat={!/#guest$/.test(username)}
                  />
                </aside>
              )}
            </div>
          </div>
        </div>

        {/* Mobile/tablet chat overlay */}
        {showChat && (
          <div className="fixed inset-0 z-40 flex flex-col bg-[var(--gg-card)] lg:hidden">
            <ChatPanel messages={chat.filter((m) => !localMutes.has(m.username))} onSend={sendChat} username={username} onClose={() => setShowChat(false)} canChat={!/#guest$/.test(username)} />
          </div>
        )}
      </div>
    )
  }

  // ── Finished ───────────────────────────────────────────────────────────────

  if (phase === 'finished') return (
    <GamePodium
      results={finalResults}
      username={username}
      gameId={roomCode}
      onPlayAgain={() => { setPhase('lobby'); setFinalResults([]) }}
      onLeave={leaveRoom}
      botSettlement={botSettlement}
    />
  )

  // ── Round Results ──────────────────────────────────────────────────────────

  if (phase === 'round-results') {
    const myResult = roundResults.find((r) => r.username === username)
    const sortedResults = [...roundResults].sort((a, b) => b.score - a.score)
    const nextRoundFmt = nextRoundIn != null && nextRoundIn > 0
      ? `${String(Math.floor(nextRoundIn / 60)).padStart(2, '0')}:${String(nextRoundIn % 60).padStart(2, '0')}`
      : null
    const PLACE_BG = [YELLOW, '#D9DEE8', '#D69A5B']

    return (
      <div className="relative flex flex-col bg-[var(--gg-paper)]" style={{ height: 'calc(100dvh - 3.5rem)' }}>
        <ArenaGridBG />

        {socketDisconnected && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[rgb(11_7_19_/_0.8)]">
            <div className={`flex flex-col items-center gap-2 px-8 py-6 text-center ${CARD} -rotate-1`}>
              <img src={ggArt('blobBroken')} alt="" aria-hidden draggable={false} className="w-16" />
              <div className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-pink)]">Utracono połączenie</div>
              <span className="gg-meta">Trwa ponowne łączenie…</span>
            </div>
          </div>
        )}

        <div className="relative z-10 h-full overflow-y-auto">
          <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8">

            {/* Header */}
            <div className="mb-5 flex flex-wrap items-center gap-3.5">
              <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
                Wyniki rundy {roundNumber}/{totalRounds}
              </span>
              <h1
                className="m-0 font-display text-[clamp(1.4rem,3.4vw,2.25rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
                style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
              >
                Piętro {roundPanorama?.floor ?? '—'}
              </h1>
              <span className="flex-1" />
              {nextRoundFmt ? (
                <span
                  className="border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-1.5 font-mono text-[13px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
                  style={{ animation: 'ggtick 1s ease-in-out infinite' }}
                >
                  Następna za <span className="font-num text-base">{nextRoundFmt}</span>
                </span>
              ) : (
                <span className="gg-meta" style={{ animation: 'ggpulse 1.5s ease-in-out infinite' }}>
                  Następna za chwilę…
                </span>
              )}
            </div>

            <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(300px,1.2fr)_minmax(300px,1fr)]">
              {/* Map */}
              <div className="relative min-h-[380px] -rotate-[0.4deg]">
                <span className={`${TAPE} absolute -top-3 left-3 z-20 bg-[var(--gg-cyan)] text-[#141118]`}>
                  Pinezki wszystkich graczy
                </span>
                {myResult && myResult.distance !== null && !myResult.wrongFloor && (
                  <span
                    className={`${TAPE} absolute -bottom-3 left-3 z-20 bg-[var(--gg-pink)] text-white`}
                    style={{ animation: 'ggfadeinup 0.4s ease-out' }}
                  >
                    Ty · {Math.round(myResult.distance)} m od celu
                  </span>
                )}
                {myResult?.wrongFloor && (
                  <span
                    className={`${TAPE} absolute -bottom-3 left-3 z-20 bg-[var(--gg-pink)] text-white`}
                    style={{ animation: 'ggfadeinup 0.4s ease-out' }}
                  >
                    Ty · złe piętro
                  </span>
                )}
                {roundPanorama && (
                  <RoundResultsMap
                    results={roundResults}
                    panorama={roundPanorama}
                    selfUsername={username}
                  />
                )}
              </div>

              {/* Scoreboard */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="gg-meta">Tablica wyników</span>
                  <span className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>+XP za dokładność</span>
                  <span className="gg-rule flex-1" />
                </div>

                {sortedResults.map((r, i) => (
                  <div
                    key={r.username}
                    className={`flex items-center gap-3 px-3.5 py-3 ${CARD} ${i % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.3deg]'}`}
                    style={{
                      borderColor: r.username === username ? PINK : undefined,
                      opacity: r.eliminated ? 0.6 : 1,
                      animation: `ggfadeinup 0.35s ${i * 0.07}s both ease-out`,
                    }}
                  >
                    <span
                      className="flex h-8 w-8 flex-none items-center justify-center border-2 border-[var(--gg-edge)] font-num text-[15px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
                      style={{ background: PLACE_BG[i] ?? 'var(--gg-paper)', color: PLACE_BG[i] ? '#141118' : 'var(--gg-muted)' }}
                    >
                      {i + 1}
                    </span>
                    <span className="flex-none" style={{ filter: 'drop-shadow(2px 3px 0 var(--gg-shadow))' }}>
                      <UserAvatar username={r.username} avatarUrl={r.avatarUrl} frameEffect={r.frameEffect} size={38} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-ui text-sm font-bold text-[var(--gg-ink)]">
                          {r.displayName || r.username}
                        </span>
                        {r.username === username && <span className="gg-meta">(ty)</span>}
                        {r.title && (
                          <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[1px] text-white">
                            {r.title}
                          </span>
                        )}
                        {r.eliminated && (
                          <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[1px] text-white">
                            Wyel.
                          </span>
                        )}
                      </span>
                      <span
                        className="mt-0.5 block font-mono text-[10px] uppercase tracking-[1px]"
                        style={{ color: r.wrongFloor ? PINK : 'var(--gg-meta)' }}
                      >
                        {r.wrongFloor ? 'złe piętro — bez punktów' : r.distance !== null ? `${Math.round(r.distance)} m od celu` : '—'}
                      </span>
                      {showHp && !r.eliminated && (
                        <span className="mt-1.5 block max-w-[120px]"><HpBar hp={r.hp} /></span>
                      )}
                    </span>
                    <span className="flex flex-none flex-col items-end gap-1">
                      <span
                        className="font-num text-lg leading-none"
                        style={{ color: scoreColor(r.score), animation: `ggslideup 0.45s ${i * 0.07 + 0.1}s both` }}
                      >
                        +{r.score}
                      </span>
                      <span className="font-num text-[13px] leading-none text-[var(--gg-muted)]">
                        {r.totalScore.toLocaleString('pl-PL')}
                      </span>
                    </span>
                  </div>
                ))}

                {sortedResults.length === 0 && (
                  <div className={`flex flex-col items-center gap-2 px-5 py-9 ${SKETCH} bg-[var(--gg-card)]`}>
                    <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-12 opacity-70" />
                    <span className="gg-meta">Wyniki wejdą z socketa</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Playing ────────────────────────────────────────────────────────────────

  const allPlayersInGame = room?.players ?? []
  const myPlayerData = allPlayersInGame.find((p) => p.username === username)
  const myScore = myPlayerData?.score ?? 0
  const myHp = myPlayerData?.hp ?? 2000
  const myFrameEffect = myPlayerData?.frameEffect
  const myAvatarUrl = myPlayerData?.avatarUrl
  const sortedPlayers = [...allPlayersInGame].sort((a, b) => b.score - a.score)
  const isLowTime = timeLeft !== null && timeLeft <= 10

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[#1B1524]">
      {currentPanorama && <PanoramaViewer panoramaPath={currentPanorama.panoramaPath} className="h-full w-full" modifiers={activeModifiers} gamemode={restriction as 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'} initialYaw={currentPanorama.initialYaw} />}
      {activeBotKey && botTaunt && <BotTauntBubble botKey={botTaunt.botKey} text={botTaunt.text} />}
      <span aria-hidden className="gg-dots pointer-events-none absolute inset-0 mix-blend-overlay opacity-40" />
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 140px rgb(0 0 0 / 0.7)' }} />

      {socketDisconnected && (
        <div className="absolute inset-0 z-[200] flex items-center justify-center bg-[rgb(11_7_19_/_0.8)]">
          <div className={`flex flex-col items-center gap-2 px-8 py-6 text-center ${CARD} -rotate-1`}>
            <img src={ggArt('blobBroken')} alt="" aria-hidden draggable={false} className="w-16" />
            <div className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-pink)]">Utracono połączenie</div>
            <span className="gg-meta">Trwa ponowne łączenie…</span>
          </div>
        </div>
      )}
      {showLeaveConfirm && (
        <div className="absolute inset-0 z-50">
          <LeaveConfirmModal
            onLeave={leaveRoom}
            onStay={() => setShowLeaveConfirm(false)}
            message="Opuszczenie gry w trakcie rundy spowoduje rozłączenie z pokojem."
          />
        </div>
      )}

      {/* TOP LEFT: Round plate + active modifiers */}
      <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-2.5">
        <span className={`-rotate-[1.5deg] px-3.5 py-2 ${PLATE}`}>
          <span className="font-num text-base tracking-[2px] text-white">
            Runda {roundNumber}/{totalRounds}
          </span>
        </span>
        {showHp && (
          <span className={`inline-flex items-center gap-2 px-3 py-1.5 ${PLATE}`}>
            <img src={ggArt('pixelHeart')} alt="HP" draggable={false} className="w-[18px]" />
            <span className="font-num text-[15px] leading-none" style={{ color: hpColor(myHp) }}>{myHp}</span>
            <span className="font-mono text-[9px] font-bold tracking-[1px] text-[#9587AE]">HP</span>
          </span>
        )}
        {activeModifiers.length > 0 && (
          <div className="hidden max-w-[240px] flex-wrap gap-1.5 sm:flex">
            {activeModifiers.map((m) => {
              const mod = MODIFIERS[m]
              return (
                <span key={m} className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                  <ModIcon icon={mod?.icon} size={13} />
                  {mod?.label ?? m}
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* TOP CENTER: Timer */}
      {timeLeft !== null && (
        <span
          className="absolute left-1/2 top-3 z-10 -translate-x-1/2 border-[3px] border-[var(--gg-edge)] px-4 py-1.5 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]"
          style={{ background: isLowTime ? PINK : YELLOW, animation: 'ggtick 1s ease-in-out infinite' }}
        >
          <span className="font-num text-[22px] leading-none" style={{ color: isLowTime ? '#ffffff' : '#141118' }}>
            {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
          </span>
        </span>
      )}

      {/* TOP RIGHT: My score plate + chat toggle */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
        <span className={`flex items-center gap-2.5 px-3 py-1.5 ${PLATE}`}>
          <span className="hidden shrink-0 sm:block">
            <UserAvatar username={username} avatarUrl={myAvatarUrl} frameEffect={myFrameEffect} size={30} />
          </span>
          <span className="min-w-0">
            <span className="hidden max-w-[90px] truncate font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:block">
              Ty · {username}
            </span>
            <span className="block font-num text-base leading-none text-white">{myScore.toLocaleString('pl-PL')}</span>
          </span>
        </span>
        <button
          onClick={() => setShowChat(!showChat)}
          aria-pressed={showChat}
          aria-label="Czat"
          className={`flex h-10 w-10 cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-y-0.5 ${showChat ? 'bg-[var(--gg-pink)]' : 'bg-[var(--gg-deep)]'}`}
        >
          <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-6" />
        </button>
      </div>

      {/* RIGHT PANEL: Live leaderboard (desktop).
          Height-capped, because it shares the right-hand column with the map
          button below it — at ten players an uncapped list would grow straight
          into it. */}
      {sortedPlayers.length > 1 && (
        <div
          className="absolute z-10 hidden sm:flex sm:flex-col"
          style={{ top: '76px', right: '12px', width: '230px', maxHeight: 'calc(100dvh - 220px)' }}
        >
          <div className={`flex min-h-0 flex-col overflow-hidden ${CARD}`}>
            <div className="gg-panel-head py-2">
              <span className="flex items-center gap-2">
                <span aria-hidden className="h-2 w-2 border border-[#141118] bg-[var(--gg-pink)]" style={{ animation: 'ggpulse 2s ease-in-out infinite' }} />
                <span className="font-num text-xs tracking-[2px] text-white">Ranking na żywo</span>
              </span>
              <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-6" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
            {sortedPlayers.map((p, i) => (
              <div
                key={p.socketId}
                className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3 py-2 last:border-b-0"
                style={{
                  background: p.username === username ? 'rgb(255 61 154 / 0.12)' : 'transparent',
                  borderLeft: p.username === username ? `4px solid ${PINK}` : undefined,
                  opacity: p.eliminated ? 0.45 : 1,
                }}
              >
                <span className="w-4 flex-none text-center font-num text-[13px] text-[var(--gg-meta)]">{i + 1}</span>
                <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                    {p.displayName || p.username}
                  </span>
                  {(gamemode === 'health_loss' || gamemode === 'best_score') && p.eliminated && (
                    <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">Wyeliminowany</span>
                  )}
                </span>
                <span className="flex flex-none flex-col items-end gap-1">
                  <span className="font-num text-[13px] leading-none text-[var(--gg-yellow)]">{p.score.toLocaleString('pl-PL')}</span>
                  {gamemode === 'health_loss' && !p.eliminated && (
                    <span className="flex items-center gap-1.5">
                      <span className="relative block h-[7px] w-10 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                        <span
                          className="absolute inset-y-px left-px"
                          style={{ width: `calc(${Math.max(0, Math.min(100, (p.hp / 2000) * 100))}% - 2px)`, background: hpColor(p.hp) }}
                        />
                      </span>
                      <span className="font-num text-[10px] leading-none tabular-nums" style={{ color: hpColor(p.hp) }}>{p.hp}</span>
                    </span>
                  )}
                </span>
              </div>
            ))}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM RIGHT: Map button.
          It used to sit bottom-LEFT while the panel it opens is bottom-RIGHT, so
          the map appeared to jump across the screen on the first click — and it
          disagreed with the solo and guest games, which have always had it on
          the right. Same corner, same geometry as those two now, so the panel
          grows out of the thumbnail instead of teleporting. */}
      {!showMap && (
        <button
          onClick={openMap}
          aria-label="Otwórz mapę"
          className="gg-graph absolute bottom-5 right-4 z-10 flex h-[78px] w-[78px] cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] p-0 shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150 hover:-rotate-2 hover:scale-105 sm:bottom-[18px] sm:right-[18px] sm:h-[104px] sm:w-[104px]"
        >
          <img src={MAP_THUMBNAIL_SRC} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover opacity-25" />
          <img src={ggArt('crosshair')} alt="" aria-hidden draggable={false} className="relative w-9 sm:w-[60px]" />
          <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 -rotate-2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118]">
            Mapa
          </span>
        </button>
      )}

      {/* Map panel — full-width bottom sheet on phones, right-hand side panel on sm+ */}
      {showMap && (
        <div
          className="absolute bottom-0 right-0 z-20 flex h-[min(72dvh,560px)] w-full flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] sm:bottom-4 sm:right-4 sm:h-[min(84dvh,760px)] sm:w-[42vw] sm:min-w-[360px] sm:max-w-[520px] sm:shadow-[0_0_0_3px_var(--gg-halo),7px_9px_0_rgb(0_0_0_/_0.55)]"
          style={{ animation: 'ggslideup 0.2s ease-out' }}
        >
          <div className="gg-panel-head shrink-0 py-2">
            <span className="flex min-w-0 items-center gap-2.5">
              <img src={ggArt('crosshair')} alt="" aria-hidden draggable={false} className="w-7 flex-none" />
              <span className="font-num text-[13px] tracking-[2px] text-white">Mapa</span>
              {!hasGuessed && (
                <span className="hidden truncate font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:inline">
                  Wskaż miejsce i zatwierdź
                </span>
              )}
            </span>
            <button
              aria-label="Zamknij mapę"
              className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-lg font-bold leading-none text-[var(--gg-ink)] shadow-[2px_3px_0_rgb(0_0_0_/_0.5)] transition-colors hover:text-[var(--gg-pink)]"
              onClick={() => setShowMap(false)}
            >
              ×
            </button>
          </div>
          <FloorPlanMap onGuess={handleGuess} hasGuessed={hasGuessed} className="min-h-0 flex-1" />
        </div>
      )}

      {/* Chat panel */}
      {showChat && (
        <div className="absolute bottom-0 right-0 top-0 z-20 flex w-full flex-col border-l-[3px] border-[var(--gg-edge)] sm:w-80">
          <ChatPanel
            messages={chat.filter((m) => !localMutes.has(m.username))}
            onSend={sendChat}
            username={username}
            onClose={() => setShowChat(false)}
            canChat={!/#guest$/.test(username)}
          />
        </div>
      )}

      {/* BOTTOM CENTER: Hint + Leave */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        {hasGuessed ? (
          <span className={`${TAPE} -rotate-1 bg-[var(--gg-lime)] text-[#141118]`}>
            Zgadnięto! Czekam na {allPlayersInGame.length > 2 ? 'innych' : 'przeciwnika'}…
          </span>
        ) : !hasOpenedMap ? (
          <span className={`${TAPE} rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
            <span className="hidden sm:inline">Przeciągnij panoramę · otwórz mapę, aby wskazać</span>
            <span className="sm:hidden">Otwórz mapę, aby wskazać</span>
          </span>
        ) : null}
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="cursor-pointer border-0 border-b-[3px] border-dashed border-[#9587AE] bg-transparent px-1 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#C2B2D8] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          Opuść
        </button>
      </div>
    </div>
  )
}
