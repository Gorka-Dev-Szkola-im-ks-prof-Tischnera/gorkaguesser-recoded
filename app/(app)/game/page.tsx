'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useGameStore } from '@/features/game/useGameStore'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import RoundResult from '@/features/game/RoundResult'
import GameSummary from '@/features/game/GameSummary'
import SoloSettingsModal from '@/components/SoloSettingsModal'
import { LeaveWarningModal, useLeaveWarning } from '@/features/game/LeaveWarningModal'
import type { Floor, Building } from '@/lib/constants'
import type { GameSettings } from '@/lib/gameSettings'
import { Map, Loader2, X, Timer, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRouter } from 'next/navigation'

export default function GamePage() {
  const store = useGameStore()
  const { data: session } = useSession()
  const [showMap, setShowMap] = useState(false)
  const [showSettings, setShowSettings] = useState(true)
  const [userCoins, setUserCoins] = useState(0)
  const [activeSettings, setActiveSettings] = useState<GameSettings | null>(null)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [showOriginal, setShowOriginal] = useState(false)
  const router = useRouter()

  const isPlaying = store.phase === 'playing' || store.phase === 'round-result'
  const { showModal: showLeaveModal, requestLeave, handleCancel: handleLeaveCancel, handleConfirm: handleLeaveConfirm } = useLeaveWarning(
    isPlaying,
    () => { store.reset(); router.push('/home') }
  )

  // If we land on the game page after a finished game, reset so the settings modal shows
  useEffect(() => {
    if (store.phase === 'finished') store.reset()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Fetch user coin balance for settings modal
  useEffect(() => {
    if (!session) return
    fetch('/api/profile').then((r) => r.json()).then((d) => setUserCoins(d.coins ?? 0))
  }, [session])

  // Round countdown timer
  useEffect(() => {
    if (!activeSettings || activeSettings.timePerRound === 0 || store.phase !== 'playing') {
      setTimeLeft(null)
      return
    }
    setTimeLeft(activeSettings.timePerRound)
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t === null || t <= 1) {
          clearInterval(interval)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [store.phase, store.currentRound, activeSettings])

  // Auto-submit with 0 score when timer expires
  useEffect(() => {
    if (timeLeft === 0 && store.phase === 'playing') {
      store.submitGuess(0, 0, 1, 'WF-1', true)
      setShowMap(true)
    }
  }, [timeLeft])

  // M key toggles map
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setShowMap((s) => !s)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  function handleStart(settings: GameSettings) {
    setActiveSettings(settings)
    setShowSettings(false)
    store.startGame(settings)
  }

  if (store.phase === 'finished') {
    return (
      <GameSummary
        totalScore={store.totalScore}
        totalRounds={store.totalRounds}
        coinsEarned={store.coinsEarned}
        gemsEarned={store.gemsEarned}
        xpEarned={store.xpEarned}
        levelsGained={store.levelsGained}
        rounds={store.rounds}
        onPlayAgain={() => { store.reset(); setShowSettings(true) }}
      />
    )
  }

  // Settings modal (before game starts)
  if (showSettings) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <SoloSettingsModal
          userCoins={userCoins}
          onStart={handleStart}
          onClose={() => router.push('/home')}
        />
      </div>
    )
  }

  if (store.phase === 'loading' || store.phase === 'idle' || !store.currentPanorama) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p>Ładowanie gry...</p>
        </div>
      </div>
    )
  }

  const currentResult = store.rounds.find((r) => r.roundNumber === store.currentRound) ?? null
  const hasGuessed = store.phase === 'round-result'

  function handleGuess(x: number, y: number, floor: Floor, building: Building) {
    store.submitGuess(x, y, floor, building)
    setShowMap(true)
  }

  function handleNext() {
    if (store.phase !== 'round-result') return
    setShowOriginal(false)
    if (store.currentRound >= store.totalRounds) {
      store.finishGame()
    } else {
      store.advanceRound()
      setShowMap(false)
    }
  }

  const mods = activeSettings?.modifiers ?? []

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950 z-[100]">
      <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />

      {/* Panorama — full screen */}
      <div className="absolute inset-0">
        <PanoramaViewer
          panoramaPath={store.currentPanorama.panoramaPath}
          className="h-full w-full"
          modifiers={hasGuessed && showOriginal ? [] : mods}
          gamemode={activeSettings?.gamemode ?? 'standard'}
        />
      </div>

      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/70 to-transparent">
        <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={requestLeave}>
          <X className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-4 text-white text-sm font-medium">
          <span>Runda {store.currentRound}/{store.totalRounds}</span>
          <span className="text-indigo-300 font-bold">{store.totalScore} pkt</span>
          {timeLeft !== null && (
            <div className={`flex items-center gap-1 font-mono font-bold tabular-nums ${timeLeft <= 10 ? 'text-rose-400' : 'text-slate-300'}`}>
              <Timer className="h-3.5 w-3.5" />
              {timeLeft}s
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          {hasGuessed && mods.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowOriginal((v) => !v)}
              className="text-white hover:bg-white/20"
              title={showOriginal ? 'Pokaż z modyfikatorami' : 'Pokaż oryginał'}
            >
              {showOriginal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowMap(!showMap)}
            className="text-white hover:bg-white/20 gap-1.5"
          >
            <Map className="h-4 w-4" />
            <span className="hidden sm:inline">Mapa</span>
          </Button>
        </div>
      </div>

      {/* Map panel — desktop: bottom-right overlay; mobile: full overlay */}
      {showMap && (
        <div className="absolute bottom-0 right-0 z-20
          sm:bottom-4 sm:right-4 sm:w-[340px] sm:rounded-xl
          w-full h-full sm:h-auto sm:border sm:border-slate-700">
          <FloorPlanMap
            onGuess={handleGuess}
            hasGuessed={hasGuessed}
            result={currentResult}
            className="h-full"
          />
          <button
            className="absolute top-2 right-2 sm:hidden z-30 rounded-full bg-slate-800 p-1.5 text-slate-300"
            onClick={() => setShowMap(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Map toggle FAB — bottom-right corner, all screen sizes (M key also works) */}
      {!showMap && !hasGuessed && (
        <button
          onClick={() => setShowMap(true)}
          title="Otwórz mapę (M)"
          className="absolute bottom-6 right-6 z-20 rounded-full bg-indigo-600 p-4 shadow-xl text-white hover:bg-indigo-500 transition-colors"
        >
          <Map className="h-5 w-5" />
        </button>
      )}

      {/* Round result */}
      {hasGuessed && currentResult && (
        <RoundResult
          result={currentResult}
          currentRound={store.currentRound}
          totalRounds={store.totalRounds}
          onNext={handleNext}
        />
      )}
    </div>
  )
}
