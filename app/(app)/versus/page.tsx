'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useSession } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import type { Floor, Building } from '@/lib/constants'
import {
  Swords, Users, Check, X, Send, Map, Copy,
  Lock, Globe, ArrowLeft, Crown, MessageSquare,
  RefreshCw, Hash, AlertCircle, VolumeX, Clock, Plus, Zap
} from 'lucide-react'
import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'

// ── Types ─────────────────────────────────────────────────────────────────────

interface Player { socketId: string; username: string; avatarUrl?: string | null; ready: boolean; score: number }
interface RoomState { code: string; players: Player[]; status: 'lobby' | 'playing' | 'results'; currentRound: number; totalRounds: number; hostUsername: string }
interface PlayerRoundResult { username: string; score: number; distance: number | null; wrongFloor: boolean; totalScore: number }
interface ChatMsg { username: string; text: string; timestamp: number; isSystem?: boolean }
type Phase = 'browser' | 'lobby' | 'playing' | 'round-results' | 'finished'

// ── Utility SVGs ──────────────────────────────────────────────────────────────

function CrossedSwordsSVG() {
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full text-violet-400">
      <defs>
        <linearGradient id="swordGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.8" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {/* Left sword */}
      <rect x="20" y="30" width="8" height="50" fill="url(#swordGrad)" transform="rotate(-35 24 55)" />
      <polygon points="24,25 20,20 28,20" fill="currentColor" opacity="0.6" />
      {/* Right sword */}
      <rect x="72" y="30" width="8" height="50" fill="url(#swordGrad)" transform="rotate(35 76 55)" />
      <polygon points="76,25 72,20 80,20" fill="currentColor" opacity="0.6" />
      {/* Center circle */}
      <circle cx="50" cy="50" r="6" fill="currentColor" opacity="0.7" />
    </svg>
  )
}

function ArenaGridBG() {
  return (
    <div
      className="fixed inset-0 pointer-events-none opacity-20"
      style={{
        backgroundImage: `
          linear-gradient(0deg, transparent calc(100% - 1px), rgba(139, 92, 246, 0.2) calc(100% - 1px)),
          linear-gradient(90deg, transparent calc(100% - 1px), rgba(139, 92, 246, 0.2) calc(100% - 1px))
        `,
        backgroundSize: '60px 60px',
      }}
    />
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
  const statusColor = room.status === 'waiting' ? 'from-emerald-500/20 to-emerald-500/5' : room.status === 'playing' ? 'from-amber-500/20 to-amber-500/5' : 'from-slate-500/10 to-slate-600/5'
  const statusLabel = room.status === 'waiting' ? 'Czeka' : room.status === 'playing' ? 'W grze' : 'Skończona'
  const statusBadgeColor = room.status === 'waiting' ? 'text-emerald-400 bg-emerald-400/10' : room.status === 'playing' ? 'text-amber-400 bg-amber-400/10' : 'text-slate-500 bg-slate-700/40'
  const isFull = room.currentPlayers >= room.maxPlayers

  return (
    <div className={`bg-gradient-to-br ${statusColor} border border-slate-700/50 rounded-lg p-4 mb-2 hover:border-slate-600 transition-all hover:shadow-lg hover:shadow-violet-500/10 cursor-pointer group`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {room.isPrivate ? <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" /> : <Globe className="h-3.5 w-3.5 text-slate-600 shrink-0" />}
            <span className="font-bold text-sm text-slate-100 truncate">{room.name || `Pokój ${room.code}`}</span>
          </div>
          <p className="text-xs text-slate-500">{room.gamemode === 'health_loss' ? 'Utrata HP' : room.gamemode === 'best_score' ? 'Najlepszy wynik' : 'Standard'}</p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${statusBadgeColor}`}>{statusLabel}</span>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex -space-x-2">
          {room.players.slice(0, 5).map((p, i) => (
            <div key={i} className="ring-2 ring-slate-900 rounded-full shrink-0">
              <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={28} />
            </div>
          ))}
          {room.currentPlayers > 5 && (
            <div className="w-7 h-7 rounded-full bg-slate-700 ring-2 ring-slate-900 flex items-center justify-center flex-shrink-0">
              <span className="text-[8px] font-bold text-slate-400">+{room.currentPlayers - 5}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 font-semibold">{room.currentPlayers}/{room.maxPlayers}</span>
          <button
            disabled={isFull || room.status !== 'waiting'}
            onClick={() => onJoin(room.code)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-violet-600"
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
      <div className="bg-slate-900 border border-slate-700/60 rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/60">
          <h2 className="font-bold text-lg">Stwórz pokój</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nazwa pokoju</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} placeholder="Pokój gracza" className="mt-1.5 w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/60" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Gracze</label>
            <div className="flex gap-1.5 mt-1.5">
              {[2,3,4,5,6,8].map((n) => (
                <button key={n} onClick={() => setMaxPlayers(n)} className={`flex-1 py-1.5 rounded-lg text-sm font-semibold transition-colors ${maxPlayers === n ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tryb gry</label>
            <div className="flex gap-2 mt-1.5">
              {[['standard','Standard'],['health_loss','Utrata HP'],['best_score','Najlepszy wynik']].map(([k,l]) => (
                <button key={k} onClick={() => setGamemode(k)} className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors border ${gamemode === k ? 'bg-violet-600/20 border-violet-500/60 text-violet-300' : 'bg-slate-800/60 border-slate-700/40 text-slate-400 hover:bg-slate-800'}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rundy</label>
              <div className="flex gap-1.5 mt-1.5">
                {[3,5,7].map((r) => (
                  <button key={r} onClick={() => setRounds(r)} className={`flex-1 py-1.5 rounded-lg text-sm font-semibold transition-colors ${rounds === r ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>{r}</button>
                ))}
              </div>
            </div>
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Czas</label>
              <div className="flex gap-1.5 mt-1.5">
                {[30,60,120].map((t) => (
                  <button key={t} onClick={() => setTime(t)} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors ${time === t ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>{t < 60 ? `${t}s` : `${t/60}min`}</button>
                ))}
              </div>
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <div onClick={() => setIsPrivate(!isPrivate)} className={`w-9 h-5 rounded-full transition-colors relative ${isPrivate ? 'bg-indigo-600' : 'bg-slate-700'}`}>
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${isPrivate ? 'translate-x-4' : 'translate-x-0.5'}`} />
            </div>
            <span className="text-sm text-slate-300">Prywatny pokój</span>
          </label>
        </div>
        <div className="px-5 pb-4">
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

// ── Ban Modal ────────────────────────────────────────────────────────────────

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
      <div className="bg-slate-900 border border-rose-500/30 rounded-2xl w-full max-w-sm shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-rose-500/20">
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
                <button key={d} onClick={() => setDays(d)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${days === d ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
                  {d} dni
                </button>
              ))}
              <button onClick={() => setDays(null)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${days === null ? 'bg-rose-700 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
                Permanentnie
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Powód</label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Podaj powód blokady…" className="mt-2 w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-rose-500/60 resize-none" rows={3} />
          </div>
        </div>
        <div className="px-5 pb-4 flex gap-2">
          <button onClick={onCancel} className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm transition-colors">
            Anuluj
          </button>
          <button onClick={() => { onConfirm(days, reason); onCancel() }} disabled={!reason.trim()} className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors">
            Zablokuj
          </button>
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
    <div className="flex flex-col h-full bg-slate-900/80 border-l border-slate-800/60">
      <div className="px-4 py-3 border-b border-slate-800/60 flex items-center gap-2 shrink-0">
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
                <div key={mi}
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
      <div className="px-3 py-2.5 border-t border-slate-800/60 flex gap-2 shrink-0">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Napisz…"
          maxLength={200}
          className="flex-1 bg-slate-800 border border-slate-700/60 rounded-xl px-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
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

function GamePodium({ results, onPlayAgain, onLeave, username }: { results: PodiumEntry[]; onPlayAgain: () => void; onLeave: () => void; username: string }) {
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
  const PODIUM_ORDER = [top3[1], top3[0], top3[2]]
  const PODIUM_STYLES = [
    { pt: 'pt-7',  medal: '🥈', bg: 'from-slate-500/15', border: 'border-slate-700/40', text: 'text-slate-400' },
    { pt: 'pt-14', medal: '🥇', bg: 'from-amber-500/20', border: 'border-amber-500/30', text: 'text-amber-400' },
    { pt: 'pt-0',  medal: '🥉', bg: 'from-amber-700/15', border: 'border-amber-700/30', text: 'text-amber-700' },
  ]

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center gap-8 px-4">
      <h1 className="text-3xl font-black text-slate-100">Koniec gry!</h1>
      <div className="grid grid-cols-3 gap-3 items-end w-full max-w-sm">
        {PODIUM_ORDER.map((player, pi) => {
          const origIdx = [1, 0, 2][pi]
          const s = PODIUM_STYLES[pi]
          const rank = origIdx + 1
          if (!player || rank > visible) return <div key={pi} />
          return (
            <div key={pi} className={`bg-gradient-to-b ${s.bg} to-slate-900 border ${s.border} rounded-2xl p-4 flex flex-col items-center gap-2 ${s.pt} transition-all duration-500`}
              style={{ opacity: rank <= visible ? 1 : 0, transform: rank <= visible ? 'translateY(0)' : 'translateY(20px)' }}>
              <span className="text-3xl">{s.medal}</span>
              <UserAvatar username={player.username} size={48} />
              <span className={`font-bold text-sm text-center truncate max-w-full px-1 ${player.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>{player.username}</span>
              <span className={`text-xs font-semibold ${s.text}`}>{player.totalScore} pkt</span>
            </div>
          )
        })}
      </div>
      {sorted.length > 3 && (
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {sorted.slice(3).map((p, i) => (
            <div key={p.username} className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-800/60 last:border-0">
              <span className="text-slate-500 text-sm font-bold w-6 text-center">#{i + 4}</span>
              <UserAvatar username={p.username} size={28} />
              <span className={`flex-1 text-sm font-semibold ${p.username === username ? 'text-indigo-400' : 'text-slate-300'}`}>{p.username}</span>
              <span className="text-sm font-bold text-slate-200">{p.totalScore} pkt</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-3">
        <button onClick={onLeave} className="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-semibold text-sm hover:bg-slate-700 transition-colors">
          Wróć do menu
        </button>
        <button onClick={onPlayAgain} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors">
          <RefreshCw className="h-4 w-4" />
          Zagraj ponownie
        </button>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function VersusPage() {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const router = useRouter()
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
  const roomCodeInputRef = useRef<HTMLInputElement>(null)

  const username = session?.user?.name ?? 'Gracz'
  const isAdmin = session?.user?.isAdmin
  const isModerator = session?.user?.isModerator
  const myEntry = room?.players.find((p) => p.username === username)
  const isHost = room?.hostUsername === username

  useEffect(() => {
    const joinCode = searchParams.get('join')
    if (joinCode) {
      const timer = setTimeout(() => {
        joinRoom(joinCode.toUpperCase())
      }, 800)
      return () => clearTimeout(timer)
    }
  }, [searchParams])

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
    socket.on('player_muted', (username) => {
      setChat((c) => [...c, { username: 'System', text: `${username} został wyciszony`, timestamp: Date.now(), isSystem: true }])
    })

    return () => { socket.disconnect() }
  }, [])

  useEffect(() => {
    if (phase !== 'browser') return
    fetchRooms()
    const interval = setInterval(fetchRooms, 5000)
    return () => clearInterval(interval)
  }, [phase])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (roomCodeInputRef.current && !roomCodeInputRef.current.contains(e.target as Node)) {
        setRoomCodeExpanded(false)
      }
    }
    if (roomCodeExpanded) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [roomCodeExpanded])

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
      const newMutes = new Set(mutes)
      if (newMutes.has(targetUsername)) {
        newMutes.delete(targetUsername)
      } else {
        newMutes.add(targetUsername)
      }
      return newMutes
    })
  }

  async function handleBanPlayer(days: number | null, reason: string) {
    if (!banModalTarget) return
    try {
      const res = await fetch(`/api/moderate/users/${banModalTarget}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      })
      if (res.ok) {
        setChat((c) => [...c, { username: 'System', text: `${banModalTarget} został zablokowany`, timestamp: Date.now(), isSystem: true }])
      }
    } catch {}
    setBanModalTarget(null)
  }

  // ── Browser (room list) ──────────────────────────────────────────────────────

  if (phase === 'browser') return (
    <div className="relative bg-[#030712] overflow-hidden" style={{ height: 'calc(100dvh - 3.5rem)' }}>
      <ArenaGridBG />
      {showCreateModal && <CreateRoomModal onClose={() => setShowCreateModal(false)} onCreate={createRoom} />}

      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <div className="border-b border-slate-800/40 bg-slate-950/60 backdrop-blur-sm px-6 py-4 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <Link href="/home" className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 transition-colors text-sm font-medium">
                <ArrowLeft className="h-4 w-4" />
                <span>Wróć</span>
              </Link>
              <div className="w-px h-6 bg-slate-700/40" />
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 text-violet-400">
                  <CrossedSwordsSVG />
                </div>
                <div>
                  <h1 className="text-lg font-black text-slate-100 tracking-tight">VERSUS ARENA</h1>
                  <p className="text-xs text-slate-500">Zmierz się z graczami online</p>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors shadow-lg shadow-violet-500/20 shrink-0"
            >
              <Plus className="h-4 w-4" />
              Stwórz
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-6 py-2.5 bg-rose-500/10 border-b border-rose-500/30 text-rose-400 text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
            <button onClick={() => setError('')} className="ml-auto"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}

        {/* Main content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Room list - main area */}
          <div className="flex-1 flex flex-col border-r border-slate-800/40 px-6 py-4">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-slate-400">Aktywne pokoje ({availableRooms.length})</span>
              <button onClick={fetchRooms} className={`p-1.5 rounded-lg text-slate-500 hover:text-slate-300 transition-colors ${loadingRooms ? 'animate-spin' : ''}`}>
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {availableRooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-500">
                  <Swords className="h-12 w-12 opacity-20" />
                  <p className="text-sm font-medium">Brak dostępnych pokoi</p>
                  <p className="text-xs">Stwórz swój i zaproś przyjaciół!</p>
                </div>
              ) : (
                availableRooms.map((r) => <RoomCard key={r.code} room={r} onJoin={joinRoom} />)
              )}
            </div>
          </div>

          {/* Right sidebar */}
          <div className="w-72 shrink-0 border-l border-slate-800/40 flex flex-col bg-gradient-to-b from-slate-900/40 to-transparent">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Join by code */}
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <Hash className="h-3 w-3" />
                  Kod pokoju
                </h3>
                <div className="relative">
                  {!roomCodeExpanded ? (
                    <button
                      onClick={() => { setRoomCodeExpanded(true); setTimeout(() => roomCodeInputRef.current?.focus(), 0) }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors text-xs font-medium"
                    >
                      Wpisz kod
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
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/60 text-center font-mono font-bold tracking-widest"
                    />
                  )}
                </div>
              </div>

              {/* Stats */}
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <Zap className="h-3 w-3" />
                  Arena
                </h3>
                <div className="space-y-2">
                  <div className="bg-slate-800/40 rounded-lg p-3 border border-slate-700/30">
                    <p className="text-xs text-slate-500 mb-1">Pokoi aktywnych</p>
                    <p className="text-lg font-bold text-violet-400">{availableRooms.length}</p>
                  </div>
                  <div className="bg-slate-800/40 rounded-lg p-3 border border-slate-700/30">
                    <p className="text-xs text-slate-500 mb-1">Graczy online</p>
                    <p className="text-lg font-bold text-emerald-400">{availableRooms.reduce((sum, r) => sum + r.currentPlayers, 0)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  // ── Lobby ────────────────────────────────────────────────────────────────────

  if (phase === 'lobby') return (
    <div className="relative bg-[#030712]" style={{ height: 'calc(100dvh - 3.5rem)' }}>
      <ArenaGridBG />
      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <div className="border-b border-slate-800/40 bg-slate-950/60 backdrop-blur-sm px-6 py-3 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <button onClick={leaveRoom} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-sm font-bold text-slate-200">Poczekalnia</h2>
              <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700/40 rounded-lg px-3 py-1.5">
                <span className="font-mono font-bold text-slate-200 tracking-widest text-sm">{roomCode}</span>
                <button onClick={copyCode} className="text-slate-400 hover:text-slate-200 transition-colors p-0.5">
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              {room?.players.length ?? 0}/{room?.players.length ?? 0} Graczy
            </div>
          </div>
        </div>

        {error && <p className="text-rose-400 text-sm px-6 py-2 border-b border-slate-800/40">{error}</p>}

        {/* Main content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Players - left */}
          <div className="flex-1 overflow-y-auto border-r border-slate-800/40 px-6 py-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Gracze ({room?.players.length ?? 0})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {room?.players.map((p) => (
                <div key={p.socketId} className="bg-gradient-to-br from-slate-800/40 to-slate-900/20 border border-slate-700/40 rounded-lg p-4 hover:border-slate-600/60 transition-all hover:shadow-lg hover:shadow-violet-500/5">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="relative">
                      <UserAvatar username={p.username} avatarUrl={p.avatarUrl} size={48} />
                      {p.username === room?.hostUsername && (
                        <div className="absolute -top-1.5 -right-1.5 bg-amber-500 rounded-full p-1.5 border border-amber-600">
                          <Crown className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className={`font-bold text-sm truncate ${p.username === username ? 'text-indigo-400' : 'text-slate-100'}`}>
                          {p.username}
                        </p>
                        {p.username === username && <span className="text-[9px] text-slate-500 shrink-0">(ty)</span>}
                      </div>
                      <div className={`flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full mt-1.5 w-fit ${p.ready ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700/60 text-slate-500'}`}>
                        {p.ready ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {p.ready ? 'Gotowy' : 'Czeka…'}
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  {isHost && p.username !== username && (
                    <div className="flex gap-1.5 pt-3 border-t border-slate-700/30">
                      <button onClick={() => handleKickPlayer(p.username)} className="flex-1 px-2 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors text-xs font-medium" title="Wyrzuć">
                        <X className="h-3.5 w-3.5 mx-auto" />
                      </button>
                      <button onClick={() => handleMutePlayer(p.username)} className="flex-1 px-2 py-1.5 rounded-lg text-amber-400 hover:bg-amber-500/10 transition-colors text-xs font-medium" title="Wycisz">
                        <VolumeX className="h-3.5 w-3.5 mx-auto" />
                      </button>
                    </div>
                  )}
                  {(isAdmin || isModerator) && p.username !== username && (
                    <button onClick={() => setBanModalTarget(p.username)} className="w-full mt-3 px-2 py-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors text-xs font-medium border-t border-slate-700/30" title="Zablokuj">
                      <AlertCircle className="h-3.5 w-3.5 mx-auto" />
                    </button>
                  )}
                  {p.username !== username && (
                    <button onClick={() => handleLocalMutePlayer(p.username)} className={`w-full mt-2 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${localMutes.has(p.username) ? 'text-slate-600 bg-slate-700/40' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-700/20'}`} title={localMutes.has(p.username) ? 'Wyciszony lokalnie' : 'Wycisz (dla ciebie)'}>
                      <VolumeX className="h-3 w-3 mx-auto" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {room && room.players.length < 2 && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-sm mt-4">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Potrzeba min. 2 graczy
              </div>
            )}

            {/* Ready toggle */}
            <div className="mt-4">
              {!myEntry?.ready ? (
                <button onClick={() => handleReady(true)} className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors flex items-center justify-center gap-2 text-sm">
                  <Check className="h-4 w-4" />
                  Jestem gotowy
                </button>
              ) : (
                <button onClick={() => handleReady(false)} className="w-full py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition-colors border border-slate-700 flex items-center justify-center gap-2 text-sm">
                  <X className="h-4 w-4" />
                  Anuluj
                </button>
              )}
            </div>
          </div>

          {/* Chat - right */}
          <div className="w-72 shrink-0 flex flex-col bg-slate-900/40 border-l border-slate-800/40">
            <ChatPanel messages={chat.filter(m => !localMutes.has(m.username))} onSend={sendChat} username={username} />
          </div>
        </div>
      </div>

      {banModalTarget && (
        <BanModal targetUsername={banModalTarget} onConfirm={handleBanPlayer} onCancel={() => setBanModalTarget(null)} />
      )}
    </div>
  )

  // ── Finished (podium) ────────────────────────────────────────────────────────

  if (phase === 'finished') return (
    <GamePodium
      results={finalResults}
      username={username}
      onPlayAgain={() => { setPhase('lobby'); setFinalResults([]) }}
      onLeave={leaveRoom}
    />
  )

  // ── Round results ────────────────────────────────────────────────────────────

  if (phase === 'round-results') return (
    <div className="relative bg-slate-950 flex flex-col items-center justify-center gap-6 px-4" style={{ height: 'calc(100dvh - 3.5rem)' }}>
      <h2 className="text-2xl font-bold">Wyniki rundy {roundNumber}</h2>
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        {roundResults.sort((a, b) => b.score - a.score).map((r, i) => (
          <div key={r.username} className="flex items-center gap-3 px-4 py-3 border-b border-slate-800/50 last:border-0 text-sm">
            <span className="text-slate-500 font-bold w-5 text-center">#{i + 1}</span>
            <UserAvatar username={r.username} size={28} />
            <span className={`flex-1 font-semibold truncate ${r.username === username ? 'text-indigo-400' : 'text-slate-200'}`}>{r.username}</span>
            {r.wrongFloor && <span className="text-rose-400 text-xs">Złe piętro</span>}
            {!r.wrongFloor && r.distance !== null && <span className="text-slate-500 text-xs">{Math.round(r.distance)}px</span>}
            <span className="font-bold text-slate-200 w-14 text-right">{r.score} pkt</span>
          </div>
        ))}
      </div>
      <p className="text-slate-500 text-sm">Następna runda za chwilę…</p>
    </div>
  )

  // ── Playing ──────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-slate-950">
      {currentPanorama && <PanoramaViewer panoramaPath={currentPanorama.panoramaPath} className="h-full w-full" />}

      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center gap-2 text-white text-sm font-bold">
          <Swords className="h-4 w-4 text-violet-400" />
          Runda {roundNumber}/{totalRounds}
        </div>
        {hasGuessed && (
          <span className="text-emerald-400 text-sm font-semibold animate-pulse">Zgadnięto! Czekanie…</span>
        )}
        <div className="flex items-center gap-2">
          <button onClick={() => setShowChat(!showChat)} className="p-2 rounded-lg text-white/80 hover:bg-white/10 transition-colors">
            <MessageSquare className="h-4 w-4" />
          </button>
          <button onClick={() => setShowMap(!showMap)} className="p-2 rounded-lg text-white/80 hover:bg-white/10 transition-colors">
            <Map className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showMap && (
        <div className="absolute bottom-0 right-0 z-20 sm:bottom-4 sm:right-4 sm:w-[340px] sm:rounded-xl w-full h-2/3 sm:h-auto sm:border sm:border-slate-700">
          <FloorPlanMap onGuess={handleGuess} hasGuessed={hasGuessed} className="h-full" />
          <button className="absolute top-2 right-2 sm:hidden z-30 rounded-full bg-slate-800 p-1.5 text-slate-300" onClick={() => setShowMap(false)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showChat && (
        <div className="absolute top-0 right-0 bottom-0 z-20 w-72 flex flex-col">
          <ChatPanel messages={chat.filter(m => !localMutes.has(m.username))} onSend={sendChat} username={username} />
          <button onClick={() => setShowChat(false)} className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors z-10">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}
