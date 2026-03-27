'use client'

import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useSession } from 'next-auth/react'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import type { Floor } from '@/lib/constants'
import { Swords, Users, Loader2, Check, X, Send, Map } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'

interface Player { socketId: string; username: string; ready: boolean; score: number }
interface RoomState { code: string; players: Player[]; status: 'lobby' | 'playing' | 'results'; currentRound: number; totalRounds: number }
interface RoundResult { username: string; score: number; distance: number | null; wrongFloor: boolean; totalScore: number }
interface ChatMsg { username: string; text: string; timestamp: number }

type Phase = 'connect' | 'lobby' | 'playing' | 'round-results' | 'finished'

export default function VersusPage() {
  const { data: session } = useSession()
  const socketRef = useRef<Socket | null>(null)
  const [phase, setPhase] = useState<Phase>('connect')
  const [room, setRoom] = useState<RoomState | null>(null)
  const [roomCode, setRoomCode] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')
  const [currentPanorama, setCurrentPanorama] = useState<{ id: number; panoramaPath: string } | null>(null)
  const [roundNumber, setRoundNumber] = useState(1)
  const [totalRounds, setTotalRounds] = useState(5)
  const [roundResults, setRoundResults] = useState<RoundResult[]>([])
  const [finalResults, setFinalResults] = useState<RoundResult[]>([])
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [chatInput, setChatInput] = useState('')
  const [showMap, setShowMap] = useState(false)
  const [hasGuessed, setHasGuessed] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const username = session?.user?.name ?? 'Gracz'

  useEffect(() => {
    const socket = io({ path: '/api/socket' })
    socketRef.current = socket

    socket.on('room_updated', (r) => setRoom(r))
    socket.on('game_started', ({ panorama, roundNumber: rn, totalRounds: tr }) => {
      setCurrentPanorama(panorama); setRoundNumber(rn); setTotalRounds(tr)
      setPhase('playing'); setHasGuessed(false); setShowMap(false)
    })
    socket.on('round_results', (results) => { setRoundResults(results); setPhase('round-results') })
    socket.on('game_finished', (results) => { setFinalResults(results); setPhase('finished') })
    socket.on('chat_message', (msg) => setChat((c) => [...c.slice(-99), msg]))
    socket.on('error', (msg) => setError(msg))

    return () => { socket.disconnect() }
  }, [])

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [chat])

  function handleCreate() {
    socketRef.current?.emit('create_room', { username }, (code: string) => {
      setRoomCode(code); setPhase('lobby')
    })
  }

  function handleJoin() {
    socketRef.current?.emit('join_room', { roomCode: joinCode.toUpperCase(), username }, (ok: boolean, err?: string) => {
      if (ok) { setRoomCode(joinCode.toUpperCase()); setPhase('lobby') }
      else setError(err ?? 'Błąd')
    })
  }

  function handleReady(ready: boolean) {
    socketRef.current?.emit('set_ready', ready)
  }

  function handleGuess(x: number, y: number, floor: Floor) {
    socketRef.current?.emit('submit_guess', { guessedX: x, guessedY: y, guessedFloor: floor })
    setHasGuessed(true)
  }

  function sendChat() {
    if (!chatInput.trim()) return
    socketRef.current?.emit('send_chat', chatInput)
    setChatInput('')
  }

  const myEntry = room?.players.find((p) => p.username === username)

  if (phase === 'connect') return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-6">
      <div className="flex items-center gap-3"><Swords className="h-6 w-6 text-violet-400" /><h1 className="text-2xl font-bold">Versus</h1></div>
      {error && <p className="text-rose-400 text-sm">{error}</p>}
      <Card className="border-slate-800 bg-slate-900">
        <CardContent className="p-6 space-y-4">
          <Button onClick={handleCreate} className="w-full bg-violet-600 hover:bg-violet-500 gap-2">
            <Users className="h-4 w-4" /> Stwórz pokój
          </Button>
          <div className="relative"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-700" /></div><div className="relative flex justify-center"><span className="bg-slate-900 px-2 text-slate-400 text-sm">lub</span></div></div>
          <div className="flex gap-2">
            <Input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="KOD POKOJU" maxLength={6} className="bg-slate-800 border-slate-700 uppercase font-mono" />
            <Button onClick={handleJoin} disabled={joinCode.length < 4} className="bg-violet-600 hover:bg-violet-500">Dołącz</Button>
          </div>
        </CardContent>
      </Card>
      <Link href="/home"><Button variant="ghost" className="w-full text-slate-400">← Powrót</Button></Link>
    </div>
  )

  if (phase === 'lobby') return (
    <div className="mx-auto max-w-lg px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Poczekalnia</h2>
        <Badge variant="secondary" className="font-mono text-lg px-3 py-1">{roomCode}</Badge>
      </div>
      <p className="text-slate-400 text-sm">Podaj kod znajomym by dołączyli do pokoju</p>
      <Card className="border-slate-800 bg-slate-900">
        <CardContent className="p-4 space-y-2">
          {room?.players.map((p) => (
            <div key={p.socketId} className="flex items-center justify-between">
              <span className={`font-medium ${p.username === username ? 'text-indigo-400' : ''}`}>{p.username}</span>
              <Badge variant={p.ready ? 'default' : 'secondary'} className={p.ready ? 'bg-emerald-600' : ''}>{p.ready ? '✓ Gotowy' : 'Czeka...'}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
      {!myEntry?.ready
        ? <Button onClick={() => handleReady(true)} className="w-full bg-emerald-600 hover:bg-emerald-500 gap-2"><Check className="h-4 w-4" />Jestem gotowy</Button>
        : <Button onClick={() => handleReady(false)} variant="outline" className="w-full border-slate-700 gap-2"><X className="h-4 w-4" />Anuluj gotowość</Button>}
      {room && room.players.length < 2 && <p className="text-slate-400 text-sm text-center">Potrzeba min. 2 graczy</p>}
    </div>
  )

  if (phase === 'finished') return (
    <div className="mx-auto max-w-lg px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-center">Koniec gry!</h1>
      <Card className="border-slate-800 bg-slate-900">
        <CardContent className="p-4 space-y-2">
          {finalResults.sort((a, b) => b.totalScore - a.totalScore).map((r, i) => (
            <div key={r.username} className="flex items-center gap-3">
              <span className="text-slate-400 w-6 text-center">{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</span>
              <span className={`flex-1 font-medium ${r.username === username ? 'text-indigo-400' : ''}`}>{r.username}</span>
              <span className="font-bold">{r.totalScore} pkt</span>
            </div>
          ))}
        </CardContent>
      </Card>
      <Link href="/home"><Button className="w-full">Strona główna</Button></Link>
    </div>
  )

  if (phase === 'round-results') return (
    <div className="mx-auto max-w-lg px-4 py-8 space-y-4">
      <h2 className="text-xl font-bold text-center">Wyniki rundy {roundNumber}</h2>
      <Card className="border-slate-800 bg-slate-900">
        <CardContent className="p-4 space-y-2">
          {roundResults.sort((a, b) => b.score - a.score).map((r) => (
            <div key={r.username} className="flex items-center gap-3 text-sm">
              <span className={`flex-1 font-medium ${r.username === username ? 'text-indigo-400' : ''}`}>{r.username}</span>
              {r.wrongFloor ? <span className="text-rose-400">Złe piętro</span> : <span className="text-slate-400">{r.distance !== null ? `${r.distance}px` : '-'}</span>}
              <span className="font-bold w-12 text-right">{r.score}</span>
              <span className="text-slate-500 w-16 text-right">{r.totalScore} łącznie</span>
            </div>
          ))}
        </CardContent>
      </Card>
      <p className="text-slate-400 text-sm text-center">Następna runda zaraz...</p>
    </div>
  )

  // Playing phase
  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <div className="absolute inset-0">{currentPanorama && <PanoramaViewer panoramaPath={currentPanorama.panoramaPath} className="h-full w-full" />}</div>
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/70 to-transparent text-white text-sm">
        <span>Versus · Runda {roundNumber}/{totalRounds}</span>
        {hasGuessed && <span className="text-emerald-400">Zgadnięto! Czekanie na innych...</span>}
        <Button variant="ghost" size="sm" onClick={() => setShowMap(!showMap)} className="text-white hover:bg-white/20 gap-1"><Map className="h-4 w-4" />Mapa</Button>
      </div>

      {showMap && (
        <div className="absolute bottom-0 right-0 z-20 sm:bottom-4 sm:right-4 sm:w-80 sm:h-80 sm:rounded-lg w-full h-2/3 border border-slate-700">
          <FloorPlanMap onGuess={handleGuess} hasGuessed={hasGuessed} className="h-full" />
        </div>
      )}

      {/* Chat */}
      <div className="absolute bottom-4 left-4 z-20 w-64 space-y-1">
        <div className="bg-black/60 rounded p-2 h-28 overflow-y-auto text-xs space-y-1">
          {chat.map((m, i) => (
            <p key={i}><span className="text-indigo-300 font-medium">{m.username}:</span> <span className="text-slate-200">{m.text}</span></p>
          ))}
          <div ref={chatEndRef} />
        </div>
        <div className="flex gap-1">
          <Input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendChat()} placeholder="Napisz..." className="h-7 text-xs bg-black/60 border-slate-700" />
          <Button size="sm" variant="ghost" onClick={sendChat} className="h-7 w-7 p-0 text-white"><Send className="h-3 w-3" /></Button>
        </div>
      </div>
    </div>
  )
}
