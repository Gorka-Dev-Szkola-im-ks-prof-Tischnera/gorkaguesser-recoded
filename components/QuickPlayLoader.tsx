'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { UserAvatar } from '@/components/UserAvatar'
import { useSession } from 'next-auth/react'
import { GGChip, GGDotWash, GGNum, GGSticker } from '@/components/gg'
import TipRotator from '@/features/tips/TipRotator'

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(11_7_19_/_0.95)]">
      {/* Background map */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/maps/gg_floor_1.png"
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover opacity-[0.06]"
      />
      <GGDotWash opacity={0.35} />

      {/* Floating trinkets — the design never leaves a full-bleed screen bare. */}
      <GGSticker art="crosshair" rotate={-8} float={4.2} className="absolute left-[8%] top-[16%] hidden w-20 opacity-70 sm:block" />
      <GGSticker art="star" rotate={12} float={3.6} delay={0.5} className="absolute bottom-[18%] right-[10%] hidden w-16 opacity-70 sm:block" />

      {/* Cancel button */}
      <button
        onClick={handleCancel}
        title="Anuluj"
        aria-label="Anuluj"
        className="absolute right-5 top-5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] bg-[#241B33] font-mono text-lg font-bold leading-none text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150 hover:rotate-6"
      >
        ×
      </button>

      {/* Center card */}
      <div className="relative z-10 flex flex-col items-center gap-6">

        {/* Pulsing rings + avatar */}
        <div className="relative flex items-center justify-center" style={{ width: 120, height: 120 }}>
          {/* Ring 1 */}
          <div className="absolute inset-0 rounded-full border-[3px] border-[var(--gg-pink)] opacity-60" style={{ animation: 'qpRing 2s ease-out infinite' }} />
          {/* Ring 2 (delayed) */}
          <div className="absolute inset-0 rounded-full border-[3px] border-[var(--gg-yellow)] opacity-40" style={{ animation: 'qpRing 2s ease-out 0.7s infinite' }} />
          <style>{`
            @keyframes qpRing {
              0%   { transform: scale(0.9); opacity: 0.8 }
              100% { transform: scale(1.7); opacity: 0 }
            }
          `}</style>
          <div className="relative z-10" style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.5))' }}>
            <UserAvatar
              username={session?.user?.name ?? '?'}
              avatarUrl={session?.user?.image ?? null}
              size={64}
            />
          </div>
        </div>

        {/* Status */}
        <div className="flex flex-col items-center gap-3 text-center">
          {roomFound ? (
            <GGChip tone="lime" tilt className="px-3.5 py-1.5 text-[11px]">
              Znaleziono pokój!
            </GGChip>
          ) : (
            <p
              className="m-0 font-display text-xl uppercase tracking-[1px] text-white"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              {STATUS_CYCLE[statusIdx]}
            </p>
          )}
          {!roomFound && (
            <p className="m-0 font-mono text-[10px] font-bold uppercase tracking-[2px] text-[#9587AE]">
              Solo za <GGNum className="text-[15px] text-[var(--gg-yellow)]">{countdown}s</GGNum>
            </p>
          )}
        </div>

        {/* Progress dots */}
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-2 w-2 rotate-45 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
              style={{ animation: `qpDot 1.2s ease-in-out ${i * 0.2}s infinite`, opacity: 0.4 }}
            />
          ))}
        </div>
        <style>{`
          @keyframes qpDot {
            0%, 100% { opacity: 0.4; transform: rotate(45deg) translateY(0) }
            50%       { opacity: 1;   transform: rotate(45deg) translateY(-4px) }
          }
        `}</style>

        <button
          onClick={handleCancel}
          className="mt-1 cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 pb-1 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[#C2B2D8] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          Anuluj
        </button>

        {/* Matchmaking dead time — a tip, kept under the cancel action. */}
        <TipRotator category="versus" className="mt-1 text-left" />
      </div>
    </div>
  )
}
