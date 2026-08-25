'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { UserAvatar } from '@/components/UserAvatar'
import { X, Swords, Gamepad2 } from 'lucide-react'

const STATUS_CYCLE = [
  'Szukam dostępnego pokoju…',
  'Sprawdzam dostępność…',
  'Przygotowanie meczu…',
]

export default function QueuePage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [countdown, setCountdown] = useState(10)
  const [statusIdx, setStatusIdx] = useState(0)
  const [roomFound, setRoomFound] = useState<string | null>(null)
  const foundRef = useRef(false)
  const cancelledRef = useRef(false)

  const pollForRoom = useCallback(async () => {
    if (foundRef.current || cancelledRef.current) return
    try {
      const res = await fetch('/api/game/quickplay')
      if (!res.ok) return
      const { roomCode } = await res.json()
      if (roomCode && !foundRef.current) {
        foundRef.current = true
        setRoomFound(roomCode)
        setTimeout(() => {
          if (!cancelledRef.current) router.push(`/versus?join=${roomCode}`)
        }, 800)
      }
    } catch {}
  }, [router])

  useEffect(() => {
    pollForRoom()
    const iv = setInterval(pollForRoom, 3000)
    return () => clearInterval(iv)
  }, [pollForRoom])

  useEffect(() => {
    if (roomFound) return
    const iv = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(iv)
          if (!foundRef.current && !cancelledRef.current) router.push('/game')
          return 0
        }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(iv)
  }, [roomFound, router])

  useEffect(() => {
    const iv = setInterval(() => setStatusIdx((i) => (i + 1) % STATUS_CYCLE.length), 2000)
    return () => clearInterval(iv)
  }, [])

  function handleCancel() {
    cancelledRef.current = true
    router.push('/home')
  }

  const username = session?.user?.name ?? '?'
  const avatarUrl = session?.user?.image ?? null

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Floor plan subtle bg */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/maps/gg_floor_1.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-[0.03] select-none"
        />
        {/* Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-violet-600/5 rounded-full blur-3xl" />
      </div>

      {/* Cancel */}
      <button
        onClick={handleCancel}
        className="absolute top-6 right-6 z-10 p-2.5 rounded-full bg-slate-800/80 border-2 border-[var(--gg-edge)] text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="relative z-10 flex flex-col items-start gap-10 max-w-md w-full">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 text-slate-500 text-sm mb-2">
            <Swords className="h-4 w-4" />
            <span>Szybka gra</span>
          </div>
          <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-50">Matchmaking</h1>
          <p className="text-slate-400 text-sm mt-1">Szukamy dla Ciebie pokoju…</p>
        </div>

        {/* Avatar + rings */}
        <div className="flex items-center gap-6">
          <div className="relative flex items-center justify-center" style={{ width: 96, height: 96 }}>
            <div
              className="absolute inset-0 rounded-full border-2 border-indigo-500/40"
              style={{ animation: 'qpRing 2s ease-out infinite' }}
            />
            <div
              className="absolute inset-0 rounded-full border-2 border-indigo-400/20"
              style={{ animation: 'qpRing 2s ease-out 0.7s infinite' }}
            />
            <div
              className="absolute inset-0 rounded-full border border-violet-500/20"
              style={{ animation: 'qpRing 2.5s ease-out 1.2s infinite' }}
            />
            <style>{`
              @keyframes qpRing {
                0%   { transform: scale(0.85); opacity: 0.8 }
                100% { transform: scale(1.8);  opacity: 0 }
              }
            `}</style>
            <div className="relative z-10">
              <UserAvatar username={username} avatarUrl={avatarUrl} size={64} />
            </div>
          </div>

          <div className="space-y-1">
            <p className="font-bold text-slate-50 text-lg">{username}</p>
            {roomFound ? (
              <p className="text-emerald-400 font-semibold text-sm animate-pulse">Znaleziono pokój!</p>
            ) : (
              <p className="text-slate-400 text-sm transition-all">{STATUS_CYCLE[statusIdx]}</p>
            )}
            {!roomFound && (
              <p className="text-slate-600 text-xs font-mono">
                Gra solo za{' '}
                <span className="text-indigo-400 font-bold tabular-nums">{countdown}s</span>
              </p>
            )}
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2 h-2 rounded-full bg-indigo-500"
              style={{ animation: `qpDot 1.2s ease-in-out ${i * 0.2}s infinite`, opacity: 0.4 }}
            />
          ))}
          <style>{`
            @keyframes qpDot {
              0%, 100% { opacity: 0.4; transform: translateY(0) }
              50%       { opacity: 1;   transform: translateY(-4px) }
            }
          `}</style>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => { cancelledRef.current = true; router.push('/game') }}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border-2 border-[var(--gg-edge)] text-slate-300 font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
          >
            <Gamepad2 className="h-4 w-4 text-slate-500" />
            Graj solo od razu
          </button>
          <button
            onClick={handleCancel}
            className="text-slate-500 text-sm hover:text-slate-300 transition-colors px-3 py-2.5"
          >
            Anuluj
          </button>
        </div>
      </div>
    </div>
  )
}
