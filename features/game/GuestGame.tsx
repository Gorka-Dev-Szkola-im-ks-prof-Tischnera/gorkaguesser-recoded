'use client'

import { useEffect, useEffectEvent, useRef } from 'react'
import { say } from '@/components/redesign/app/say'
import { GuestEnd } from './end/GuestEnd'
import { forgetGame, savedGame } from './savedGame'
import { FailedStart } from './screen/FailedStart'
import { GameStart } from './screen/GameStart'
import { RoundScreen } from './screen/RoundScreen'
import { gameOfEntry } from './screen/useLeaving'
import { useGuestGameStore, type GuestSnapshot } from './useGuestGameStore'

const HOME = '/home'
const idOf = (sessionId: number | null) => `guest-${sessionId}`

/** /guest-game: the whole game without an account. The same screens as SoloGame.tsx, without settings and without a clock. */
export function GuestGame() {
  const store = useGuestGameStore()
  const { phase, currentPanorama: photo, loadError } = store
  const left = useRef(false)

  async function begin() {
    const game = useGuestGameStore.getState()
    if (game.phase === 'loading') return
    const kept = savedGame<GuestSnapshot>('guest')
    // A finished game comes back only where it was left: a reload of its end, or Back from the ranking.
    if (kept && (kept.phase !== 'finished' || gameOfEntry() === idOf(kept.sessionId))) {
      game.resumeGame(kept)
      if (kept.phase !== 'finished') say(`Wracasz do rundy ${kept.currentRound}.`, { sound: null, id: 'back' })
      return
    }
    await game.startGame()
  }
  const arrive = useEffectEvent(begin)
  useEffect(() => {
    void arrive()
    return () => {
      const game = useGuestGameStore.getState()
      if (left.current) game.reset()
      else game.park()
    }
  }, [])

  const again = () => void store.startGame()

  if (loadError) return <FailedStart error={loadError} onAgain={again} home={HOME} homeText="Wróć do menu" />
  if (phase === 'finished') return <GuestEnd key={store.sessionId} onAgain={again} home={HOME} />
  if ((phase !== 'playing' && phase !== 'round-result') || !photo) return <GameStart />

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
        busy: store.submitting,
      }}
      onGuess={(pin) => (pin ? store.submitGuess(pin.x, pin.y, pin.floor, pin.building) : Promise.resolve(true))}
      onNext={() => {
        if (store.currentRound >= store.totalRounds) store.finishGame()
        else store.advanceRound()
        return Promise.resolve(true)
      }}
      onLeave={(go) => {
        left.current = true
        forgetGame('guest')
        go(HOME)
      }}
      home={HOME}
    />
  )
}
