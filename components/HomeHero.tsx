'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { ggArt, ggIcon } from '@/lib/ggAssets'

interface Props {
  username: string
  rank: number
}

export default function HomeHero({ username, rank }: Props) {
  const [roomCode, setRoomCode] = useState('')
  const [roomError, setRoomError] = useState('')
  const [joiningRoom, setJoiningRoom] = useState(false)
  const [codeExpanded, setCodeExpanded] = useState(false)
  const [activeRooms, setActiveRooms] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    fetch('/api/versus/rooms')
      .then((r) => r.ok ? r.json() : [])
      .then((rooms: unknown[]) => setActiveRooms(rooms.length))
      .catch(() => {})
  }, [])

  // Collapse when clicking outside
  useEffect(() => {
    if (!codeExpanded) return
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setCodeExpanded(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [codeExpanded])

  function toggleCode() {
    setCodeExpanded((v) => {
      if (!v) setTimeout(() => inputRef.current?.focus(), 50)
      return !v
    })
  }

  async function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault()
    const code = roomCode.trim().toUpperCase()
    if (code.length < 4) {
      setRoomError('Wpisz kod pokoju')
      return
    }
    setJoiningRoom(true)
    setRoomError('')
    try {
      const res = await fetch(`/api/versus/room?code=${code}`)
      if (!res.ok) {
        setRoomError('Nie znaleziono pokoju')
      } else {
        router.push(`/versus?join=${code}`)
      }
    } catch {
      setRoomError('Błąd połączenia')
    } finally {
      setJoiningRoom(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      {/* Quick Play CTA */}
      <button
        onClick={() => router.push('/versus?quick=1')}
        className="group relative inline-flex -rotate-[0.8deg] items-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] px-5 py-2.5 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
        style={{ textShadow: '2px 2px 0 #2C0A63' }}
      >
        {activeRooms > 0 && (
          <span
            className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)]"
            style={{ animation: 'ggpulse 1.6s ease-in-out infinite' }}
          />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ggIcon('ui', 'play')} alt="" aria-hidden draggable={false} className="w-5" />
        Szybka gra
      </button>

      {/* Daily puzzle. Surfaced here rather than as a sixth MobileNav tab —
          five tabs are already ~72px each at 360px, and a nav "available today"
          dot would cost a third Prisma query in the (app) layout against a pool
          capped at 3, for a cosmetic marker. */}
      <button
        onClick={() => router.push('/puzzle')}
        className="group relative inline-flex rotate-[0.6deg] items-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-5 py-2.5 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ggArt('puzzlePiece')} alt="" aria-hidden draggable={false} className="w-5" />
        Puzzle dnia
      </button>

      <button
        onClick={() => router.push('/lern-map')}
        className="group relative inline-flex -rotate-[0.5deg] items-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-5 py-2.5 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ggArt('exploreCompass')} alt="" aria-hidden draggable={false} className="w-5" />
        Eksploruj
      </button>

      {/* Room code — collapsed by default, expands on icon click */}
      <div ref={containerRef} className="relative flex items-center">
        <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleCode}
            title="Dołącz przez kod pokoju"
            aria-label="Dołącz przez kod pokoju"
            aria-expanded={codeExpanded}
            className={`flex h-10 w-10 rotate-[1.5deg] cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] font-num text-lg shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 ${
              codeExpanded
                ? 'bg-[var(--gg-yellow)] text-[#141118]'
                : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
            }`}
          >
            #
          </button>

          <div
            className="overflow-hidden transition-all duration-300"
            style={{ maxWidth: codeExpanded ? '240px' : '0px', opacity: codeExpanded ? 1 : 0 }}
          >
            <div className="flex items-center gap-2 pl-1">
              <input
                ref={inputRef}
                type="text"
                value={roomCode}
                onChange={(e) => { setRoomCode(e.target.value.toUpperCase()); setRoomError('') }}
                onKeyDown={(e) => e.key === 'Escape' && setCodeExpanded(false)}
                maxLength={8}
                placeholder="KOD POKOJU"
                aria-label="Kod pokoju"
                className="gg-field w-32 px-3 py-2 font-mono text-sm font-bold uppercase tracking-widest placeholder:font-normal placeholder:tracking-wide"
              />
              <button
                type="submit"
                disabled={joiningRoom}
                className="inline-flex -rotate-1 cursor-pointer items-center gap-1.5 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60"
              >
                {joiningRoom && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Dołącz
              </button>
            </div>
          </div>
        </form>
        {roomError && codeExpanded && (
          <p className="absolute left-0 top-full mt-1 whitespace-nowrap font-mono text-xs font-bold text-[var(--gg-pink)]">
            {roomError}
          </p>
        )}
      </div>
    </div>
  )
}
