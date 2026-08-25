'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { X } from 'lucide-react'
import { UserAvatar } from '@/components/UserAvatar'
import { useSession } from 'next-auth/react'

interface Props {
  onCancel: () => void
  onReady: (roomCode: string | null) => void
}

const STATUS_CYCLE = [
  'Szukam pokoju…',
  'Sprawdzam dostępność…',
  'Przygotowanie…',
]

export default function QuickPlayLoader({ onCancel, onReady }: Props) {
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
        setTimeout(() => { if (!cancelledRef.current) onReady(roomCode) }, 800)
      }
    } catch {}
  }, [onReady])

  // Poll immediately, then every 3s
  useEffect(() => {
    pollForRoom()
    const interval = setInterval(pollForRoom, 3000)
    return () => clearInterval(interval)
  }, [pollForRoom])

  // Countdown timer
  useEffect(() => {
    if (roomFound) return
    const interval = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(interval)
          if (!foundRef.current && !cancelledRef.current) onReady(null)
          return 0
        }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [roomFound, onReady])

  // Cycle status text
  useEffect(() => {
    const interval = setInterval(() => {
      setStatusIdx((i) => (i + 1) % STATUS_CYCLE.length)
    }, 2000)
    return () => clearInterval(interval)
  }, [])

  function handleCancel() {
    cancelledRef.current = true
    onCancel()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 backdrop-blur-md">
      {/* Background map */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/maps/gg_floor_1.png"
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-[0.04] pointer-events-none select-none"
      />

      {/* Cancel button */}
      <button
        onClick={handleCancel}
        className="absolute top-5 right-5 z-10 p-2 rounded-full bg-slate-800/80 border-2 border-[var(--gg-edge)] text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Center card */}
      <div className="relative flex flex-col items-center gap-6 z-10">

        {/* Pulsing rings + avatar */}
        <div className="relative flex items-center justify-center" style={{ width: 120, height: 120 }}>
          {/* Ring 1 */}
          <div className="absolute inset-0 rounded-full border-2 border-indigo-500/40" style={{ animation: 'qpRing 2s ease-out infinite' }} />
          {/* Ring 2 (delayed) */}
          <div className="absolute inset-0 rounded-full border-2 border-indigo-500/25" style={{ animation: 'qpRing 2s ease-out 0.7s infinite' }} />
          <style>{`
            @keyframes qpRing {
              0%   { transform: scale(0.9); opacity: 0.8 }
              100% { transform: scale(1.7); opacity: 0 }
            }
          `}</style>
          <div className="relative z-10">
            <UserAvatar
              username={session?.user?.name ?? '?'}
              avatarUrl={session?.user?.image ?? null}
              size={64}
            />
          </div>
        </div>

        {/* Status */}
        <div className="text-center space-y-2">
          {roomFound ? (
            <p className="text-emerald-400 font-bold text-lg animate-pulse">Znaleziono pokój!</p>
          ) : (
            <p className="text-slate-300 font-semibold text-base transition-opacity">{STATUS_CYCLE[statusIdx]}</p>
          )}
          {!roomFound && (
            <p className="text-slate-500 text-sm font-mono tabular-nums">
              Solo za <span className="text-indigo-400 font-bold">{countdown}s</span>
            </p>
          )}
        </div>

        {/* Progress dots */}
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-indigo-500"
              style={{ animation: `qpDot 1.2s ease-in-out ${i * 0.2}s infinite`, opacity: 0.4 }}
            />
          ))}
        </div>
        <style>{`
          @keyframes qpDot {
            0%, 100% { opacity: 0.4; transform: translateY(0) }
            50%       { opacity: 1;   transform: translateY(-4px) }
          }
        `}</style>

        <button
          onClick={handleCancel}
          className="text-slate-500 text-sm hover:text-slate-300 transition-colors mt-2"
        >
          Anuluj
        </button>
      </div>
    </div>
  )
}
