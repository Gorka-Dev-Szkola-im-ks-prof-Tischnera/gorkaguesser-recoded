'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Screen } from '@/components/redesign/Screen'
import type { GameSettings } from '@/lib/gameSettings'
import { SoloEnd } from './end/SoloEnd'
import { forgetGame, savedGame } from './savedGame'
import { FailedStart } from './screen/FailedStart'
import { GameStart } from './screen/GameStart'
import { RoundScreen } from './screen/RoundScreen'
import { gameOfEntry } from './screen/useLeaving'
import { readySettings, savedSettings } from './settings/soloSettings'
import { SoloSettingsSheet } from './settings/SoloSettingsSheet'
import { useGameStore, type GameSnapshot } from './useGameStore'

const HOME = '/home'
const idOf = (sessionId: number | null) => `solo-${sessionId}`

/**
 * /game: a signed-in player's solo game. It starts by itself with what was picked after GRAJ or is remembered, and asks when there is
 * neither (a link straight to the game). The game lives in useGameStore.ts; this picks the screen for its phase. The same game without an account is GuestGame.tsx.
 */
export function SoloGame({ setup }: { /** the settings come first */ setup: boolean }) {
  const router = useRouter()
  const store = useGameStore()
  const { phase, currentPanorama: photo, settings, loadError } = store
  /** Before there is a game. In the middle of one the sheet lies over it (RoundScreen, EndScreen). */
  const [choosing, setChoosing] = useState(setup)
  const left = useRef(false)

  /** False when there is nothing to start with yet: the player has not been asked. */
  async function begin(again = false): Promise<boolean> {
    const game = useGameStore.getState()
    if (choosing || game.phase === 'loading') return true
    const kept = savedGame<GameSnapshot>('solo')
    // A finished game comes back only where it was left: a reload of its end, or Back from the ranking. Anywhere else it is a new game.
    if (kept && (kept.phase !== 'finished' || gameOfEntry() === idOf(kept.sessionId)) && (await game.resumeGame(kept))) {
      const now = useGameStore.getState()
      if (now.phase === 'playing' || now.phase === 'round-result') say(`Wracasz do rundy ${now.currentRound}.`, { sound: null, id: 'back' })
      return true
    }
    const next = again ? savedSettings() : readySettings()
    if (next) await game.startGame(next)
    return !!next
  }
  const arrive = useEffectEvent(begin)
  useEffect(() => {
    void arrive().then((started) => { if (!started) setChoosing(true) })
    return () => {
      const game = useGameStore.getState()
      if (left.current) game.reset()
      else game.park()
    }
  }, [])

  function play(next: GameSettings) {
    // A reload in the middle of the game comes back to the game, not to the settings.
    if (window.location.search) window.history.replaceState(null, '', '/game')
    setChoosing(false)
    void store.startGame(next)
  }

  /** The game stays on the screen until the next page is there, so nothing flashes in between. */
  function leave(go: (href: string) => void) {
    left.current = true
    forgetGame('solo')
    go(HOME)
  }

  if (choosing) {
    return (
      <Screen tint="solo" overlay={<SoloSettingsSheet open onClose={() => router.replace(HOME)} onPlay={play} />}>
        <main id="tresc" tabIndex={-1}><h1 className="sr-only">Gra solo: ustawienia</h1></main>
      </Screen>
    )
  }
  if (loadError) return <FailedStart error={loadError} onAgain={() => void begin(true)} onSettings={() => setChoosing(true)} home={HOME} homeText="Wróć do menu" />
  if (phase === 'finished') return <SoloEnd key={store.sessionId} onPlay={play} home={HOME} />
  if ((phase !== 'playing' && phase !== 'round-result') || !photo) return <GameStart round={store.currentRound} back={store.resumed} />

  return (
    <RoundScreen
      game={{
        id: idOf(store.sessionId),
        round: store.currentRound,
        total: store.totalRounds,
        score: store.totalScore,
        rounds: store.rounds,
        photo,
        answered: phase === 'round-result',
        busy: store.submitting || store.advancing,
      }}
      rules={settings}
      endsAt={store.endsAt}
      onSeen={store.startClock}
      onGuess={(pin) => (pin ? store.submitGuess(pin.x, pin.y, pin.floor, pin.building) : store.submitGuess(0, 0, 1, 'WF-1', true))}
      onNext={() => (store.currentRound >= store.totalRounds ? store.finishGame() : store.advanceRound())}
      onLeave={leave}
      onPlay={play}
      home={HOME}
    />
  )
}
