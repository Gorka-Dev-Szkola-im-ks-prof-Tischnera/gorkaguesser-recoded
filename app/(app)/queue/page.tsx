'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { UserAvatar } from '@/components/UserAvatar'
import { GGGrain, GGSticker } from '@/components/gg'
import TipRotator from '@/features/tips/TipRotator'

const STATUS_CYCLE = [
  'Szukam dostępnego pokoju…',
  'Sprawdzam dostępność…',
  'Przygotowanie meczu…',
]

const SONAR = ['var(--gg-pink)', 'var(--gg-yellow)', 'var(--gg-cyan)']
const BOUNCERS = ['var(--gg-pink)', 'var(--gg-yellow)', 'var(--gg-lime)', 'var(--gg-cyan)']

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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#140B20] px-4 py-10">
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.55} />

      <GGSticker art="star" rotate={-12} float={3.6} className="pointer-events-none absolute left-[8%] top-[14%] w-[72px] sm:w-[96px]" />
      <GGSticker art="knot" rotate={6} float={4.4} delay={0.5} className="pointer-events-none absolute bottom-[16%] right-[7%] w-[84px] sm:w-[118px]" />

      {/* Cancel */}
      <button
        onClick={handleCancel}
        aria-label="Anuluj szukanie"
        className="absolute right-4 top-4 z-20 flex h-11 w-11 cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] font-mono text-xl font-bold text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:text-[var(--gg-pink)]"
      >
        ×
      </button>

      <div className="relative z-10 flex w-full max-w-[420px] flex-col items-center gap-5 text-center">
        {/* Sonar + avatar */}
        <div className="relative flex h-[184px] w-[184px] items-center justify-center">
          {SONAR.map((colour, i) => (
            <span
              key={colour}
              aria-hidden
              className="absolute inset-0 rounded-full"
              style={{ border: `4px solid ${colour}`, animation: `ggring 1.6s ease-out ${i * 0.5}s infinite` }}
            />
          ))}
          <div className="relative z-10" style={{ filter: 'drop-shadow(4px 5px 0 rgb(0 0 0 / 0.4))' }}>
            <UserAvatar username={username} avatarUrl={avatarUrl} size={116} />
          </div>
        </div>

        <h1
          className="m-0 font-display text-[clamp(1.6rem,5vw,2.4rem)] uppercase leading-none tracking-[1px] text-white"
          style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
        >
          Szukam przeciwnika…
        </h1>

        <p className="m-0 font-ui text-[15px] font-bold text-white">{username}</p>

        {roomFound ? (
          <span
            className="border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)]"
            style={{ animation: 'ggtick 1s ease-in-out infinite' }}
          >
            Znaleziono pokój!
          </span>
        ) : (
          <span
            className="font-mono text-[12px] uppercase tracking-[1px] text-[#CDB9F2]"
            style={{ animation: 'ggpulse 2s infinite' }}
          >
            {STATUS_CYCLE[statusIdx]}
          </span>
        )}

        {/* Bouncing squares */}
        <div className="flex gap-2.5" aria-hidden>
          {BOUNCERS.map((colour, i) => (
            <span
              key={colour}
              className="h-3.5 w-3.5 border-2 border-[var(--gg-edge)]"
              style={{ background: colour, animation: `ggbounce 1s ease-in-out ${i * 0.15}s infinite` }}
            />
          ))}
        </div>

        {!roomFound && (
          <span className="border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)]">
            Solo za <span className="font-num text-base tabular-nums">{countdown}</span> s
          </span>
        )}

        <p className="m-0 max-w-[380px] font-ui text-[13px] leading-relaxed text-[#E7DBFA]">
          Jeśli nikt się nie zjawi, odpalimy grę solo — punkty i tak wpadną.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <button
            onClick={() => { cancelledRef.current = true; router.push('/game') }}
            className="cursor-pointer -rotate-1 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-6 py-3 font-display text-base uppercase tracking-[1px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_6px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            Graj solo teraz
          </button>
          <button
            onClick={handleCancel}
            className="cursor-pointer border-[3px] border-dashed border-[#9587AE] px-5 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#F5EDFF] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
        </div>

        {/* Below the actions, so it never competes with "Graj solo teraz". */}
        <TipRotator category="versus" className="mt-2 text-left" />
      </div>
    </div>
  )
}
