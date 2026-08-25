'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { ggIcon } from '@/lib/ggAssets'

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
        onClick={() => router.push('/queue')}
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
        <img src={ggIcon('ui', 'play')} alt="" aria-hidden draggable={false} className="w-4" />
        Szybka gra
      </button>

      {/* Room code — collapsed by default, expands on icon click */}
      <div ref={containerRef} className="relative flex items-center">
        <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleCode}
            title="Dołącz przez kod pokoju"
            aria-expanded={codeExpanded}
            className={`flex h-9 w-9 items-center justify-center border-2 border-[var(--gg-edge)] font-mono text-sm font-bold shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 ${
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
                className="w-32 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-1.5 font-mono text-sm font-bold uppercase tracking-widest text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] outline-none placeholder:font-normal placeholder:tracking-wide placeholder:text-[var(--gg-meta)] focus:border-[var(--gg-pink)]"
              />
              <button
                type="submit"
                disabled={joiningRoom}
                className="inline-flex items-center gap-1.5 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1.5 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[var(--gg-lime-ink)] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60"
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
