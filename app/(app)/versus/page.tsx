'use client'

import React, { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useSession } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import { FLOOR_MAP_IMAGES } from '@/lib/constants'
import type { Floor, Building } from '@/lib/constants'
import {
  Swords, Users, Check, X, Send, Map, Copy,
  Lock, Globe, ArrowLeft, Crown, MessageSquare,
  RefreshCw, Hash, AlertCircle, VolumeX, Clock, Plus, Zap,
  LogOut, MoreVertical, Target, Heart, Trophy,
  Star, ShieldAlert, UserX, Gift, Settings, Play, UserPlus,
  Grid2x2, Contrast, CloudFog, Crop, ZoomIn, FlipHorizontal, SunMoon,
  PlayCircle, CheckCircle, ArrowRight, Loader2,
} from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { UserAvatar } from '@/components/UserAvatar'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import AdBanner from '@/components/ads/AdBanner'
import RewardedAdModal from '@/components/ads/RewardedAdModal'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'

const MODIFIER_ICONS: Record<string, React.ReactNode> = {
  Grid2x2:        <Grid2x2 className="h-3.5 w-3.5" />,
  Contrast:       <Contrast className="h-3.5 w-3.5" />,
  CloudFog:       <CloudFog className="h-3.5 w-3.5" />,
  Crop:           <Crop className="h-3.5 w-3.5" />,
  ZoomIn:         <ZoomIn className="h-3.5 w-3.5" />,
  FlipHorizontal: <FlipHorizontal className="h-3.5 w-3.5" />,
  SunMoon:        <SunMoon className="h-3.5 w-3.5" />,
}

const MAP_THUMBNAIL_SRC = FLOOR_MAP_IMAGES['WF-1'][1] ?? '/maps/gg_floor_1.png'

// ── Types ──────────────────────────────────────────────────────────────────────

interface Player {
  socketId: string
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  ready: boolean
  score: number
  hp: number
  eliminated: boolean
}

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

interface PodiumEntry {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  totalScore: number
  coinsEarned: number
  gemsEarned: number
  xpEarned: number
  rank: number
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
  if (score >= 400) return '#10b981'
  if (score >= 200) return '#f59e0b'
  return '#ef4444'
}

function formatTime(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return m > 0 ? `${m}:${sec.toString().padStart(2, '0')}` : `${sec}s`
}

// ── Post-round read-only map with all guess pins ──────────────────────────────

const PLAYER_COLORS = ['#e11d48', '#3b82f6', '#f59e0b', '#10b981', '#a855f7', '#06b6d4', '#f97316', '#84cc16']

function RoundResultsMap({
  results,
  panorama,
}: {
  results: PlayerRoundResult[]
  panorama: { floor: number; x: number; y: number }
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
    <div className="flex flex-col h-full rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
      {/* Floor tabs */}
      <div className="flex border-b border-slate-700/60 shrink-0">
        {[1, 2, 3, 4, 5].map((f) => (
          <button
            key={f}
            onClick={() => setActiveFloor(f as Floor)}
            className={`flex-1 py-2 text-xs font-semibold transition-colors ${activeFloor === f ? 'bg-indigo-600/30 text-indigo-300' : 'text-slate-500 hover:text-slate-300'}`}
          >
            P{f}
            {f === panorama.floor && <span className="ml-1 text-[9px] text-indigo-400">★</span>}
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
        {/* eslint-disable-next-line @next/next/no-img-element */}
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
                  stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]} strokeWidth="1.5" strokeDasharray="5,3" opacity="0.6"
                />
              )
            })}
          </svg>
        )}

        {/* Correct location pin */}
        {activeFloor === panorama.floor && (
          <div className="absolute pointer-events-none" style={{ left: correctScreen.x, top: correctScreen.y, transform: 'translate(-50%, -100%)', zIndex: 22 }}>
            <svg width="22" height="30" viewBox="0 0 28 38" fill="none" style={{ filter: 'drop-shadow(0 2px 6px rgba(99,102,241,0.7))' }}>
              <path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.6 22.75 13.15 23.325a1.2 1.2 0 001.7 0C15.4 36.75 28 23.625 28 14 28 6.268 21.732 0 14 0z" fill="#6366f1" />
              <path d="M9 14l3.5 3.5L19 10" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        )}

        {/* Player guess pins */}
        {guessesOnFloor.map((r, i) => {
          const gs = toScreen(r.guessX!, r.guessY!)
          const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
          return (
            <div key={r.username} className="absolute pointer-events-none" style={{ left: gs.x, top: gs.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}>
              <svg width="18" height="24" viewBox="0 0 28 38" fill="none" style={{ filter: `drop-shadow(0 2px 4px ${color}80)` }}>
                <path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.6 22.75 13.15 23.325a1.2 1.2 0 001.7 0C15.4 36.75 28 23.625 28 14 28 6.268 21.732 0 14 0z" fill={color} />
                <circle cx="14" cy="14" r="5" fill="white" opacity="0.9" />
              </svg>
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full mb-0.5 whitespace-nowrap text-[9px] font-bold px-1 py-0.5 rounded"
                style={{ background: color, color: 'white' }}>
                {r.displayName || r.username}
              </div>
            </div>
          )
        })}
      </div>

      {/* Legend */}
      <div className="px-3 py-2 border-t border-slate-700/40 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <svg width="10" height="14" viewBox="0 0 28 38" fill="none"><path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.6 22.75 13.15 23.325a1.2 1.2 0 001.7 0C15.4 36.75 28 23.625 28 14 28 6.268 21.732 0 14 0z" fill="#6366f1" /></svg>
          Odpowiedź
        </div>
        {results.filter((r) => r.guessX !== undefined).map((r, i) => (
          <div key={r.username} className="flex items-center gap-1.5 text-xs text-slate-400">
            <svg width="10" height="14" viewBox="0 0 28 38" fill="none"><path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.6 22.75 13.15 23.325a1.2 1.2 0 001.7 0C15.4 36.75 28 23.625 28 14 28 6.268 21.732 0 14 0z" fill={PLAYER_COLORS[i % PLAYER_COLORS.length]} /></svg>
            {r.displayName || r.username}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Decorative Background ─────────────────────────────────────────────────────

function ArenaGridBG() {
  return (
    <div
      className="fixed inset-0 pointer-events-none"
      style={{
        backgroundImage: `
          linear-gradient(0deg, transparent calc(100% - 1px), rgba(99,102,241,0.06) calc(100% - 1px)),
          linear-gradient(90deg, transparent calc(100% - 1px), rgba(99,102,241,0.06) calc(100% - 1px))
        `,
        backgroundSize: '64px 64px',
        opacity: 0.7,
      }}
    />
  )
}

// ── VS Divider ────────────────────────────────────────────────────────────────

function VsDivider() {
  return (
    <div className="flex flex-col items-center gap-2 shrink-0 select-none">
      <div className="w-px flex-1 bg-gradient-to-b from-transparent via-indigo-500/40 to-transparent" />
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center font-black text-sm"
        style={{
          background: 'radial-gradient(circle, rgba(99,102,241,0.25) 0%, rgba(99,102,241,0.05) 100%)',
          border: '1px solid rgba(99,102,241,0.5)',
          boxShadow: '0 0 16px rgba(99,102,241,0.3)',
          color: '#818cf8',
        }}
      >
        VS
      </div>
      <div className="w-px flex-1 bg-gradient-to-b from-transparent via-indigo-500/40 to-transparent" />
    </div>
  )
}

// ── HP Bar ────────────────────────────────────────────────────────────────────

function HpBar({ hp, max = 2000 }: { hp: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100))
  const color = pct > 50 ? '#10b981' : pct > 25 ? '#f59e0b' : '#ef4444'
  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-0.5">
        <span className="text-[9px] text-slate-500 font-mono">HP</span>
        <span className="text-[9px] font-bold" style={{ color }}>{hp}</span>
      </div>
      <div className="w-full h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.08)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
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
      className="absolute top-8 right-0 z-50 rounded-xl shadow-2xl overflow-hidden min-w-[160px]"
      style={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)' }}
    >
      {isHost && onKick && (
        <button
          onClick={() => { onKick(); onClose() }}
          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-rose-400 hover:bg-rose-500/10 transition-colors text-sm"
        >
          <UserX className="h-3.5 w-3.5" />
          Wyrzuć
        </button>
      )}
      {isHost && onGlobalMute && (
        <button
          onClick={() => { onGlobalMute(); onClose() }}
          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-amber-400 hover:bg-amber-500/10 transition-colors text-sm"
        >
          <VolumeX className="h-3.5 w-3.5" />
          Wycisz (globalnie)
        </button>
      )}
      {isAdminOrMod && onBan && (
        <button
          onClick={() => { onBan(); onClose() }}
          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-rose-500 hover:bg-rose-500/10 transition-colors text-sm"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Ban
        </button>
      )}
      <button
        onClick={() => { onLocalMute(); onClose() }}
        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-slate-400 hover:bg-slate-700/50 transition-colors text-sm"
      >
        <VolumeX className="h-3.5 w-3.5" />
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
}

function PlayerLobbyCard({
  player, isCurrentUser, isHost, playerIsHost, isAdminOrMod, isMuted, showHp,
  openMenuFor, setOpenMenuFor, onKick, onGlobalMute, onLocalMute, onBan,
  emptyLabel = 'Puste miejsce',
}: PlayerLobbyCardProps) {
  if (!player) {
    return (
      <div
        className="flex items-center gap-3 rounded-2xl p-4 transition-colors"
        style={{ background: 'rgba(255,255,255,0.015)', border: '1px dashed rgba(255,255,255,0.07)', minHeight: '88px' }}
      >
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
          style={{ border: '1.5px dashed rgba(255,255,255,0.1)' }}
        >
          <Plus className="h-4 w-4 text-slate-700" />
        </div>
        <p className="text-slate-600 text-sm">{emptyLabel}</p>
      </div>
    )
  }

  const isReady = !player.eliminated && player.ready
  const isElim = player.eliminated
  const accentColor = isElim ? '#ef4444' : isReady ? '#10b981' : '#6366f1'
  const borderColor = isElim ? 'rgba(239,68,68,0.3)' : isReady ? 'rgba(16,185,129,0.4)' : 'rgba(99,102,241,0.2)'
  const bgColor = isElim ? 'rgba(239,68,68,0.04)' : isReady ? 'rgba(16,185,129,0.05)' : 'rgba(255,255,255,0.04)'

  const menuOpen = openMenuFor === player.username
  const canShowMenu = !isCurrentUser && (isHost || isAdminOrMod || !!onLocalMute)

  return (
    <div
      className="relative flex items-center gap-3 rounded-2xl p-4 transition-all duration-200"
      style={{ background: bgColor, border: `1px solid ${borderColor}`, opacity: isElim ? 0.65 : 1, minHeight: '88px' }}
    >
      {/* Top-right: ready check + 3-dot menu */}
      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
        {isReady && (
          <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: '#10b981' }}>
            <Check className="h-3 w-3 text-white" />
          </div>
        )}
        {canShowMenu && (
          <div className="relative">
            <button
              onClick={() => setOpenMenuFor(menuOpen ? null : player.username)}
              className="p-1 rounded-lg text-slate-600 hover:text-slate-300 hover:bg-slate-800 transition-colors"
            >
              <MoreVertical className="h-3.5 w-3.5" />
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
      </div>

      {/* Avatar with host crown */}
      <div className="relative shrink-0">
        <div className="rounded-full" style={{ outline: `2px solid ${borderColor}`, outlineOffset: '2px' }}>
          <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={52} />
        </div>
        {playerIsHost && (
          <div
            className="absolute -top-1 -left-1 w-5 h-5 rounded-full flex items-center justify-center"
            style={{ background: '#f59e0b', boxShadow: '0 0 8px rgba(245,158,11,0.4)' }}
          >
            <Crown className="h-2.5 w-2.5 text-white" />
          </div>
        )}
        {isElim && (
          <div className="absolute inset-0 rounded-full flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.6)' }}>
            <X className="h-4 w-4 text-red-400" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 pr-6">
        <div className="flex items-center gap-1">
          <span className={`font-bold text-sm leading-tight truncate ${isCurrentUser ? 'text-indigo-400' : 'text-slate-100'}`}>
            {player.displayName || player.username}
          </span>
          {isCurrentUser && <span className="text-[10px] text-slate-600 shrink-0">(ty)</span>}
        </div>
        {player.title && (
          <div className="mt-0.5">
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: 'rgba(99,102,241,0.18)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)' }}
            >
              {player.title}
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: accentColor }} />
          <span className="text-[11px] font-medium" style={{ color: accentColor }}>
            {isElim ? 'Wyeliminowany' : isReady ? 'Gotowy' : 'Czeka…'}
          </span>
        </div>
        {showHp && !isElim && (
          <div className="mt-1.5 max-w-[90px]">
            <HpBar hp={player.hp} />
          </div>
        )}
        {isMuted && (
          <div className="mt-0.5 flex items-center gap-1">
            <VolumeX className="h-3 w-3 text-slate-600" />
            <span className="text-[10px] text-slate-600">Wyciszony</span>
          </div>
        )}
      </div>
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
      <div className="flex justify-between items-center mb-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</label>
        <span className="text-sm font-black text-indigo-300">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider-thumb w-full h-1.5 rounded-full appearance-none cursor-pointer outline-none"
        style={{
          background: `linear-gradient(to right, #6366f1 ${pct}%, rgba(255,255,255,0.1) ${pct}%)`,
        }}
      />
    </div>
  )
}

// ── Game Mode Button ──────────────────────────────────────────────────────────

const GAMEMODE_META = {
  standard: { label: 'Standard', icon: Target, desc: 'Klasyczne punkty', color: '#818cf8' },
  health_loss: { label: 'Utrata HP', icon: Heart, desc: 'Strać HP za błędy', color: '#f87171', gemBonus: 25 },
  best_score: { label: 'Najlepszy wynik', icon: Trophy, desc: 'Eliminacja po rundzie', color: '#fbbf24', gemBonus: 20 },
} as const

const RESTRICTION_META = {
  none:            { label: 'Brak',      desc: 'Pełna swoboda',       color: '#64748b', gemBonus: 0  },
  no_zoom:         { label: 'Bez zoomu', desc: 'Brak scrollowania',   color: '#22d3ee', gemBonus: 20 },
  no_move:         { label: 'Bez ruchu', desc: 'Brak obrotu kamery',  color: '#a78bfa', gemBonus: 25 },
  no_move_no_zoom: { label: 'Hardcore',  desc: 'Brak ruchu i zoomu',  color: '#f87171', gemBonus: 50 },
} as const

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

function RoomCard({ room, onJoin }: { room: RoomInfo; onJoin: (code: string) => void }) {
  const waiting = room.status === 'waiting'
  const playing = room.status === 'playing'
  const isFull = room.currentPlayers >= room.maxPlayers
  const meta = GAMEMODE_META[room.gamemode as keyof typeof GAMEMODE_META] ?? GAMEMODE_META.standard
  const Icon = meta.icon

  return (
    <div
      className="rounded-xl p-4 mb-2 transition-all duration-150 hover:scale-[1.01] cursor-pointer"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {room.isPrivate
              ? <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              : <Globe className="h-3.5 w-3.5 text-slate-600 shrink-0" />}
            <span className="font-bold text-sm text-slate-100 truncate">{room.name || `Pokój ${room.code}`}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Icon className="h-3 w-3 shrink-0" style={{ color: meta.color }} />
            <span className="text-xs text-slate-500">{meta.label}</span>
          </div>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
          waiting ? 'text-emerald-400 bg-emerald-400/10 border border-emerald-400/20'
          : playing ? 'text-amber-400 bg-amber-400/10 border border-amber-400/20'
          : 'text-slate-500 bg-slate-700/40 border-2 border-[var(--gg-edge)]'
        }`}>
          {waiting ? 'Czeka' : playing ? 'W grze' : 'Skończona'}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex -space-x-2">
          {room.players.slice(0, 5).map((p, i) => (
            <div key={i} className="ring-2 ring-slate-950 rounded-full shrink-0">
              <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={28} />
            </div>
          ))}
          {room.currentPlayers > 5 && (
            <div className="w-7 h-7 rounded-full bg-slate-700 ring-2 ring-slate-950 flex items-center justify-center shrink-0">
              <span className="text-[8px] font-bold text-slate-400">+{room.currentPlayers - 5}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 font-semibold">{room.currentPlayers}/{room.maxPlayers}</span>
          <button
            disabled={isFull || !waiting}
            onClick={() => onJoin(room.code)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-30 disabled:cursor-not-allowed min-h-[36px]"
          >
            Dołącz
          </button>
        </div>
      </div>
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <style>{`.slider-thumb::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:#6366f1;cursor:pointer;border:2px solid rgba(255,255,255,0.2);}.slider-thumb::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#6366f1;cursor:pointer;border:2px solid rgba(255,255,255,0.2);border:none;}`}</style>
      <div
        className="w-full sm:max-w-md shadow-2xl rounded-t-2xl sm:rounded-2xl"
        style={{ background: '#0f0f1a', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <h2 className="font-bold text-lg text-slate-100">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Room name */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nazwa pokoju</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              placeholder="Pokój gracza"
              className="mt-1.5 w-full rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/60"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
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
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Tryb gry</label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.entries(GAMEMODE_META) as [keyof typeof GAMEMODE_META, typeof GAMEMODE_META[keyof typeof GAMEMODE_META]][]).map(([k, meta]) => {
                const Icon = meta.icon
                const active = gamemode === k
                return (
                  <button
                    key={k}
                    onClick={() => setGamemode(k)}
                    className="flex flex-col items-center gap-2 py-3 px-2 rounded-xl transition-all"
                    style={{
                      background: active ? `${meta.color}15` : 'rgba(255,255,255,0.04)',
                      border: active ? `1px solid ${meta.color}60` : '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <Icon className="h-5 w-5" style={{ color: active ? meta.color : '#64748b' }} />
                    <span className="text-[10px] font-semibold text-center leading-tight" style={{ color: active ? meta.color : '#64748b' }}>
                      {meta.label}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-slate-600 mt-1.5 text-center">{GAMEMODE_META[gamemode].desc}</p>
          </div>

          {/* Restriction */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Tryb panoramy</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(RESTRICTION_META) as [keyof typeof RESTRICTION_META, typeof RESTRICTION_META[keyof typeof RESTRICTION_META]][]).map(([k, meta]) => {
                const active = restriction === k
                return (
                  <button
                    key={k}
                    onClick={() => setRestriction(k)}
                    className="flex flex-col gap-0.5 p-2.5 rounded-xl text-left transition-all"
                    style={{
                      background: active ? `${meta.color}18` : 'rgba(255,255,255,0.04)',
                      border: active ? `1px solid ${meta.color}60` : '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <span className="text-xs font-semibold" style={{ color: active ? meta.color : '#94a3b8' }}>{meta.label}</span>
                    <span className="text-[10px]" style={{ color: active ? meta.color + 'aa' : '#475569' }}>{meta.desc}</span>
                    {meta.gemBonus > 0 && (
                      <span className="text-[10px] font-semibold" style={{ color: active ? '#22d3ee' : '#334155' }}>+{meta.gemBonus}% 💎</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Modifiers */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Modyfikatory</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(MODIFIERS) as [ModifierKey, typeof MODIFIERS[ModifierKey]][]).map(([key, conf]) => {
                const active = modifiers.includes(key)
                return (
                  <button
                    key={key}
                    onClick={() => toggleModifier(key)}
                    className="flex flex-col gap-1 p-2.5 rounded-xl text-left transition-all"
                    style={{
                      background: active ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.04)',
                      border: active ? '1px solid rgba(99,102,241,0.5)' : '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <div className="flex items-center gap-1.5" style={{ color: active ? '#818cf8' : '#94a3b8' }}>
                      {MODIFIER_ICONS[conf.icon]}
                      <span className="text-xs font-semibold">{conf.label}</span>
                    </div>
                    <span className="text-[10px]" style={{ color: active ? '#6366f1' : '#475569' }}>
                      +{Math.round(conf.xpBoost * 100)}% XP · +{Math.round(conf.coinsBoost * 100)}% 🪙
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Guess Stress toggle */}
          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer" onClick={() => setGuessStress((v) => !v)}>
              <div
                className="w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0"
                style={{ background: guessStress ? '#4f46e5' : 'rgba(255,255,255,0.1)' }}
              >
                <div
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                  style={{ transform: guessStress ? 'translateX(16px)' : 'translateX(2px)' }}
                />
              </div>
              <div>
                <span className="text-sm text-slate-300 font-semibold">Guess Stress</span>
                <p className="text-xs text-slate-500">Zgadnięcie skraca czas pozostałym graczom</p>
              </div>
            </label>
            {guessStress && (
              <div className="pl-12">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-slate-400">Skrócenie czasu po zgadnięciu</span>
                  <span className="text-xs font-bold text-indigo-400">−{guessStressPercent}%</span>
                </div>
                <input
                  type="range" min={5} max={75} step={5}
                  value={guessStressPercent}
                  onChange={(e) => setGuessStressPercent(Number(e.target.value))}
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer slider-thumb"
                  style={{ background: `linear-gradient(to right, #6366f1 ${((guessStressPercent - 5) / 70) * 100}%, rgba(255,255,255,0.1) ${((guessStressPercent - 5) / 70) * 100}%)` }}
                />
                <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                  <span>5%</span><span>75%</span>
                </div>
              </div>
            )}
          </div>

          {/* Private toggle */}
          <label className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setIsPrivate(!isPrivate)}
              className="w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0"
              style={{ background: isPrivate ? '#4f46e5' : 'rgba(255,255,255,0.1)' }}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                style={{ transform: isPrivate ? 'translateX(16px)' : 'translateX(2px)' }}
              />
            </div>
            <span className="text-sm text-slate-300">Prywatny pokój</span>
          </label>
        </div>
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => onCreate({ name: name || 'Pokój', maxPlayers, isPrivate, gamemode, restriction, rounds, timePerRound: time, modifiers, guessStress, guessStressPercent })}
            className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm transition-colors min-h-[44px]"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm shadow-2xl rounded-2xl" style={{ background: '#0f0f1a', border: '1px solid rgba(239,68,68,0.2)' }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(239,68,68,0.12)' }}>
          <h2 className="font-bold text-lg text-rose-400">Zablokuj gracza</h2>
          <button onClick={onCancel} className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-slate-300">Blokowanie <span className="font-bold text-rose-300">{targetUsername}</span></p>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Czas blokady</label>
            <div className="flex gap-2 mt-2 flex-wrap">
              {[1, 3, 7, 30].map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${days === d ? 'bg-rose-600 text-white' : 'text-slate-400'}`}
                  style={days !== d ? { background: 'rgba(255,255,255,0.05)' } : {}}
                >{d} dni</button>
              ))}
              <button
                onClick={() => setDays(null)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${days === null ? 'bg-rose-700 text-white' : 'text-slate-400'}`}
                style={days !== null ? { background: 'rgba(255,255,255,0.05)' } : {}}
              >Permanentnie</button>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Powód</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              placeholder="Podaj powód blokady…"
              className="mt-2 w-full rounded-xl px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none resize-none"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
              rows={3}
            />
          </div>
        </div>
        <div className="px-5 pb-4 flex gap-2">
          <button onClick={onCancel} className="flex-1 py-2.5 rounded-xl text-slate-300 font-semibold text-sm transition-colors hover:bg-slate-700 min-h-[44px]" style={{ background: 'rgba(255,255,255,0.05)' }}>
            Anuluj
          </button>
          <button
            onClick={() => { onConfirm(days, reason); onCancel() }}
            disabled={!reason.trim()}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors min-h-[44px]"
          >
            Zablokuj
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Leave Confirm Modal ───────────────────────────────────────────────────────

function LeaveConfirmModal({ onLeave, onStay, message }: { onLeave: () => void; onStay: () => void; message?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl p-6" style={{ background: '#0f0f1a', border: '1px solid rgba(255,255,255,0.08)' }}>
        <h2 className="font-bold text-lg text-slate-100 mb-2">Opuścić grę?</h2>
        <p className="text-sm text-slate-400 mb-5">{message ?? 'Jeśli opuścisz teraz, zostaniesz rozłączony z pokojem.'}</p>
        <div className="flex gap-2">
          <button onClick={onStay} className="flex-1 py-2.5 rounded-xl text-slate-300 font-semibold text-sm hover:bg-slate-700 transition-colors min-h-[44px]" style={{ background: 'rgba(255,255,255,0.05)' }}>
            Zostań
          </button>
          <button onClick={onLeave} className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors min-h-[44px]">
            Opuść
          </button>
        </div>
      </div>
    </div>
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

  return (
    <div className="flex flex-col h-full" style={{ background: 'rgba(0,0,0,0.35)', borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="px-4 py-3 flex items-center gap-2 shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <MessageSquare className="h-4 w-4 text-slate-500" />
        <span className="text-sm font-semibold text-slate-300 flex-1">Czat</span>
        {onClose && (
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-200 min-h-[40px] min-w-[40px] flex items-center justify-center">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {grouped.map((g, gi) => (
          g.isSystem ? (
            <p key={gi} className="text-center text-xs text-slate-600 italic">{g.msgs[0].text}</p>
          ) : (
            <div key={gi} className={`flex flex-col gap-0.5 ${g.isOwn ? 'items-end' : 'items-start'}`}>
              {!g.isOwn && <span className="text-[10px] text-slate-500 ml-1">{g.sender}</span>}
              {g.msgs.map((m, mi) => (
                <div
                  key={mi}
                  className={`max-w-[200px] px-3 py-2 text-sm leading-relaxed break-words ${
                    g.isOwn
                      ? `bg-indigo-600 text-white rounded-2xl ${mi === g.msgs.length - 1 ? 'rounded-br-sm' : ''}`
                      : `bg-slate-800 text-slate-200 rounded-2xl ${mi === g.msgs.length - 1 ? 'rounded-bl-sm' : ''}`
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
        <div className="px-3 py-2.5 flex gap-2 shrink-0" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          {onClose && (
            <button onClick={onClose} className="sm:hidden p-2.5 rounded-xl text-slate-400 hover:text-slate-200 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <X className="h-4 w-4" />
            </button>
          )}
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder="Napisz…"
            maxLength={200}
            className="flex-1 rounded-xl px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}
          />
          <button onClick={send} className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center">
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="px-3 py-3 text-xs text-slate-600 text-center shrink-0" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          Goście nie mogą pisać na czacie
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
  const color = secs > 20 ? '#10b981' : secs > 10 ? '#f59e0b' : '#ef4444'

  return (
    <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: `${color}10`, border: `1px solid ${color}40` }}>
      <Clock className="h-4 w-4 shrink-0" style={{ color }} />
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-1">
          <span className="text-xs font-semibold" style={{ color }}>Gra zaczyna się za…</span>
          <span className="text-sm font-black" style={{ color }}>{secs}s</span>
        </div>
        <div className="w-full h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.08)' }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
        </div>
      </div>
    </div>
  )
}

// ── Post-game Podium ──────────────────────────────────────────────────────────

function GamePodium({ results, onPlayAgain, onLeave, username, gameId }: {
  results: PodiumEntry[]
  onPlayAgain: () => void
  onLeave: () => void
  username: string
  gameId: string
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
  const podiumMedals = ['🥈', '🥇', '🥉']
  const podiumRanks = [2, 1, 3]
  const podiumHeights = ['pt-6', 'pt-12', 'pt-0']
  const podiumStyles = [
    { border: 'rgba(148,163,184,0.2)', bg: 'rgba(148,163,184,0.06)' },
    { border: 'rgba(251,191,36,0.3)', bg: 'rgba(251,191,36,0.07)' },
    { border: 'rgba(180,120,60,0.2)', bg: 'rgba(180,120,60,0.06)' },
  ]
  const xpMultiplier = sorted.length > 1 ? 1 + (sorted.length - 1) * 0.1 : 1

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center gap-6 px-4 overflow-y-auto py-8">
      <div className="text-center">
        <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-100">Koniec gry!</h1>
        <p className="text-slate-500 text-sm mt-1">Wyniki końcowe</p>
        {sorted.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 mt-2">
            <Users className="h-3.5 w-3.5 text-indigo-400" />
            <span className="text-xs text-indigo-400 font-semibold">
              {sorted.length} graczy • {xpMultiplier.toFixed(1)}x XP bonus
            </span>
          </div>
        )}
      </div>

      {/* Podium */}
      <div className="grid grid-cols-3 gap-3 items-end w-full max-w-sm">
        {podiumOrder.map((player, pi) => {
          const rank = podiumRanks[pi]
          if (!player || rank > visible) return <div key={pi} />
          const s = podiumStyles[pi]
          return (
            <div
              key={pi}
              className={`flex flex-col items-center gap-2 rounded-2xl p-4 ${podiumHeights[pi]} transition-all duration-500`}
              style={{ background: s.bg, border: `1px solid ${s.border}`, opacity: rank <= visible ? 1 : 0, transform: rank <= visible ? 'translateY(0)' : 'translateY(20px)' }}
            >
              <span className="text-3xl">{podiumMedals[pi]}</span>
              <UserAvatar username={player.username} avatarUrl={player.avatarUrl} frameEffect={player.frameEffect} size={48} />
              <span className={`font-bold text-sm text-center truncate max-w-full px-1 ${player.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>
                {player.displayName || player.username}
              </span>
              <span className="text-xs font-bold text-slate-400">{player.totalScore} pkt</span>
            </div>
          )
        })}
      </div>

      {/* Rest of results */}
      {sorted.length > 3 && (
        <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
          {sorted.slice(3).map((p, i) => (
            <div key={p.username} className="flex items-center gap-3 px-4 py-2.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <span className="text-slate-500 text-sm font-bold w-6 text-center">#{i + 4}</span>
              <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={28} />
              <span className={`flex-1 text-sm font-semibold ${p.username === username ? 'text-indigo-400' : 'text-slate-300'}`}>{p.displayName || p.username}</span>
              <span className="text-sm font-bold text-slate-200">{p.totalScore} pkt</span>
            </div>
          ))}
        </div>
      )}

      {/* My rewards */}
      {myEntry && (
        <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ background: 'rgba(99,102,241,0.07)', border: '1px solid rgba(99,102,241,0.25)' }}>
          <div className="px-4 py-2.5" style={{ borderBottom: '1px solid rgba(99,102,241,0.15)' }}>
            <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
              <Gift className="h-3.5 w-3.5" />
              Twoje nagrody
            </span>
          </div>
          <div className="grid grid-cols-3 gap-0 divide-x divide-indigo-900/40">
            <div className="flex flex-col items-center py-3 px-2">
              <Image src="/icons/Coins_money.png" alt="coins" width={16} height={16} className="w-4 h-4 object-contain mb-1" />
              <span className="text-lg font-black text-amber-300">+{myEntry.coinsEarned + bonusCoins}</span>
              {bonusCoins > 0 && <span className="text-[9px] text-amber-600">+{bonusCoins} ×1.5</span>}
              <span className="text-[10px] text-slate-500">monety</span>
            </div>
            <div className="flex flex-col items-center py-3 px-2" style={{ borderLeft: '1px solid rgba(99,102,241,0.15)' }}>
              <Image src="/icons/Diamond_Gems.png" alt="gems" width={16} height={16} className="w-4 h-4 object-contain mb-1" />
              <span className="text-lg font-black text-cyan-300">+{myEntry.gemsEarned + bonusGems}</span>
              {bonusGems > 0 && <span className="text-[9px] text-cyan-600">+{bonusGems} ×1.5</span>}
              <span className="text-[10px] text-slate-500">gemy</span>
            </div>
            <div className="flex flex-col items-center py-3 px-2" style={{ borderLeft: '1px solid rgba(99,102,241,0.15)' }}>
              <Image src="/icons/Level_Star.png" alt="xp" width={16} height={16} className="w-4 h-4 object-contain mb-1" />
              <span className="text-lg font-black text-violet-300">+{myEntry.xpEarned}</span>
              <span className="text-[10px] text-slate-500">XP</span>
            </div>
          </div>
          {xpMultiplier > 1 && (
            <div className="px-4 py-2 text-center" style={{ borderTop: '1px solid rgba(99,102,241,0.15)' }}>
              <span className="text-[10px] text-indigo-400 font-medium">✨ Bonus za grę wieloosobową: ×{xpMultiplier.toFixed(1)} XP</span>
            </div>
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

      <div className="flex gap-3">
        <button
          onClick={onLeave}
          className="flex items-center gap-2 px-5 py-3 rounded-xl text-slate-300 font-semibold text-sm hover:bg-slate-800 transition-colors min-h-[44px]"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          Wróć do menu
        </button>
        <button
          onClick={onPlayAgain}
          className="flex items-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors min-h-[44px]"
        >
          <RefreshCw className="h-4 w-4" />
          Zagraj ponownie
        </button>
      </div>
    </div>
  )
}

// ── Quick Match Waiting Panel ─────────────────────────────────────────────────

function QuickMatchPanel({ queueCount, onCancel }: { queueCount: number; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-4">
      <style>{`
        @keyframes pulse-border {
          0%, 100% { box-shadow: 0 0 20px rgba(99,102,241,0.1); border-color: rgba(99,102,241,0.3); }
          50% { box-shadow: 0 0 40px rgba(99,102,241,0.25); border-color: rgba(99,102,241,0.6); }
        }
        @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
      <div
        className="w-full max-w-sm rounded-2xl p-8 flex flex-col items-center gap-6"
        style={{ background: '#0f0f1a', border: '1px solid rgba(99,102,241,0.4)', animation: 'pulse-border 2s ease-in-out infinite' }}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: 'rgba(99,102,241,0.1)', border: '2px solid rgba(99,102,241,0.3)' }}>
            <Zap className="h-7 w-7 text-indigo-400" style={{ animation: 'spin-slow 3s linear infinite' }} />
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold text-slate-100">Szukam przeciwnika…</h2>
            <p className="text-slate-500 text-sm mt-1">Szybka Gra 1v1 • 5 rund</p>
          </div>
        </div>
        <div className="flex items-center gap-3 px-5 py-3 rounded-xl w-full justify-center" style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.15)' }}>
          <span className="text-indigo-400 text-sm font-semibold">Graczy w kolejce:</span>
          <span className="text-indigo-300 font-black text-lg">{queueCount}</span>
        </div>
        <button
          onClick={onCancel}
          className="w-full py-3 rounded-xl font-semibold text-sm text-slate-300 hover:text-slate-100 transition-colors min-h-[44px]"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          Anuluj
        </button>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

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
  const [roomCodeExpanded, setRoomCodeExpanded] = useState(false)
  const [quickMatchQueueCount, setQuickMatchQueueCount] = useState(1)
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timePerRound])

  // Close room code input on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (roomCodeInputRef.current && !roomCodeInputRef.current.contains(e.target as Node)) {
        setRoomCodeExpanded(false)
      }
    }
    if (roomCodeExpanded) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [roomCodeExpanded])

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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, sessionStatus])

  // Socket setup
  useEffect(() => {
    const socket = io({ path: '/api/socket' })
    socketRef.current = socket

    socket.on('room_updated', (r) => {
      setRoom(r)
      if (r.countdownEndsAt) setLobbyCountdownEndsAt(r.countdownEndsAt)
    })

    socket.on('game_started', ({ panorama, roundNumber: rn, totalRounds: tr, gamemode: gm, restriction: restr, timePerRound: tpr, modifiers: mods, roundEndsAt: rea, initialYaw: yaw }) => {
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

    socket.on('round_timer_updated', ({ endsAt }) => {
      roundEndsAtRef.current = endsAt
      setTimeLeft(Math.max(0, Math.round((endsAt - Date.now()) / 1000)))
    })

    socket.on('round_results', ({ results, panorama }: { results: PlayerRoundResult[]; panorama: { floor: number; x: number; y: number } }) => {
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

    socket.on('game_finished', (results) => {
      setFinalResults(results)
      setPhase('finished')
    })

    socket.on('chat_message', (msg) => setChat((c) => [...c.slice(-99), msg]))

    socket.on('error', (msg) => setError(msg))

    socket.on('kicked', () => {
      setPhase('browser')
      setRoom(null)
      setRoomCode('')
      setError('Zostałeś wyrzucony z pokoju')
    })

    socket.on('player_muted', (u) => {
      setChat((c) => [...c, { username: 'System', text: `${u} został wyciszony`, timestamp: Date.now(), isSystem: true }])
    })

    socket.on('player_eliminated', (u) => {
      setChat((c) => [...c, { username: 'System', text: `${u} został wyeliminowany!`, timestamp: Date.now(), isSystem: true }])
    })

    socket.on('you_were_muted', () => setIsMutedByHost(true))
    socket.on('settings_suggestion', (data) => setSettingsSuggestion(data))
    socket.on('lobby_countdown', ({ endsAt }) => setLobbyCountdownEndsAt(endsAt))
    socket.on('lobby_countdown_cancelled', () => setLobbyCountdownEndsAt(null))

    socket.on('quickMatch:queueCount', (count) => setQuickMatchQueueCount(count))
    socket.on('quickMatch:found', ({ roomCode: code }) => {
      setRoomCode(code)
      setPhase('lobby')
      setLobbyCountdownEndsAt(null)
    })

    socket.on('disconnect', (reason) => {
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

    socket.on('connect', () => {
      if (disconnectTimerRef.current) { clearTimeout(disconnectTimerRef.current); disconnectTimerRef.current = null }
      setSocketDisconnected(false)
    })

    return () => { socket.disconnect() }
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
    socketRef.current?.emit('leave_room')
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

  const xpBonus = room ? Math.round((room.players.length - 1) * 10) : 0

  // ── Auth guard ───────────────────────────────────────────────────────────────

  if (sessionStatus === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
      </div>
    )
  }

  // ── Browser ──────────────────────────────────────────────────────────────────

  if (phase === 'browser' || phase === 'quick-match') return (
    <div className="relative overflow-hidden" style={{ height: 'calc(100dvh - 3.5rem)', background: '#030712' }}>
      <style>{`.slider-thumb::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:#6366f1;cursor:pointer;}.slider-thumb::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#6366f1;cursor:pointer;border:none;}`}</style>
      <ArenaGridBG />
      {showCreateModal && <CreateRoomModal onClose={() => setShowCreateModal(false)} onCreate={createRoom} />}
      {phase === 'quick-match' && <QuickMatchPanel queueCount={quickMatchQueueCount} onCancel={handleCancelQuickMatch} />}

      <div className="relative z-10 flex flex-col h-full">
        {/* Top bar */}
        <div className="px-4 py-3 shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(12px)' }}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Link href="/home" className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 transition-colors text-sm font-medium shrink-0">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Wróć</span>
              </Link>
              <div className="w-px h-5 shrink-0" style={{ background: 'rgba(255,255,255,0.08)' }} />
              <div className="flex items-center gap-2.5 min-w-0">
                <Swords className="h-5 w-5 text-violet-400 shrink-0" />
                <div className="min-w-0">
                  <h1 className="text-base font-black text-slate-100 tracking-tight leading-none">VERSUS ARENA</h1>
                  <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">Zmierz się z graczami online</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleQuickMatch}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition-all min-h-[40px]"
                style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.4)', color: '#818cf8' }}
              >
                <Zap className="h-4 w-4" />
                <span className="hidden sm:inline">Szybka Gra</span>
                <span className="sm:hidden">1v1</span>
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-all min-h-[40px]"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Stwórz</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-4 py-2.5 text-rose-400 text-sm shrink-0" style={{ background: 'rgba(239,68,68,0.08)', borderBottom: '1px solid rgba(239,68,68,0.2)' }}>
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
            <button onClick={() => setError('')} className="ml-auto p-1"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}

        <div className="flex flex-1 overflow-hidden">
          {/* Room list */}
          <div className="flex-1 flex flex-col px-4 py-4 overflow-hidden">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <span className="text-sm font-bold text-slate-400">Aktywne pokoje ({availableRooms.length})</span>
              <button onClick={fetchRooms} className={`p-2 rounded-lg text-slate-500 hover:text-slate-300 transition-colors ${loadingRooms ? 'animate-spin' : ''}`}>
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {availableRooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-4 px-4 py-6">
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <Swords className="h-10 w-10 opacity-15" />
                    <p className="text-sm font-medium">Brak dostępnych pokoi</p>
                    <p className="text-xs text-slate-600">Stwórz swój lub spróbuj Szybkiej Gry!</p>
                  </div>
                  {/* Referral invite banner */}
                  <div className="w-full max-w-xs rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                        <UserPlus className="h-4 w-4 text-amber-400" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-amber-300">Zaproś znajomych!</p>
                        <p className="text-xs text-amber-400/70 mt-0.5 leading-relaxed">
                          Zagrajcie razem i zgarniajcie nagrody
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="flex items-center gap-1 font-semibold text-amber-300">
                        <Gift className="h-3.5 w-3.5" /> +50 🪙
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-semibold text-cyan-300">+10 💎</span>
                      <span className="text-slate-600 ml-1">za każde zaproszenie</span>
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-2 py-1.5 font-mono text-[10px] text-slate-400 truncate select-all">
                        {typeof window !== 'undefined' ? window.location.origin : ''}/register/referral/{session?.user?.name ?? ''}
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
                        className="shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg px-2.5 py-1.5 transition-colors"
                        title="Kopiuj link"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    <Link href="/referrals" className="flex items-center justify-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors">
                      Zobacz program poleceń <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                availableRooms.map((r) => <RoomCard key={r.code} room={r} onJoin={joinRoom} />)
              )}
            </div>
          </div>

          {/* Right sidebar — desktop only */}
          <div className="hidden lg:flex w-64 shrink-0 flex-col px-4 py-4 space-y-5" style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}>
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Zap className="h-3 w-3" />
                Szybka Gra
              </h3>
              <button
                onClick={handleQuickMatch}
                className="w-full py-3 rounded-xl font-bold text-sm transition-all flex flex-col items-center gap-1 min-h-[60px]"
                style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc' }}
              >
                <span className="flex items-center gap-2"><Zap className="h-4 w-4" /> Szybka Gra 1v1</span>
                <span className="text-[10px] font-normal text-indigo-400/70">5 rund • Standard</span>
              </button>
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Hash className="h-3 w-3" />
                Kod pokoju
              </h3>
              {!roomCodeExpanded ? (
                <button
                  onClick={() => { setRoomCodeExpanded(true); setTimeout(() => roomCodeInputRef.current?.focus(), 0) }}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-lg text-slate-400 transition-colors text-xs font-medium min-h-[44px]"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  Wpisz kod pokoju
                </button>
              ) : (
                <input
                  ref={roomCodeInputRef}
                  type="text"
                  placeholder="ABC123"
                  maxLength={6}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.currentTarget.value) joinRoom(e.currentTarget.value.toUpperCase())
                    if (e.key === 'Escape') setRoomCodeExpanded(false)
                  }}
                  className="w-full rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none text-center font-mono font-bold tracking-widest"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(99,102,241,0.4)' }}
                />
              )}
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Users className="h-3 w-3" />
                Arena
              </h3>
              <div className="space-y-2">
                <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <p className="text-xs text-slate-600 mb-1">Pokoi aktywnych</p>
                  <p className="text-lg font-black text-violet-400">{availableRooms.length}</p>
                </div>
                <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <p className="text-xs text-slate-600 mb-1">Graczy online</p>
                  <p className="text-lg font-black text-emerald-400">{availableRooms.reduce((s, r) => s + r.currentPlayers, 0)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile bottom: join by code + quick match */}
        <div className="lg:hidden shrink-0 flex gap-2 px-4 py-3" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <input
            type="text"
            placeholder="Kod pokoju (np. ABC123)"
            maxLength={6}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.currentTarget.value) joinRoom(e.currentTarget.value.toUpperCase())
            }}
            className="flex-1 rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none text-center font-mono tracking-widest min-h-[44px]"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
          />
          <button
            onClick={handleQuickMatch}
            className="px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-1.5 shrink-0 min-h-[44px]"
            style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.4)', color: '#818cf8' }}
          >
            <Zap className="h-4 w-4" />
            1v1
          </button>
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
    const ModeIcon = modeMeta.icon
    const restrictionKey = (room?.settings?.restriction ?? 'none') as keyof typeof RESTRICTION_META
    const restrictMeta = RESTRICTION_META[restrictionKey] ?? RESTRICTION_META.none
    const emptySlots = Math.max(0, maxPlayers - players.length)

    return (
      <div className="relative flex flex-col" style={{ height: 'calc(100dvh - 3.5rem)', background: '#030712' }}>
        <style>{`.slider-thumb::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:#6366f1;cursor:pointer;}.slider-thumb::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#6366f1;cursor:pointer;border:none;}`}</style>
        <ArenaGridBG />
        {socketDisconnected && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
            <div className="text-center p-6 rounded-2xl" style={{ background: '#0f0f1a', border: '1px solid rgba(239,68,68,0.4)' }}>
              <div className="text-red-400 font-bold text-lg mb-2">Utracono połączenie</div>
              <div className="text-slate-400 text-sm">Trwa ponowne łączenie…</div>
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

        <div className="relative z-10 flex flex-col h-full overflow-hidden">
          {/* ── Top bar ── */}
          <div
            className="shrink-0 px-4 py-2.5 flex items-center justify-between gap-3"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(12px)' }}
          >
            {/* Left */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setShowLeaveConfirm(true)}
                className="flex items-center gap-1.5 text-slate-400 hover:text-slate-200 transition-colors text-sm font-semibold shrink-0 min-h-[36px]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Wyjdź</span>
              </button>
              <div className="w-px h-5 shrink-0" style={{ background: 'rgba(255,255,255,0.1)' }} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-600 hidden sm:inline">Pokój prywatny</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-black text-sm text-slate-200 tracking-widest">{roomCode}</span>
                    <button onClick={copyCode} className="text-slate-500 hover:text-slate-300 transition-colors p-0.5">
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <ModeIcon className="h-3 w-3 shrink-0" style={{ color: modeMeta.color }} />
                  <span className="text-xs text-slate-500">{modeMeta.label}</span>
                  {room?.settings && (
                    <span className="text-xs text-slate-600">
                      · {room.settings.rounds} rund · {room.settings.timePerRound > 0 ? `${room.settings.timePerRound}s` : '∞'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-400"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <Users className="h-3.5 w-3.5" />
                <span>{players.length}/{maxPlayers} graczy</span>
              </div>
              <div
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold"
                style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)', color: '#34d399' }}
              >
                <Check className="h-3.5 w-3.5" />
                <span>{readyCount}/{players.length} gotowych</span>
              </div>
              <button
                onClick={copyCode}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors min-h-[36px]"
                style={copied
                  ? { background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.35)', color: '#34d399' }
                  : { background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.35)', color: '#818cf8' }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{copied ? 'Skopiowano!' : 'Zaproś'}</span>
              </button>
              {/* Chat toggle (visible on all sizes, sidebar on lg+, overlay on smaller) */}
              <button
                onClick={() => setShowChat(!showChat)}
                className={`p-2 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center relative ${showChat ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'}`}
              >
                <MessageSquare className="h-4 w-4" />
                {chat.filter((m) => !m.isSystem).length > 0 && !showChat && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-indigo-500" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-rose-400 text-sm px-4 py-2 shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(239,68,68,0.05)' }}>
              {error}
            </p>
          )}

          {/* ── Main 3-column layout ── */}
          <div className="flex flex-1 overflow-hidden">

            {/* LEFT: Player grid */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">

              {/* Banners */}
              {isMutedByHost && (
                <div className="flex items-center gap-2 rounded-xl px-4 py-3" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
                  <VolumeX className="h-4 w-4 text-rose-400 shrink-0" />
                  <p className="text-xs text-rose-400 font-semibold">Zostałeś wyciszony przez hosta. Twoje wiadomości nie są widoczne dla innych.</p>
                </div>
              )}

              {settingsSuggestion && isHost && (
                <div className="rounded-xl px-4 py-3 space-y-2" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)' }}>
                  <p className="text-xs font-semibold text-amber-400">
                    💡 <span className="font-bold">{settingsSuggestion.fromUsername}</span> proponuje zmianę ustawień:
                  </p>
                  <div className="text-[11px] text-amber-300/80 space-y-0.5">
                    {settingsSuggestion.settings.gamemode && <p>Tryb: <span className="font-semibold">{GAMEMODE_META[settingsSuggestion.settings.gamemode as keyof typeof GAMEMODE_META]?.label ?? settingsSuggestion.settings.gamemode}</span></p>}
                    {settingsSuggestion.settings.rounds && <p>Rundy: <span className="font-semibold">{settingsSuggestion.settings.rounds}</span></p>}
                    {settingsSuggestion.settings.timePerRound !== undefined && <p>Czas: <span className="font-semibold">{settingsSuggestion.settings.timePerRound > 0 ? `${settingsSuggestion.settings.timePerRound}s` : '∞'}</span></p>}
                    {settingsSuggestion.settings.modifiers?.length ? <p>Modyfikatory: <span className="font-semibold">{settingsSuggestion.settings.modifiers.map((m) => MODIFIERS[m]?.label).join(', ')}</span></p> : null}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button onClick={handleAcceptSuggestion} className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold hover:bg-amber-500/30 transition-colors">Zastosuj</button>
                    <button onClick={() => setSettingsSuggestion(null)} className="px-3 py-1.5 rounded-lg text-slate-500 text-xs hover:text-slate-300 transition-colors">Odrzuć</button>
                  </div>
                </div>
              )}

              {lobbyCountdownEndsAt && <LobbyCountdown endsAt={lobbyCountdownEndsAt} />}

              {players.length >= 2 && (
                <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))', border: '1px solid rgba(99,102,241,0.25)' }}>
                  <Gift className="h-4 w-4 text-indigo-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    {(() => {
                      const rMeta = RESTRICTION_META[room?.settings?.restriction as keyof typeof RESTRICTION_META]
                      const gMeta = GAMEMODE_META[room?.settings?.gamemode as keyof typeof GAMEMODE_META]
                      const tpr = room?.settings?.timePerRound ?? 60
                      const timeBonus = tpr > 0 && tpr <= 15 ? 50 : tpr > 0 && tpr <= 30 ? 30 : tpr > 0 && tpr <= 45 ? 15 : 0
                      const gemBonus = (rMeta?.gemBonus ?? 0) + ('gemBonus' in (gMeta ?? {}) ? (gMeta as { gemBonus?: number }).gemBonus ?? 0 : 0) + timeBonus
                      return (
                        <p className="text-xs font-semibold text-indigo-300">
                          {players.length} graczy · <span className="text-indigo-400">+{xpBonus}% XP</span>
                          {gemBonus > 0 && <span className="text-cyan-400"> · +{gemBonus}% 💎</span>}
                        </p>
                      )
                    })()}
                    <p className="text-[10px] text-slate-500">Zaproś znajomych — zarabiaj więcej!</p>
                  </div>
                  <Image src="/icons/Diamond_Gems.png" alt="gems" width={16} height={16} className="w-4 h-4 object-contain shrink-0" />
                </div>
              )}

              {/* In-flow ad banner — above player grid */}
              <div className="flex flex-col items-center gap-1">
                <span className="text-[10px] text-slate-700 uppercase tracking-widest self-start">Reklama</span>
                <AdBanner slot="LOBBY_BANNER_SLOT" format="horizontal" className="w-full" />
              </div>

              {/* Section header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-slate-600" />
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Skład · {players.length}/{maxPlayers}</span>
                </div>
                {isHost && (
                  <div className="flex items-center gap-1.5">
                    <Crown className="h-3 w-3 text-amber-400" />
                    <span className="text-xs text-slate-600">Ty jesteś hostem</span>
                  </div>
                )}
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
                      onKick={players[0] && isHost && players[0].username !== username ? () => handleKickPlayer(players[0].username) : undefined}
                      onGlobalMute={players[0] && isHost && players[0].username !== username ? () => handleMutePlayer(players[0].username) : undefined}
                      onLocalMute={players[0] && players[0].username !== username ? () => handleLocalMutePlayer(players[0].username) : undefined}
                      onBan={players[0] && (isAdmin || isModerator) && players[0].username !== username ? () => setBanModalTarget(players[0].username) : undefined}
                      emptyLabel="Czeka na pierwszego gracza…"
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
                      onKick={players[1] && isHost && players[1].username !== username ? () => handleKickPlayer(players[1].username) : undefined}
                      onGlobalMute={players[1] && isHost && players[1].username !== username ? () => handleMutePlayer(players[1].username) : undefined}
                      onLocalMute={players[1] && players[1].username !== username ? () => handleLocalMutePlayer(players[1].username) : undefined}
                      onBan={players[1] && (isAdmin || isModerator) && players[1].username !== username ? () => setBanModalTarget(players[1].username) : undefined}
                      emptyLabel="Czeka na przeciwnika…"
                    />
                  </div>
                </div>
              )}

              {/* Multi-player grid */}
              {!isTwoPlayer && (
                <div className="grid grid-cols-2 gap-3">
                  {players.map((p) => (
                    <PlayerLobbyCard
                      key={p.socketId}
                      player={p}
                      playerIsHost={p.username === room?.hostUsername}
                      isCurrentUser={p.username === username}
                      isHost={isHost}
                      isAdminOrMod={!!(isAdmin || isModerator)}
                      isMuted={localMutes.has(p.username)}
                      showHp={showHp}
                      openMenuFor={openMenuFor}
                      setOpenMenuFor={setOpenMenuFor}
                      onKick={isHost && p.username !== username ? () => handleKickPlayer(p.username) : undefined}
                      onGlobalMute={isHost && p.username !== username ? () => handleMutePlayer(p.username) : undefined}
                      onLocalMute={p.username !== username ? () => handleLocalMutePlayer(p.username) : undefined}
                      onBan={(isAdmin || isModerator) && p.username !== username ? () => setBanModalTarget(p.username) : undefined}
                    />
                  ))}
                  {Array.from({ length: emptySlots }).map((_, i) => (
                    <PlayerLobbyCard
                      key={`empty-${i}`}
                      player={null}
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
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-amber-400 text-sm" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Potrzeba min. 2 graczy, żeby zacząć
                </div>
              )}

              {/* Mobile-only: settings summary + ready button */}
              <div className="md:hidden space-y-3 pt-2">
                <div className="w-full h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />
                <div className="rounded-xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                  <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="flex items-center gap-2">
                      <Settings className="h-3.5 w-3.5 text-slate-500" />
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ustawienia</span>
                    </div>
                    <button onClick={() => setShowSettingsModal(true)} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
                      {isHost ? 'Edytuj' : 'Zaproponuj'}
                    </button>
                  </div>
                  <div className="px-4 divide-y" style={{ '--tw-divide-opacity': 1 } as React.CSSProperties}>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-xs text-slate-500">Tryb gry</span>
                      <span className="text-xs font-semibold" style={{ color: modeMeta.color }}>{modeMeta.label}</span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-xs text-slate-500">Runda</span>
                      <span className="text-xs font-semibold text-slate-200">{room?.settings?.timePerRound ? `${room.settings.timePerRound}s` : '∞'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-xs text-slate-500">Rundy</span>
                      <span className="text-xs font-semibold text-slate-200">{room?.settings?.rounds ?? 5}</span>
                    </div>
                  </div>
                </div>
                {!myEntry?.ready ? (
                  <button
                    onClick={() => handleReady(true)}
                    disabled={players.length < 2}
                    className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed min-h-[52px] text-white"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #6366f1)', boxShadow: '0 4px 20px rgba(99,102,241,0.3)' }}
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Rozpocznij grę · {readyCount}/{players.length}
                  </button>
                ) : (
                  <button
                    onClick={() => handleReady(false)}
                    className="w-full py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all min-h-[52px]"
                    style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#34d399' }}
                  >
                    <Check className="h-4 w-4" />
                    Gotowy · {readyCount}/{players.length}
                  </button>
                )}
              </div>
            </div>

            {/* CENTER: Settings panel (md+) */}
            <div
              className="hidden md:flex w-72 xl:w-80 shrink-0 flex-col"
              style={{ borderLeft: '1px solid rgba(255,255,255,0.06)', borderRight: '1px solid rgba(255,255,255,0.06)' }}
            >
              <div className="px-4 py-3 shrink-0 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <Settings className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ustawienia</span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4">
                <div className="flex items-center justify-between py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-5 flex justify-center shrink-0">
                      <ModeIcon className="h-3.5 w-3.5" style={{ color: modeMeta.color }} />
                    </div>
                    <span className="text-xs text-slate-400">Tryb gry</span>
                  </div>
                  <span className="text-sm font-semibold" style={{ color: modeMeta.color }}>{modeMeta.label}</span>
                </div>

                <div className="flex items-center justify-between py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-5 flex justify-center shrink-0">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                    </div>
                    <span className="text-xs text-slate-400">Runda</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-200">
                    {room?.settings?.timePerRound ? `${room.settings.timePerRound} sekund` : 'Brak limitu'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-5 flex justify-center shrink-0">
                      <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                    </div>
                    <span className="text-xs text-slate-400">Rundy</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-200">{room?.settings?.rounds ?? 5}</span>
                </div>

                <div className="flex items-center justify-between py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-5 flex justify-center shrink-0">
                      <Zap className="h-3.5 w-3.5 text-slate-500" />
                    </div>
                    <span className="text-xs text-slate-400">Ograniczenia</span>
                  </div>
                  <span className="text-sm font-semibold" style={{ color: restrictMeta.color }}>{restrictMeta.label}</span>
                </div>

                {room?.settings?.modifiers && room.settings.modifiers.length > 0 ? (
                  <div className="py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <div className="flex items-center gap-2 mb-2.5">
                      <Star className="h-3.5 w-3.5 text-slate-500" />
                      <span className="text-xs text-slate-400">Modyfikatory</span>
                      <span className="ml-auto text-xs font-bold text-slate-500">{room.settings.modifiers.length} aktywne</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {room.settings.modifiers.map((m) => {
                        const mod = MODIFIERS[m]
                        const IconEl = mod?.icon ? MODIFIER_ICONS[mod.icon] : null
                        return (
                          <div
                            key={m}
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                            style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc' }}
                          >
                            {IconEl}
                            {mod?.label ?? m}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between py-3.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 flex justify-center shrink-0">
                        <Star className="h-3.5 w-3.5 text-slate-500" />
                      </div>
                      <span className="text-xs text-slate-400">Modyfikatory</span>
                    </div>
                    <span className="text-sm font-semibold text-slate-600">Brak</span>
                  </div>
                )}
              </div>

              {/* Bottom actions */}
              <div className="px-4 py-4 shrink-0 space-y-2.5" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                {!myEntry?.ready ? (
                  <button
                    onClick={() => handleReady(true)}
                    disabled={players.length < 2}
                    className="w-full py-3 rounded-xl font-bold text-base flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed min-h-[52px] text-white"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #6366f1)', boxShadow: '0 4px 20px rgba(99,102,241,0.3)' }}
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Rozpocznij grę · {readyCount}/{players.length}
                  </button>
                ) : (
                  <button
                    onClick={() => handleReady(false)}
                    className="w-full py-3 rounded-xl font-bold text-base flex items-center justify-center gap-2.5 transition-all min-h-[52px]"
                    style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.4)', color: '#34d399' }}
                  >
                    <Check className="h-5 w-5" />
                    Gotowy · {readyCount}/{players.length}
                  </button>
                )}
                <button
                  onClick={() => setShowSettingsModal(true)}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors flex items-center justify-center gap-1.5 min-h-[40px]"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  <Settings className="h-3.5 w-3.5" />
                  {isHost ? 'Zmień ustawienia' : 'Zaproponuj ustawienia'}
                </button>
                {isHost && players.length >= 2 && (
                  <p className="text-center text-[10px] text-slate-600 leading-relaxed">
                    Jako host: zaznacz gotowość, żeby rozpocząć 60-sekundowe odliczanie
                  </p>
                )}
              </div>
            </div>

            {/* RIGHT: Chat sidebar (lg+, when toggled) */}
            {showChat && (
              <div className="hidden lg:flex w-72 xl:w-80 shrink-0 flex-col">
                <ChatPanel
                  messages={chat.filter((m) => !localMutes.has(m.username))}
                  onSend={sendChat}
                  username={username}
                  canChat={!/#guest$/.test(username)}
                />
              </div>
            )}
          </div>

          {/* Mobile/tablet chat overlay */}
          {showChat && (
            <div className="lg:hidden fixed inset-0 z-40 flex flex-col" style={{ background: 'rgba(3,7,18,0.96)' }}>
              <ChatPanel messages={chat.filter((m) => !localMutes.has(m.username))} onSend={sendChat} username={username} onClose={() => setShowChat(false)} canChat={!/#guest$/.test(username)} />
            </div>
          )}
        </div>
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
    />
  )

  // ── Round Results ──────────────────────────────────────────────────────────

  if (phase === 'round-results') {
    const myResult = roundResults.find((r) => r.username === username)
    const sortedResults = [...roundResults].sort((a, b) => b.score - a.score)
    const nextRoundFmt = nextRoundIn != null && nextRoundIn > 0
      ? `${String(Math.floor(nextRoundIn / 60)).padStart(2, '0')}:${String(nextRoundIn % 60).padStart(2, '0')}`
      : null

    return (
      <div className="flex flex-col" style={{ height: 'calc(100dvh - 3.5rem)', background: '#030712' }}>
        <style>{`
          @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
          @keyframes slideInScore { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
          @keyframes scoreFlyIn { 0% { opacity: 0; transform: translateX(24px) scale(1.2); } 60% { transform: translateX(-2px) scale(0.95); } 100% { opacity: 1; transform: translateX(0) scale(1); } }
          @keyframes fadeInUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>

        {socketDisconnected && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
            <div className="text-center p-6 rounded-2xl" style={{ background: '#0f0f1a', border: '1px solid rgba(239,68,68,0.4)' }}>
              <div className="text-red-400 font-bold text-lg mb-2">Utracono połączenie</div>
              <div className="text-slate-400 text-sm">Trwa ponowne łączenie…</div>
            </div>
          </div>
        )}

        {/* Top bar */}
        <div
          className="shrink-0 px-4 py-2.5 flex items-center justify-between gap-3"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(12px)' }}
        >
          <div className="flex items-center gap-2.5">
            <Swords className="h-4 w-4 text-violet-400 shrink-0" />
            <span className="text-sm font-bold text-slate-300">Runda {roundNumber}</span>
            <span className="text-slate-600 text-sm">·</span>
            <span className="text-sm font-bold text-slate-500">Wyniki</span>
          </div>
          <div className="flex items-center gap-2">
            {nextRoundFmt ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 hidden sm:inline">Następna za</span>
                <span
                  className="font-black text-white font-mono text-sm px-2.5 py-1 rounded-lg"
                  style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.35)' }}
                >
                  {nextRoundFmt}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-slate-500 text-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" style={{ animation: 'pulse 1.5s ease-in-out infinite' }} />
                Następna za chwilę…
              </div>
            )}
          </div>
        </div>

        {/* Desktop: side by side | Mobile: stacked */}
        <div className="flex flex-col sm:flex-row flex-1 overflow-hidden">

          {/* Map panel */}
          <div
            className="relative flex flex-col sm:flex-1"
            style={{ minHeight: '240px', borderRight: '1px solid rgba(255,255,255,0.06)' }}
          >
            {/* Distance badge */}
            {myResult && myResult.distance !== null && !myResult.wrongFloor && (
              <div
                className="absolute top-3 left-3 z-10 px-3 py-2 rounded-xl"
                style={{ background: 'rgba(0,0,0,0.75)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', animation: 'fadeInUp 0.4s ease-out' }}
              >
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Twój strzał</p>
                <p className="text-sm font-black text-white">
                  {Math.round(myResult.distance)} m <span className="text-slate-500 font-normal text-xs">od celu</span>
                </p>
              </div>
            )}
            {myResult?.wrongFloor && (
              <div
                className="absolute top-3 left-3 z-10 px-3 py-2 rounded-xl"
                style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.35)', animation: 'fadeInUp 0.4s ease-out' }}
              >
                <p className="text-xs font-bold text-rose-400">Złe piętro</p>
              </div>
            )}

            {/* Location badge */}
            <div
              className="absolute top-3 right-3 z-10 px-3 py-2 rounded-xl"
              style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', backdropFilter: 'blur(8px)', animation: 'fadeInUp 0.4s 0.1s ease-out both' }}
            >
              <p className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest mb-0.5">Prawidłowa lokalizacja</p>
              <p className="text-sm font-black text-white">Piętro {roundPanorama?.floor}</p>
            </div>

            {/* Map itself */}
            <div className="flex-1 flex flex-col p-3" style={{ minHeight: 0 }}>
              {roundPanorama && (
                <RoundResultsMap
                  results={roundResults}
                  panorama={roundPanorama}
                />
              )}
            </div>
          </div>

          {/* Scoreboard */}
          <div className="sm:w-80 xl:w-96 shrink-0 flex flex-col overflow-hidden">
            <div
              className="px-4 py-3 shrink-0 flex items-center justify-between"
              style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
            >
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Tablica wyników</span>
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold"
                style={{ background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.25)', color: '#fbbf24' }}
              >
                <Zap className="h-3 w-3" />
                +XP za dokładność
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {sortedResults.map((r, i) => (
                <div
                  key={r.username}
                  className="px-4 py-3"
                  style={{
                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                    background: r.username === username ? 'rgba(99,102,241,0.06)' : 'transparent',
                    animation: `slideInScore 0.35s ${i * 0.07}s both ease-out`,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-slate-600 font-black text-sm w-4 text-center shrink-0">{i + 1}</span>
                    <UserAvatar username={r.username} avatarUrl={r.avatarUrl} frameEffect={r.frameEffect} size={34} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className={`text-sm font-semibold truncate ${r.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>
                          {r.displayName || r.username}
                        </span>
                        {r.username === username && <span className="text-[10px] text-slate-600 shrink-0">(ty)</span>}
                        {r.title && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ background: 'rgba(99,102,241,0.18)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)' }}>{r.title}</span>
                        )}
                        {r.eliminated && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ background: 'rgba(239,68,68,0.2)', color: '#f87171' }}>WYEL.</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {r.wrongFloor ? 'Złe piętro' : r.distance !== null ? `${Math.round(r.distance)} m od celu` : '—'}
                      </p>
                      {showHp && !r.eliminated && <div className="mt-1 max-w-[100px]"><HpBar hp={r.hp} /></div>}
                    </div>
                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span
                        className="text-xs font-black px-2.5 py-0.5 rounded-full tabular-nums"
                        style={{
                          background: `${scoreColor(r.score)}22`,
                          color: scoreColor(r.score),
                          border: `1px solid ${scoreColor(r.score)}44`,
                          animation: `scoreFlyIn 0.45s ${i * 0.07 + 0.1}s both`,
                        }}
                      >
                        +{r.score}
                      </span>
                      <span className="text-base font-black text-slate-100 tabular-nums">{r.totalScore}</span>
                    </div>
                  </div>
                </div>
              ))}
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
    <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-950">
      {currentPanorama && <PanoramaViewer panoramaPath={currentPanorama.panoramaPath} className="h-full w-full" modifiers={activeModifiers} gamemode={restriction as 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'} initialYaw={currentPanorama.initialYaw} />}
      {socketDisconnected && (
        <div className="absolute inset-0 z-[200] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <div className="text-center p-6 rounded-2xl" style={{ background: '#0f0f1a', border: '1px solid rgba(239,68,68,0.4)' }}>
            <div className="text-red-400 font-bold text-lg mb-2">Utracono połączenie</div>
            <div className="text-slate-400 text-sm">Trwa ponowne łączenie…</div>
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

      {/* TOP LEFT: Round + Timer — compact on mobile */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
        <div
          className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl flex flex-col gap-0.5"
          style={{ background: 'rgba(0,0,0,0.72)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)' }}
        >
          <span className="hidden sm:block text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-none">Runda</span>
          <div className="flex items-baseline gap-0.5 leading-none">
            <span className="text-sm sm:text-xl font-black text-white">{roundNumber}</span>
            <span className="text-slate-500 text-xs sm:text-sm font-medium">/{totalRounds}</span>
          </div>
        </div>
        {timeLeft !== null && (
          <div
            className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl flex flex-col gap-0.5 transition-colors duration-300"
            style={{
              background: isLowTime ? 'rgba(239,68,68,0.2)' : 'rgba(0,0,0,0.72)',
              border: `1px solid ${isLowTime ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.1)'}`,
              backdropFilter: 'blur(10px)',
            }}
          >
            <span className="hidden sm:block text-[9px] font-bold uppercase tracking-widest leading-none" style={{ color: isLowTime ? '#f87171' : '#64748b' }}>Czas</span>
            <span className="text-sm sm:text-xl font-black leading-none font-mono" style={{ color: isLowTime ? '#f87171' : '#fff' }}>
              {String(Math.floor((timeLeft) / 60)).padStart(2, '0')}:{String((timeLeft) % 60).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>

      {/* TOP CENTER: Active modifiers — desktop only */}
      {activeModifiers.length > 0 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-2 pointer-events-none">
          {activeModifiers.map((m) => {
            const mod = MODIFIERS[m]
            const IconEl = mod?.icon ? MODIFIER_ICONS[mod.icon] : null
            return (
              <div
                key={m}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                style={{ background: 'rgba(99,102,241,0.25)', border: '1px solid rgba(99,102,241,0.45)', color: '#a5b4fc', backdropFilter: 'blur(10px)' }}
              >
                {IconEl}
                {mod?.label ?? m}
              </div>
            )
          })}
        </div>
      )}

      {/* TOP RIGHT: My score pill — compact on mobile */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        <div
          className="flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl"
          style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', backdropFilter: 'blur(10px)' }}
        >
          <div className="hidden sm:block rounded-full overflow-hidden ring-2 ring-indigo-500/50 shrink-0">
            <UserAvatar username={username} avatarUrl={myAvatarUrl} frameEffect={myFrameEffect} size={30} />
          </div>
          <div className="min-w-0">
            <p className="hidden sm:block text-[10px] text-slate-400 leading-none mb-0.5 truncate max-w-[80px]">Ty · {username}</p>
            <p className="text-sm sm:text-base font-black text-white leading-none">{myScore.toLocaleString('pl-PL')}</p>
          </div>
          {showHp && (
            <div className="hidden sm:block text-xs font-semibold shrink-0" style={{ color: myHp > 1000 ? '#10b981' : myHp > 500 ? '#f59e0b' : '#ef4444' }}>
              ❤ {myHp}
            </div>
          )}
        </div>
        {/* Chat toggle */}
        <button
          onClick={() => setShowChat(!showChat)}
          className={`p-2 sm:p-2.5 rounded-xl transition-colors min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center relative ${showChat ? 'bg-indigo-600' : 'bg-black/60 hover:bg-black/80'}`}
          style={{ border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)' }}
        >
          <MessageSquare className="h-4 w-4 text-white" />
        </button>
      </div>

      {/* RIGHT PANEL: Live leaderboard (desktop, hidden on small screens) */}
      {sortedPlayers.length > 1 && (
        <div className="absolute z-10 hidden sm:block" style={{ top: '72px', right: '12px', width: '220px' }}>
          <div
            className="rounded-2xl overflow-hidden"
            style={{ background: 'rgba(0,0,0,0.72)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}
          >
            <div className="px-3 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" style={{ animation: 'pulse 2s ease-in-out infinite' }} />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Na żywo</span>
            </div>
            {sortedPlayers.map((p, i) => (
              <div
                key={p.socketId}
                className="flex items-center gap-2 px-3 py-2"
                style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: p.username === username ? 'rgba(99,102,241,0.08)' : 'transparent', opacity: p.eliminated ? 0.4 : 1 }}
              >
                <span className="text-[10px] font-black text-slate-600 w-3.5 text-center shrink-0">{i + 1}</span>
                <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={24} />
                <div className="flex-1 min-w-0">
                  <span className={`text-xs font-semibold block truncate ${p.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>
                    {p.displayName || p.username}
                  </span>
                  {gamemode === 'health_loss' && !p.eliminated && (
                    <div className="flex items-center gap-1 mt-0.5">
                      <Heart className="h-2.5 w-2.5 shrink-0" style={{ color: p.hp > 1000 ? '#10b981' : p.hp > 500 ? '#f59e0b' : '#ef4444' }} />
                      <span className="text-[10px] font-bold tabular-nums" style={{ color: p.hp > 1000 ? '#10b981' : p.hp > 500 ? '#f59e0b' : '#ef4444' }}>{p.hp}</span>
                    </div>
                  )}
                  {(gamemode === 'health_loss' || gamemode === 'best_score') && p.eliminated && (
                    <span className="text-[9px] font-bold" style={{ color: '#ef4444' }}>Wyeliminowany</span>
                  )}
                </div>
                <span className="text-xs font-black text-slate-300 tabular-nums shrink-0">{p.score.toLocaleString('pl-PL')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM RIGHT: Map button — compact icon on mobile, thumbnail on sm+ */}
      {!showMap && (
        <div className="absolute bottom-4 right-4 z-10">
          <button
            onClick={openMap}
            className="sm:hidden w-14 h-14 rounded-2xl flex items-center justify-center transition-all active:scale-95"
            style={{ background: 'rgba(99,102,241,0.85)', boxShadow: '0 4px 20px rgba(99,102,241,0.45)', border: '1px solid rgba(99,102,241,0.6)' }}
          >
            <Map className="h-6 w-6 text-white" />
          </button>
          <button
            onClick={openMap}
            className="hidden sm:flex flex-col items-center gap-1.5 p-2 rounded-2xl min-w-[100px] transition-all hover:scale-105 active:scale-95 overflow-hidden"
            style={{ background: 'rgba(3,7,18,0.85)', border: '1px solid rgba(100,116,139,0.35)', backdropFilter: 'blur(10px)' }}
          >
            <div className="w-24 h-14 rounded-lg overflow-hidden relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MAP_THUMBNAIL_SRC} alt="" className="w-full h-full object-cover opacity-50" draggable={false} />
              <div className="absolute inset-0 bg-indigo-950/40" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Map className="h-5 w-5 text-indigo-400/80" />
              </div>
            </div>
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Otwórz mapę</span>
          </button>
        </div>
      )}

      {/* Map panel — slide-in animation */}
      {showMap && (
        <div
          className="absolute z-20 bottom-0 right-0 w-full sm:bottom-4 sm:right-4 sm:w-[360px] sm:rounded-2xl overflow-hidden"
          style={{ height: 'min(66dvh, 480px)', border: '1px solid rgba(100,116,139,0.3)', boxShadow: '0 8px 32px rgba(0,0,0,0.6)', animation: 'mapSlideIn 0.2s ease-out' }}
        >
          <style>{`@keyframes mapSlideIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }`}</style>
          <FloorPlanMap onGuess={handleGuess} hasGuessed={hasGuessed} className="h-full" />
          <button
            className="absolute top-3 right-3 z-30 p-2.5 rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}
            onClick={() => setShowMap(false)}
          >
            <X className="h-4 w-4 text-white" />
          </button>
        </div>
      )}

      {/* Chat panel */}
      {showChat && (
        <div className="absolute top-0 right-0 bottom-0 z-20 w-full sm:w-72 flex flex-col" style={{ boxShadow: '-4px 0 24px rgba(0,0,0,0.4)' }}>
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
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold"
            style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#34d399', backdropFilter: 'blur(8px)' }}
          >
            <Check className="h-3.5 w-3.5" />
            Zgadnięto! Czekam na {allPlayersInGame.length > 2 ? 'innych' : 'przeciwnika'}…
          </div>
        ) : !hasOpenedMap ? (
          <div
            className="px-3 py-2 rounded-full text-xs text-slate-300"
            style={{ background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}
          >
            <span className="hidden sm:inline">Przeciągnij panoramę · Otwórz mapę aby wskazać</span>
            <span className="sm:hidden">Otwórz mapę aby wskazać</span>
          </div>
        ) : null}
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-400/70 hover:text-rose-300 transition-colors"
          style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)' }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Opuść
        </button>
      </div>

      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }`}</style>
    </div>
  )
}
