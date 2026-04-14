'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Gamepad2, ArrowRight, LogIn, Loader2 } from 'lucide-react'
import QuickPlayLoader from '@/components/QuickPlayLoader'

interface Props {
  username: string
  rank: number
}

export default function HomeHero({ username, rank }: Props) {
  const [showLoader, setShowLoader] = useState(false)
  const [roomCode, setRoomCode] = useState('')
  const [roomError, setRoomError] = useState('')
  const [joiningRoom, setJoiningRoom] = useState(false)
  const router = useRouter()

  function handleQuickPlay() {
    setShowLoader(true)
  }

  function handleLoaderCancel() {
    setShowLoader(false)
  }

  function handleLoaderReady(code: string | null) {
    setShowLoader(false)
    if (code) {
      router.push(`/versus?join=${code}`)
    } else {
      router.push('/game')
    }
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
    <>
      {showLoader && (
        <QuickPlayLoader onCancel={handleLoaderCancel} onReady={handleLoaderReady} />
      )}

      <div className="flex flex-wrap gap-3 pt-1 items-center">
        {/* Quick Play CTA */}
        <button
          onClick={handleQuickPlay}
          className="group relative inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-6 py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5"
        >
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow shadow-emerald-400/50" style={{ animation: 'pulse 2s ease-in-out infinite' }} />
          <Gamepad2 className="h-4 w-4" />
          Szybka gra
          <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* Room code entry */}
        <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={roomCode}
              onChange={(e) => { setRoomCode(e.target.value.toUpperCase()); setRoomError('') }}
              maxLength={8}
              placeholder="KOD POKOJU"
              className={`w-32 bg-slate-800/80 border ${roomError ? 'border-rose-500/60' : 'border-slate-700'} rounded-xl px-3 py-2 text-sm font-mono font-bold tracking-widest text-slate-200 placeholder:text-slate-600 placeholder:font-normal placeholder:tracking-wide focus:outline-none focus:border-indigo-500/60 transition-colors uppercase`}
            />
            {roomError && (
              <p className="absolute top-full left-0 mt-1 text-xs text-rose-400 whitespace-nowrap">{roomError}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={joiningRoom}
            className="flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-2 rounded-xl border border-slate-700 hover:border-slate-600 text-sm transition-all disabled:opacity-60"
          >
            {joiningRoom ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5 text-violet-400" />}
            Dołącz
          </button>
        </form>
      </div>
    </>
  )
}
