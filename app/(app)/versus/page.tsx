'use client'

import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import type { Floor, Building } from '@/lib/constants'
import {
  Swords, Users, Check, X, Send, Map, Copy,
  Lock, Globe, ArrowLeft, Crown, MessageSquare,
  RefreshCw, Hash, AlertCircle, VolumeX, Clock, Plus, Zap,
  LogOut
} from 'lucide-react'
import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'

// ── Types ─────────────────────────────────────────────────────────────────────

interface Player { socketId: string; username: string; avatarUrl?: string | null; ready: boolean; score: number }
interface RoomState { code: string; players: Player[]; status: 'lobby' | 'playing' | 'results'; currentRound: number; totalRounds: number; hostUsername: string }
interface PlayerRoundResult { username: string; score: number; distance: number | null; wrongFloor: boolean; totalScore: number }
interface ChatMsg { username: string; text: string; timestamp: number; isSystem?: boolean }
type Phase = 'browser' | 'quick-match' | 'lobby' | 'playing' | 'round-results' | 'finished'

// ── Decorative Background Grid ────────────────────────────────────────────────

function ArenaGridBG() {
  return (
    <div
      className="fixed inset-0 pointer-events-none"
      style={{
        backgroundImage: `
          linear-gradient(0deg, transparent calc(100% - 1px), rgba(99, 102, 241, 0.06) calc(100% - 1px)),
          linear-gradient(90deg, transparent calc(100% - 1px), rgba(99, 102, 241, 0.06) calc(100% - 1px))
        `,
        backgroundSize: '64px 64px',
        opacity: 0.7,
      }}
    />
  )
}

// ── VS Divider ─────────────────────────────────────────────────────────────────

function VsDivider() {
  return (
    <div className="flex flex-col items-center gap-2 shrink-0 select-none">
      <div className="w-px flex-1 bg-gradient-to-b from-transparent via-indigo-500/40 to-transparent" />
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center font-black text-sm z-10"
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

// ── Player Lobby Card ──────────────────────────────────────────────────────────

interface PlayerLobbyCardProps {
  player: Player | null
  isCurrentUser: boolean
  canKick: boolean
  canBan: boolean
  isMuted: boolean
  onKick?: () => void
  onMute?: () => void
  onLocalMute?: () => void
  onBan?: () => void
  emptyLabel?: string
}

function PlayerLobbyCard({
  player, isCurrentUser, canKick, canBan, isMuted,
  onKick, onMute, onLocalMute, onBan, emptyLabel = 'Czeka na gracza…',
}: PlayerLobbyCardProps) {
  if (!player) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 rounded-2xl p-8 h-48"
        style={{
          background: 'rgba(255,255,255,0.02)',
          border: '1px dashed rgba(255,255,255,0.08)',
        }}
      >
        <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.04)' }}>
          <Users className="h-6 w-6 text-slate-600" />
        </div>
        <p className="text-slate-600 text-sm font-medium">{emptyLabel}</p>
      </div>
    )
  }

  const statusDot = player.ready
    ? { color: '#10b981', label: 'Gotowy' }
    : { color: '#f59e0b', label: 'Czeka…' }

  return (
    <div
      className="flex flex-col items-center gap-4 rounded-2xl p-6 transition-all duration-200 relative"
      style={{
        background: 'rgba(255,255,255,0.04)',
        border: `1px solid ${player.ready ? 'rgba(16,185,129,0.35)' : 'rgba(99,102,241,0.25)'}`,
        boxShadow: player.ready ? '0 0 20px rgba(16,185,129,0.07)' : '0 0 20px rgba(99,102,241,0.05)',
      }}
    >
      {/* Avatar */}
      <div className="relative">
        <div className="rounded-full" style={{ outline: `2px solid ${player.ready ? 'rgba(16,185,129,0.5)' : 'rgba(99,102,241,0.3)'}`, outlineOffset: '2px' }}>
          <UserAvatar username={player.username} avatarUrl={player.avatarUrl} size={64} />
        </div>
        {/* Status dot */}
        <span
          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-slate-950"
          style={{ background: statusDot.color }}
        />
      </div>

      {/* Name + self label */}
      <div className="text-center">
        <div className="flex items-center gap-1.5 justify-center">
          <span className={`font-bold text-base ${isCurrentUser ? 'text-indigo-400' : 'text-slate-100'}`}>
            {player.username}
          </span>
          {isCurrentUser && <span className="text-[9px] text-slate-600 font-medium">(ty)</span>}
        </div>
        <div className="flex items-center gap-1.5 justify-center mt-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: statusDot.color }} />
          <span className="text-xs font-semibold" style={{ color: statusDot.color }}>{statusDot.label}</span>
        </div>
      </div>

      {/* Score */}
      <div className="text-center">
        <span className="text-2xl font-black text-slate-100">{player.score}</span>
        <span className="text-xs text-slate-600 ml-1">pkt</span>
      </div>

      {/* Host/mod actions */}
      {(canKick || canBan) && !isCurrentUser && (
        <div className="flex gap-1.5 pt-2 border-t w-full" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
          {canKick && (
            <button
              onClick={onKick}
              className="flex-1 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors text-xs font-medium flex items-center justify-center gap-1"
              title="Wyrzuć"
            >
              <X className="h-3.5 w-3.5" />
              Wyrzuć
            </button>
          )}
          {onMute && (
            <button
              onClick={onMute}
              className="flex-1 py-1.5 rounded-lg text-amber-400 hover:bg-amber-500/10 transition-colors text-xs font-medium flex items-center justify-center gap-1"
              title="Wycisz (globalnie)"
            >
              <VolumeX className="h-3.5 w-3.5" />
              Wycisz
            </button>
          )}
          {canBan && (
            <button
              onClick={onBan}
              className="flex-1 py-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors text-xs font-medium flex items-center justify-center gap-1"
              title="Zablokuj"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              Ban
            </button>
          )}
        </div>
      )}
      {onLocalMute && !isCurrentUser && (
        <button
          onClick={onLocalMute}
          className={`w-full py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1 ${isMuted ? 'text-slate-600' : 'text-slate-500 hover:text-slate-300'}`}
          style={{ background: isMuted ? 'rgba(255,255,255,0.03)' : undefined }}
        >
          <VolumeX className="h-3 w-3" />
          {isMuted ? 'Wyciszony (lokalnie)' : 'Wycisz dla siebie'}
        </button>
      )}
    </div>
  )
}

// ── Room Browser Card ─────────────────────────────────────────────────────────

interface RoomInfo {
  code: string
  name: string
  hostUsername: string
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

  const statusLabel = waiting ? 'Czeka' : playing ? 'W grze' : 'Skończona'
  const statusClass = waiting
    ? 'text-emerald-400 bg-emerald-400/10 border border-emerald-400/20'
    : playing
    ? 'text-amber-400 bg-amber-400/10 border border-amber-400/20'
    : 'text-slate-500 bg-slate-700/40 border border-slate-700/40'

  return (
    <div
      className="rounded-xl p-4 mb-2 transition-all duration-150 hover:scale-[1.01] cursor-pointer group"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
      }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {room.isPrivate
              ? <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              : <Globe className="h-3.5 w-3.5 text-slate-600 shrink-0" />
            }
            <span className="font-bold text-sm text-slate-100 truncate">{room.name || `Pokój ${room.code}`}</span>
          </div>
          <p className="text-xs text-slate-500">
            {room.gamemode === 'health_loss' ? 'Utrata HP' : room.gamemode === 'best_score' ? 'Najlepszy wynik' : 'Standard'}
          </p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${statusClass}`}>{statusLabel}</span>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex -space-x-2">
          {room.players.slice(0, 5).map((p, i) => (
            <div key={i} className="ring-2 ring-slate-950 rounded-full shrink-0">
              <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={28} />
            </div>
          ))}
          {room.currentPlayers > 5 && (
            <div className="w-7 h-7 rounded-full bg-slate-700 ring-2 ring-slate-950 flex items-center justify-center flex-shrink-0">
              <span className="text-[8px] font-bold text-slate-400">+{room.currentPlayers - 5}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 font-semibold">{room.currentPlayers}/{room.maxPlayers}</span>
          <button
            disabled={isFull || !waiting}
            onClick={() => onJoin(room.code)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-30 disabled:cursor-not-allowed"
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
  onCreate: (opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; rounds: number; timePerRound: number }) => void
}

function CreateRoomModal({ onClose, onCreate }: CreateRoomModalProps) {
  const [name, setName] = useState('')
  const [maxPlayers, setMaxPlayers] = useState(4)
  const [isPrivate, setIsPrivate] = useState(false)
  const [gamemode, setGamemode] = useState('standard')
  const [rounds, setRounds] = useState(5)
  const [time, setTime] = useState(60)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-md shadow-2xl rounded-2xl"
        style={{ background: '#0f0f1a', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <h2 className="font-bold text-lg text-slate-100">Stwórz pokój</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nazwa pokoju</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              placeholder="Pokój gracza"
              className="mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/60"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Gracze</label>
            <div className="flex gap-1.5 mt-1.5">
              {[2, 3, 4, 5, 6, 8].map((n) => (
                <button
                  key={n}
                  onClick={() => setMaxPlayers(n)}
                  className={`flex-1 py-1.5 rounded-lg text-sm font-semibold transition-colors ${maxPlayers === n ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                  style={maxPlayers !== n ? { background: 'rgba(255,255,255,0.05)' } : {}}
                >{n}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tryb gry</label>
            <div className="flex gap-2 mt-1.5">
              {[['standard', 'Standard'], ['health_loss', 'Utrata HP'], ['best_score', 'Najlepszy wynik']].map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => setGamemode(k)}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors ${gamemode === k ? 'text-violet-300' : 'text-slate-400 hover:bg-slate-800'}`}
                  style={{
                    background: gamemode === k ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.04)',
                    border: gamemode === k ? '1px solid rgba(99,102,241,0.5)' : '1px solid rgba(255,255,255,0.07)',
                  }}
                >{l}</button>
              ))}
            </div>
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rundy</label>
              <div className="flex gap-1.5 mt-1.5">
                {[3, 5, 7].map((r) => (
                  <button
                    key={r}
                    onClick={() => setRounds(r)}
                    className={`flex-1 py-1.5 rounded-lg text-sm font-semibold transition-colors ${rounds === r ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                    style={rounds !== r ? { background: 'rgba(255,255,255,0.05)' } : {}}
                  >{r}</button>
                ))}
              </div>
            </div>
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Czas</label>
              <div className="flex gap-1.5 mt-1.5">
                {[30, 60, 120].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTime(t)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${time === t ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                    style={time !== t ? { background: 'rgba(255,255,255,0.05)' } : {}}
                  >{t < 60 ? `${t}s` : `${t / 60}min`}</button>
                ))}
              </div>
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setIsPrivate(!isPrivate)}
              className="w-9 h-5 rounded-full transition-colors relative cursor-pointer"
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
        <div className="px-5 pb-5">
          <button
            onClick={() => onCreate({ name: name || 'Pokój', maxPlayers, isPrivate, gamemode, rounds, timePerRound: time })}
            className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm transition-colors"
          >
            Stwórz pokój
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
          <button onClick={onCancel} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${days === d ? 'bg-rose-600 text-white' : 'text-slate-400'}`}
                  style={days !== d ? { background: 'rgba(255,255,255,0.05)' } : {}}
                >{d} dni</button>
              ))}
              <button
                onClick={() => setDays(null)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${days === null ? 'bg-rose-700 text-white' : 'text-slate-400'}`}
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
          <button
            onClick={onCancel}
            className="flex-1 py-2 rounded-xl text-slate-300 font-semibold text-sm transition-colors hover:bg-slate-700"
            style={{ background: 'rgba(255,255,255,0.05)' }}
          >Anuluj</button>
          <button
            onClick={() => { onConfirm(days, reason); onCancel() }}
            disabled={!reason.trim()}
            className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
          >Zablokuj</button>
        </div>
      </div>
    </div>
  )
}

// ── Chat Panel ────────────────────────────────────────────────────────────────

function ChatPanel({ messages, onSend, username }: { messages: ChatMsg[]; onSend: (text: string) => void; username: string }) {
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  function send() {
    if (!input.trim()) return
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
    <div className="flex flex-col h-full" style={{ background: 'rgba(0,0,0,0.3)', borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="px-4 py-3 flex items-center gap-2 shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <MessageSquare className="h-4 w-4 text-slate-500" />
        <span className="text-sm font-semibold text-slate-300">Czat</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {grouped.map((g, gi) => (
          g.isSystem ? (
            <p key={gi} className="text-center text-xs text-slate-600">{g.msgs[0].text}</p>
          ) : (
            <div key={gi} className={`flex flex-col gap-0.5 ${g.isOwn ? 'items-end' : 'items-start'}`}>
              {!g.isOwn && <span className="text-[10px] text-slate-500 ml-1">{g.sender}</span>}
              {g.msgs.map((m, mi) => (
                <div
                  key={mi}
                  className={`max-w-xs px-3 py-2 text-sm leading-relaxed break-words ${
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
      <div className="px-3 py-2.5 flex gap-2 shrink-0" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Napisz…"
          maxLength={200}
          className="flex-1 rounded-xl px-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}
        />
        <button onClick={send} className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors">
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

// ── Post-game Podium ──────────────────────────────────────────────────────────

interface PodiumEntry { username: string; totalScore: number; coinsEarned: number }

function GamePodium({ results, onPlayAgain, onLeave, username }: {
  results: PodiumEntry[]
  onPlayAgain: () => void
  onLeave: () => void
  username: string
}) {
  const sorted = [...results].sort((a, b) => b.totalScore - a.totalScore)
  const [visible, setVisible] = useState(0)

  useEffect(() => {
    const timers = [
      setTimeout(() => setVisible(1), 400),
      setTimeout(() => setVisible(2), 900),
      setTimeout(() => setVisible(3), 1400),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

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

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center gap-8 px-4">
      <div>
        <h1 className="text-3xl font-black text-slate-100 text-center">Koniec gry!</h1>
        <p className="text-slate-500 text-center text-sm mt-1">Wyniki końcowe</p>
      </div>
      <div className="grid grid-cols-3 gap-3 items-end w-full max-w-sm">
        {podiumOrder.map((player, pi) => {
          const rank = podiumRanks[pi]
          if (!player || rank > visible) return <div key={pi} />
          const s = podiumStyles[pi]
          return (
            <div
              key={pi}
              className={`flex flex-col items-center gap-2 rounded-2xl p-4 ${podiumHeights[pi]} transition-all duration-500`}
              style={{
                background: s.bg,
                border: `1px solid ${s.border}`,
                opacity: rank <= visible ? 1 : 0,
                transform: rank <= visible ? 'translateY(0)' : 'translateY(20px)',
              }}
            >
              <span className="text-3xl">{podiumMedals[pi]}</span>
              <UserAvatar username={player.username} size={48} />
              <span className={`font-bold text-sm text-center truncate max-w-full px-1 ${player.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>
                {player.username}
              </span>
              <span className="text-xs font-bold text-slate-400">{player.totalScore} pkt</span>
            </div>
          )
        })}
      </div>
      {sorted.length > 3 && (
        <div className="w-full max-w-sm rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
          {sorted.slice(3).map((p, i) => (
            <div key={p.username} className="flex items-center gap-3 px-4 py-2.5 last:border-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <span className="text-slate-500 text-sm font-bold w-6 text-center">#{i + 4}</span>
              <UserAvatar username={p.username} size={28} />
              <span className={`flex-1 text-sm font-semibold ${p.username === username ? 'text-indigo-400' : 'text-slate-300'}`}>{p.username}</span>
              <span className="text-sm font-bold text-slate-200">{p.totalScore} pkt</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-3">
        <button
          onClick={onLeave}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-slate-300 font-semibold text-sm hover:bg-slate-800 transition-colors"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <ArrowLeft className="h-4 w-4" />
          Wróć do menu
        </button>
        <button
          onClick={onPlayAgain}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors"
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm">
      <div
        className="w-full max-w-sm rounded-2xl p-8 flex flex-col items-center gap-6"
        style={{
          background: '#0f0f1a',
          border: '1px solid rgba(99,102,241,0.4)',
          boxShadow: '0 0 40px rgba(99,102,241,0.15)',
          animation: 'pulse-border 2s ease-in-out infinite',
        }}
      >
        <style>{`
          @keyframes pulse-border {
            0%, 100% { box-shadow: 0 0 20px rgba(99,102,241,0.1); border-color: rgba(99,102,241,0.3); }
            50% { box-shadow: 0 0 40px rgba(99,102,241,0.25); border-color: rgba(99,102,241,0.6); }
          }
          @keyframes spin-slow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>

        <div className="flex flex-col items-center gap-3">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{
              background: 'rgba(99,102,241,0.1)',
              border: '2px solid rgba(99,102,241,0.3)',
            }}
          >
            <Zap
              className="h-7 w-7 text-indigo-400"
              style={{ animation: 'spin-slow 3s linear infinite' }}
            />
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold text-slate-100">Szukam przeciwnika…</h2>
            <p className="text-slate-500 text-sm mt-1">Szybka Gra 1v1 • 5 rund</p>
          </div>
        </div>

        <div
          className="flex items-center gap-3 px-5 py-3 rounded-xl w-full justify-center"
          style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.15)' }}
        >
          <span className="text-indigo-400 text-sm font-semibold">Graczy w kolejce:</span>
          <span className="text-indigo-300 font-black text-lg">{queueCount}</span>
        </div>

        <button
          onClick={onCancel}
          className="w-full py-2.5 rounded-xl font-semibold text-sm text-slate-300 hover:text-slate-100 transition-colors"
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
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const socketRef = useRef<Socket | null>(null)

  const [phase, setPhase] = useState<Phase>('browser')
  const [room, setRoom] = useState<RoomState | null>(null)
  const [roomCode, setRoomCode] = useState('')
  const [error, setError] = useState('')
  const [currentPanorama, setCurrentPanorama] = useState<{ id: number; panoramaPath: string } | null>(null)
  const [roundNumber, setRoundNumber] = useState(1)
  const [totalRounds, setTotalRounds] = useState(5)
  const [roundResults, setRoundResults] = useState<PlayerRoundResult[]>([])
  const [finalResults, setFinalResults] = useState<PodiumEntry[]>([])
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [showMap, setShowMap] = useState(false)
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
  const roomCodeInputRef = useRef<HTMLInputElement>(null)

  const username = session?.user?.name ?? 'Gracz'
  const isAdmin = session?.user?.isAdmin
  const isModerator = session?.user?.isModerator
  const myEntry = room?.players.find((p) => p.username === username)
  const isHost = room?.hostUsername === username

  // Handle room code input close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (roomCodeInputRef.current && !roomCodeInputRef.current.contains(e.target as Node)) {
        setRoomCodeExpanded(false)
      }
    }
    if (roomCodeExpanded) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [roomCodeExpanded])

  // Auto-join from URL param
  useEffect(() => {
    const joinCode = searchParams.get('join')
    if (joinCode) {
      const timer = setTimeout(() => { joinRoom(joinCode.toUpperCase()) }, 800)
      return () => clearTimeout(timer)
    }
  }, [searchParams])

  // Socket.io setup
  useEffect(() => {
    const socket = io({ path: '/api/socket' })
    socketRef.current = socket

    socket.on('room_updated', (r) => setRoom(r))
    socket.on('game_started', ({ panorama, roundNumber: rn, totalRounds: tr }) => {
      setCurrentPanorama(panorama)
      setRoundNumber(rn)
      setTotalRounds(tr)
      setPhase('playing')
      setHasGuessed(false)
      setShowMap(false)
    })
    socket.on('round_results', (results) => {
      setRoundResults(results)
      setPhase('round-results')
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
    // Quick match events
    socket.on('quickMatch:queueCount', (count: number) => setQuickMatchQueueCount(count))
    socket.on('quickMatch:found', ({ roomCode: code }: { roomCode: string }) => {
      setRoomCode(code)
      setPhase('lobby')
    })

    return () => { socket.disconnect() }
  }, [])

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

  function createRoom(opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; rounds: number; timePerRound: number }) {
    socketRef.current?.emit('create_room', { username, ...opts }, (code: string) => {
      setRoomCode(code)
      setPhase('lobby')
      setShowCreateModal(false)
    })
  }

  function joinRoom(code: string) {
    setError('')
    socketRef.current?.emit('join_room', { roomCode: code, username }, (ok: boolean, err?: string) => {
      if (ok) { setRoomCode(code); setPhase('lobby') }
      else setError(err ?? 'Błąd dołączania')
    })
  }

  function handleReady(ready: boolean) {
    socketRef.current?.emit('set_ready', ready)
  }

  function handleGuess(x: number, y: number, floor: Floor, building: Building) {
    socketRef.current?.emit('submit_guess', { guessedX: x, guessedY: y, guessedFloor: floor })
    setHasGuessed(true)
  }

  function sendChat(text: string) {
    socketRef.current?.emit('send_chat', text)
  }

  function copyCode() {
    navigator.clipboard.writeText(roomCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function leaveRoom() {
    socketRef.current?.emit('leave_room')
    setPhase('browser')
    setRoom(null)
    setRoomCode('')
    setChat([])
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

  function handleQuickMatch() {
    setPhase('quick-match')
    setQuickMatchQueueCount(1)
    socketRef.current?.emit('quickMatch:join', { username })
  }

  function handleCancelQuickMatch() {
    socketRef.current?.emit('quickMatch:cancel')
    setPhase('browser')
  }

  // ── Browser ─────────────────────────────────────────────────────────────────

  if (phase === 'browser' || phase === 'quick-match') return (
    <div className="relative overflow-hidden" style={{ height: 'calc(100dvh - 3.5rem)', background: '#030712' }}>
      <ArenaGridBG />
      {showCreateModal && <CreateRoomModal onClose={() => setShowCreateModal(false)} onCreate={createRoom} />}
      {phase === 'quick-match' && <QuickMatchPanel queueCount={quickMatchQueueCount} onCancel={handleCancelQuickMatch} />}

      <div className="relative z-10 flex flex-col h-full">
        {/* Top bar */}
        <div
          className="px-5 py-3.5 shrink-0"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(12px)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <Link
                href="/home"
                className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 transition-colors text-sm font-medium"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Wróć</span>
              </Link>
              <div className="w-px h-5" style={{ background: 'rgba(255,255,255,0.08)' }} />
              <div className="flex items-center gap-2.5">
                <Swords className="h-5 w-5 text-violet-400" />
                <div>
                  <h1 className="text-base font-black text-slate-100 tracking-tight leading-none">VERSUS ARENA</h1>
                  <p className="text-xs text-slate-500 mt-0.5">Zmierz się z graczami online</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleQuickMatch}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all shrink-0"
                style={{
                  background: 'rgba(99,102,241,0.15)',
                  border: '1px solid rgba(99,102,241,0.4)',
                  color: '#818cf8',
                  boxShadow: '0 0 16px rgba(99,102,241,0.1)',
                }}
              >
                <Zap className="h-4 w-4" />
                Szybka Gra
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-all shadow-lg shrink-0"
                style={{ boxShadow: '0 4px 16px rgba(139,92,246,0.25)' }}
              >
                <Plus className="h-4 w-4" />
                Stwórz
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-5 py-2.5 text-rose-400 text-sm" style={{ background: 'rgba(239,68,68,0.08)', borderBottom: '1px solid rgba(239,68,68,0.2)' }}>
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
            <button onClick={() => setError('')} className="ml-auto"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}

        <div className="flex flex-1 overflow-hidden">
          {/* Room list */}
          <div className="flex-1 flex flex-col px-5 py-4 overflow-hidden" style={{ borderRight: '1px solid rgba(255,255,255,0.05)' }}>
            <div className="flex items-center justify-between mb-4 shrink-0">
              <span className="text-sm font-bold text-slate-400">Aktywne pokoje ({availableRooms.length})</span>
              <button
                onClick={fetchRooms}
                className={`p-1.5 rounded-lg text-slate-500 hover:text-slate-300 transition-colors ${loadingRooms ? 'animate-spin' : ''}`}
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {availableRooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-500">
                  <Swords className="h-12 w-12 opacity-15" />
                  <p className="text-sm font-medium">Brak dostępnych pokoi</p>
                  <p className="text-xs text-slate-600">Stwórz swój lub spróbuj Szybkiej Gry!</p>
                </div>
              ) : (
                availableRooms.map((r) => <RoomCard key={r.code} room={r} onJoin={joinRoom} />)
              )}
            </div>
          </div>

          {/* Right sidebar */}
          <div className="w-64 shrink-0 flex flex-col px-4 py-4 space-y-5" style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}>
            {/* Quick Match CTA */}
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Zap className="h-3 w-3" />
                Szybka Gra
              </h3>
              <button
                onClick={handleQuickMatch}
                className="w-full py-3 rounded-xl font-bold text-sm transition-all flex flex-col items-center gap-1"
                style={{
                  background: 'rgba(99,102,241,0.1)',
                  border: '1px solid rgba(99,102,241,0.3)',
                  color: '#a5b4fc',
                }}
              >
                <span className="flex items-center gap-2"><Zap className="h-4 w-4" /> Szybka Gra 1v1</span>
                <span className="text-[10px] font-normal text-indigo-400/70">5 rund • losowe modyfikatory</span>
              </button>
            </div>

            {/* Join by code */}
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Hash className="h-3 w-3" />
                Kod pokoju
              </h3>
              {!roomCodeExpanded ? (
                <button
                  onClick={() => { setRoomCodeExpanded(true); setTimeout(() => roomCodeInputRef.current?.focus(), 0) }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-slate-400 transition-colors text-xs font-medium"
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
                  className="w-full rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none text-center font-mono font-bold tracking-widest"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(99,102,241,0.4)' }}
                />
              )}
            </div>

            {/* Live stats */}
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
      </div>
    </div>
  )

  // ── Lobby ────────────────────────────────────────────────────────────────────

  if (phase === 'lobby') {
    const players = room?.players ?? []
    const isTwoPlayer = players.length <= 2
    const player1 = players[0] ?? null
    const player2 = players[1] ?? null

    return (
      <div className="relative" style={{ height: 'calc(100dvh - 3.5rem)', background: '#030712' }}>
        <ArenaGridBG />
        <div className="relative z-10 flex flex-col h-full">
          {/* Top bar */}
          <div
            className="px-5 py-3 shrink-0 flex items-center justify-between gap-4"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(12px)' }}
          >
            <div className="flex items-center gap-3">
              <button
                onClick={leaveRoom}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-slate-300">Poczekalnia</span>
            </div>
            {/* Room code */}
            <div
              className="flex items-center gap-2 rounded-lg px-3 py-1.5"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <Hash className="h-3.5 w-3.5 text-slate-500" />
              <span className="font-mono font-bold text-slate-200 tracking-widest text-sm">{roomCode}</span>
              <button onClick={copyCode} className="text-slate-400 hover:text-slate-200 transition-colors">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <span className="text-xs text-slate-500 font-medium">{players.length} graczy</span>
          </div>

          {error && <p className="text-rose-400 text-sm px-5 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>{error}</p>}

          <div className="flex flex-1 overflow-hidden">
            <div className="flex-1 overflow-y-auto px-5 py-5" style={{ borderRight: '1px solid rgba(255,255,255,0.05)' }}>

              {/* 1v1 VS layout */}
              {isTwoPlayer && (
                <div className="flex items-stretch gap-4 mb-6" style={{ minHeight: '200px' }}>
                  <div className="flex-1">
                    <PlayerLobbyCard
                      player={player1}
                      isCurrentUser={player1?.username === username}
                      canKick={isHost && player1?.username !== username}
                      canBan={!!(isAdmin || isModerator) && player1?.username !== username}
                      isMuted={localMutes.has(player1?.username ?? '')}
                      onKick={player1 ? () => handleKickPlayer(player1.username) : undefined}
                      onMute={player1 && (isHost) ? () => handleMutePlayer(player1.username) : undefined}
                      onLocalMute={player1 && player1.username !== username ? () => handleLocalMutePlayer(player1.username) : undefined}
                      onBan={player1 && (isAdmin || isModerator) ? () => setBanModalTarget(player1.username) : undefined}
                      emptyLabel="Czeka na pierwszego gracza…"
                    />
                  </div>
                  <VsDivider />
                  <div className="flex-1">
                    <PlayerLobbyCard
                      player={player2}
                      isCurrentUser={player2?.username === username}
                      canKick={isHost && player2?.username !== username}
                      canBan={!!(isAdmin || isModerator) && player2?.username !== username}
                      isMuted={localMutes.has(player2?.username ?? '')}
                      onKick={player2 ? () => handleKickPlayer(player2.username) : undefined}
                      onMute={player2 && isHost ? () => handleMutePlayer(player2.username) : undefined}
                      onLocalMute={player2 && player2.username !== username ? () => handleLocalMutePlayer(player2.username) : undefined}
                      onBan={player2 && (isAdmin || isModerator) ? () => setBanModalTarget(player2.username) : undefined}
                      emptyLabel="Czeka na przeciwnika…"
                    />
                  </div>
                </div>
              )}

              {/* Multi-player grid layout */}
              {!isTwoPlayer && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
                  {players.map((p) => (
                    <div
                      key={p.socketId}
                      className="flex items-center gap-3 rounded-xl p-4 transition-all"
                      style={{
                        background: 'rgba(255,255,255,0.03)',
                        border: p.ready ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(255,255,255,0.07)',
                      }}
                    >
                      <div className="relative shrink-0">
                        <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={44} />
                        {p.username === room?.hostUsername && (
                          <div className="absolute -top-1.5 -right-1.5 bg-amber-500 rounded-full p-1 border border-amber-600">
                            <Crown className="h-2.5 w-2.5 text-white" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-bold text-sm truncate ${p.username === username ? 'text-indigo-400' : 'text-slate-100'}`}>{p.username}</p>
                        <div className={`flex items-center gap-1.5 text-xs font-semibold mt-0.5 ${p.ready ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {p.ready ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {p.ready ? 'Gotowy' : 'Czeka…'}
                        </div>
                      </div>
                      {(isHost || isAdmin || isModerator) && p.username !== username && (
                        <div className="flex gap-1">
                          {isHost && (
                            <button onClick={() => handleKickPlayer(p.username)} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {(isAdmin || isModerator) && (
                            <button onClick={() => setBanModalTarget(p.username)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors">
                              <AlertCircle className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Warnings */}
              {players.length < 2 && (
                <div
                  className="flex items-center gap-2 px-4 py-3 rounded-xl text-amber-400 text-sm mb-4"
                  style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Potrzeba min. 2 graczy, żeby zacząć
                </div>
              )}

              {/* Ready toggle */}
              <div className="mt-2">
                {!myEntry?.ready ? (
                  <button
                    onClick={() => handleReady(true)}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <Check className="h-4 w-4" />
                    Jestem gotowy
                  </button>
                ) : (
                  <button
                    onClick={() => handleReady(false)}
                    className="w-full py-3 rounded-xl text-slate-300 font-semibold transition-colors flex items-center justify-center gap-2 text-sm"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                  >
                    <X className="h-4 w-4" />
                    Anuluj gotowość
                  </button>
                )}
              </div>
            </div>

            {/* Chat sidebar */}
            <div className="w-72 shrink-0">
              <ChatPanel
                messages={chat.filter((m) => !localMutes.has(m.username))}
                onSend={sendChat}
                username={username}
              />
            </div>
          </div>
        </div>

        {banModalTarget && (
          <BanModal
            targetUsername={banModalTarget}
            onConfirm={handleBanPlayer}
            onCancel={() => setBanModalTarget(null)}
          />
        )}
      </div>
    )
  }

  // ── Finished ─────────────────────────────────────────────────────────────────

  if (phase === 'finished') return (
    <GamePodium
      results={finalResults}
      username={username}
      onPlayAgain={() => { setPhase('lobby'); setFinalResults([]) }}
      onLeave={leaveRoom}
    />
  )

  // ── Round Results ─────────────────────────────────────────────────────────────

  if (phase === 'round-results') return (
    <div
      className="relative flex flex-col items-center justify-center gap-6 px-4"
      style={{ height: 'calc(100dvh - 3.5rem)', background: '#030712' }}
    >
      <ArenaGridBG />
      <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-sm">
        <div className="text-center">
          <h2 className="text-2xl font-black text-slate-100">Wyniki rundy {roundNumber}</h2>
          <p className="text-slate-500 text-sm mt-1">Runda {roundNumber} z {totalRounds}</p>
        </div>
        <div
          className="w-full rounded-2xl overflow-hidden"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
        >
          {roundResults.sort((a, b) => b.score - a.score).map((r, i) => (
            <div
              key={r.username}
              className="flex items-center gap-3 px-4 py-3 last:border-0"
              style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
            >
              <span className="text-slate-500 font-black text-sm w-5 text-center">#{i + 1}</span>
              <UserAvatar username={r.username} size={28} />
              <span className={`flex-1 text-sm font-semibold truncate ${r.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>
                {r.username}
              </span>
              {r.wrongFloor && <span className="text-rose-400 text-xs font-medium">Złe piętro</span>}
              {!r.wrongFloor && r.distance !== null && (
                <span className="text-slate-500 text-xs">{Math.round(r.distance)}px</span>
              )}
              <span className="font-black text-slate-100 text-sm w-14 text-right">{r.score} pkt</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 text-slate-500 text-sm">
          <div
            className="w-2 h-2 rounded-full bg-indigo-500"
            style={{ animation: 'pulse 1.5s ease-in-out infinite' }}
          />
          Następna runda za chwilę…
        </div>
      </div>
      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }`}</style>
    </div>
  )

  // ── Playing ───────────────────────────────────────────────────────────────────

  const opponent = room?.players.find((p) => p.username !== username)
  const myScore = room?.players.find((p) => p.username === username)?.score ?? 0

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-950">
      {currentPanorama && <PanoramaViewer panoramaPath={currentPanorama.panoramaPath} className="h-full w-full" />}

      {/* Top HUD */}
      <div
        className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.7), transparent)' }}
      >
        {/* Round counter */}
        <div className="flex items-center gap-2 text-white text-sm font-bold">
          <Swords className="h-4 w-4 text-violet-400" />
          <span>Runda {roundNumber}/{totalRounds}</span>
        </div>

        {/* Scores — both players */}
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-bold"
            style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)' }}
          >
            <span className="text-indigo-400">{username}</span>
            <span className="text-slate-400">·</span>
            <span className="text-white">{myScore}</span>
            {opponent && (
              <>
                <span className="text-slate-600">vs</span>
                <span className="text-slate-300">{opponent.username}</span>
                <span className="text-slate-400">·</span>
                <span className="text-white">{opponent.score}</span>
              </>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1">
          {hasGuessed && (
            <span className="text-emerald-400 text-xs font-semibold mr-2 animate-pulse">Zgadnięto!</span>
          )}
          <button
            onClick={() => setShowChat(!showChat)}
            className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <MessageSquare className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowMap(!showMap)}
            className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Map className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Map panel */}
      {showMap && (
        <div className="absolute bottom-0 right-0 z-20 sm:bottom-4 sm:right-4 sm:w-[340px] sm:rounded-xl w-full h-2/3 sm:h-auto sm:border"
          style={{ borderColor: 'rgba(255,255,255,0.1)' }}
        >
          <FloorPlanMap onGuess={handleGuess} hasGuessed={hasGuessed} className="h-full" />
          <button
            className="absolute top-2 right-2 sm:hidden z-30 rounded-full p-1.5 text-slate-300"
            style={{ background: 'rgba(0,0,0,0.7)' }}
            onClick={() => setShowMap(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Chat panel */}
      {showChat && (
        <div className="absolute top-0 right-0 bottom-0 z-20 w-72 flex flex-col">
          <ChatPanel
            messages={chat.filter((m) => !localMutes.has(m.username))}
            onSend={sendChat}
            username={username}
          />
          <button
            onClick={() => setShowChat(false)}
            className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors z-10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bottom bar */}
      <div
        className="absolute bottom-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3"
        style={{
          background: 'rgba(0,0,0,0.5)',
          backdropFilter: 'blur(12px)',
          borderTop: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        {/* Map toggle — bottom left */}
        <button
          onClick={() => setShowMap(!showMap)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${showMap ? 'bg-indigo-600 text-white' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
        >
          <Map className="h-4 w-4" />
          <span className="hidden sm:inline">Mapa</span>
        </button>

        {/* Center: waiting status */}
        <div className="text-center">
          {hasGuessed ? (
            <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" />
              Czekam na przeciwnika…
            </span>
          ) : (
            <span className="text-slate-500 text-xs">Zaznacz lokalizację na mapie</span>
          )}
        </div>

        {/* Leave button — right */}
        <button
          onClick={leaveRoom}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-rose-400 hover:text-rose-300 transition-colors"
          style={{ border: '1px solid rgba(239,68,68,0.2)' }}
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Opuść</span>
        </button>
      </div>
    </div>
  )
}
