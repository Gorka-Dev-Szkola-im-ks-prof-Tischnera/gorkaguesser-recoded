'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Gamepad2, ArrowRight, LogIn, Loader2, Hash } from 'lucide-react'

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
    <div className="flex flex-wrap gap-3 pt-1 items-center">
      {/* Quick Play CTA */}
      <button
        onClick={() => router.push('/queue')}
        className="group relative inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-6 py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5"
      >
        {activeRooms > 0 && (
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow shadow-emerald-400/50" style={{ animation: 'pulse 2s ease-in-out infinite' }} />
        )}
        <Gamepad2 className="h-4 w-4" />
        Szybka gra
        <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
      </button>

      {/* Room code — collapsed by default, expands on icon click */}
      <div ref={containerRef} className="relative flex items-center">
        <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleCode}
            title="Dołącz przez kod pokoju"
            className={`flex items-center justify-center w-9 h-9 rounded-xl border transition-all duration-200 ${codeExpanded ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-400' : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200'}`}
          >
            <Hash className="h-4 w-4" />
          </button>

          <div
            className="overflow-hidden transition-all duration-300"
            style={{ maxWidth: codeExpanded ? '220px' : '0px', opacity: codeExpanded ? 1 : 0 }}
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
                className="w-28 bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono font-bold tracking-widest text-slate-200 placeholder:text-slate-600 placeholder:font-normal placeholder:tracking-wide focus:outline-none focus:border-indigo-500/60 transition-colors uppercase"
              />
              <button
                type="submit"
                disabled={joiningRoom}
                className="flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-2 rounded-xl border border-slate-700 hover:border-slate-600 text-sm transition-all disabled:opacity-60 whitespace-nowrap"
              >
                {joiningRoom ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5 text-violet-400" />}
                Dołącz
              </button>
            </div>
          </div>
        </form>
        {roomError && codeExpanded && (
          <p className="absolute top-full left-0 mt-1 text-xs text-rose-400 whitespace-nowrap">{roomError}</p>
        )}
      </div>
    </div>
  )
}
