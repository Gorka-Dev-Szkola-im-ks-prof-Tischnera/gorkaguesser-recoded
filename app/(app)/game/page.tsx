'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useGameStore } from '@/features/game/useGameStore'
import PanoramaViewer, { type PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import GameSummary from '@/features/game/GameSummary'
import SoloSettingsModal, { MODIFIER_ART } from '@/components/SoloSettingsModal'
import { LeaveWarningModal, useLeaveWarning } from '@/features/game/LeaveWarningModal'
import TipRotator from '@/features/tips/TipRotator'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import type { Floor, Building } from '@/lib/constants'
import type { GameSettings } from '@/lib/gameSettings'
import { MODIFIERS, soloRoundDeadlineMs, type ModifierKey } from '@/lib/gameSettings'
import { formatDistance } from '@/lib/scoreUtils'
import { GGMatchIntro } from '@/components/gg'
import GGCountdown from '@/components/gg/GGCountdown'
import GGLowTimeFx, { lowTimeStageProps, lowTimeThreshold, useLowTime } from '@/components/gg/GGLowTimeFx'
import HideShellChrome from '@/components/shell/HideShellChrome'
import { useGameHotkeys } from '@/features/game/useGameHotkeys'
import { roundHotkeys, useRoundMap } from '@/features/game/screen/useRoundMap'
import {
  HudButton,
  KeyHint,
  MapKeysChip,
  MapLauncher,
  MapNudge,
  RoundBottomLeft,
  RoundPlate,
  RoundTimer,
  RoundTopBar,
  ScorePlate,
} from '@/features/game/screen/RoundHud'
import HotkeyHelp from '@/features/game/screen/HotkeyHelp'
import GameLoadError from '@/features/game/screen/GameLoadError'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

/*
 * /game: the logged-in solo game. The logged-out version is
 * app/(public)/guest-game with useGuestGameStore; the two are kept apart
 * because only this one has settings, timers, modifiers and rewards. They
 * share the round screen's pieces (features/game/screen/), the key layer
 * (features/game/useGameHotkeys.ts) and the low-time effect.
 *
 * All game state lives in features/game/useGameStore.ts, which talks to
 * /api/game/start, /guess, /round and /finish (the flow is described at the
 * top of app/api/game/start/route.ts). This page only renders the store's
 * `phase`:
 *   idle / loading   SoloSettingsModal (rounds, timer, modifiers), then load;
 *                    a start that fails shows why, with a way back
 *   playing          PanoramaViewer + the map sheet. The curtain lifts once
 *                    the panorama is on screen, then 3-2-1-START (timed
 *                    rounds) or a START flash (untimed), and only then does
 *                    the clock run. It auto-submits at zero.
 *   round-result     the answer pin and this round's score; the next
 *                    round's sphere downloads sealed meanwhile
 *   finished         GameSummary with coins, XP and level-ups from /finish
 * Restrictions such as no-move / no-zoom and visual modifiers are applied in
 * the viewer; the bonuses for them are paid from what /start stored in the
 * GameSession row, not from anything the client sends at the end.
 */

function scoreColor(score: number) {
  if (score >= 400) return 'var(--gg-lime)'
  if (score >= 200) return 'var(--gg-yellow)'
  return 'var(--gg-pink)'
}

/** Which blob reacts to the round the player just played. */
function scoreBlob(score: number, wrongFloor: boolean) {
  if (wrongFloor) return ggArt('blobShocked')
  if (score >= 400) return ggArt('blobCelebrate')
  if (score >= 200) return ggArt('blobThinking')
  return ggArt('blobSad')
}

/** Full-bleed dark wall with the halftone dot grid, behind every non-round state. */
function GameWall({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1B1524] px-4 py-8">
      <span aria-hidden className="gg-dots pointer-events-none fixed inset-0" />
      <div className="relative flex w-full justify-center">{children}</div>
    </div>
  )
}

export default function GamePage() {
  const store = useGameStore()
  const { data: session, status } = useSession()
  const [showMap, setShowMap] = useState(false)
  const [showSettings, setShowSettings] = useState(true)
  const [showOriginal, setShowOriginal] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [userCoins, setUserCoins] = useState(0)
  const [activeSettings, setActiveSettings] = useState<GameSettings | null>(null)
  // Seconds left on the round clock, or null until the clock has ticked once
  // this round. Written only from the interval callback below.
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  // Round start: `panoReady` is fed by PanoramaViewer's `onReady`,
  // `introDone` unmounts the curtain, `countdownDone` ends 3-2-1-START.
  const [panoReady, setPanoReady] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const [countdownDone, setCountdownDone] = useState(false)
  const [introRound, setIntroRound] = useState(store.currentRound)
  // A new round means a new panorama and a new viewer, so the curtain comes
  // back down. This is React's documented "adjust state when a prop changes"
  // pattern rather than an effect: resetting in an effect renders the stale
  // state once first, and the repo's lint rule rejects it for that reason.
  if (introRound !== store.currentRound) {
    setIntroRound(store.currentRound)
    setPanoReady(false)
    setIntroDone(false)
    setCountdownDone(false)
    setTimeLeft(null)
    setShowMap(false)
  }
  const panoRef = useRef<PanoramaViewerHandle>(null)
  const resultPanoRef = useRef<PanoramaViewerHandle>(null)
  const router = useRouter()

  const roundKey = `solo-${store.sessionId}-${store.currentRound}`
  const map = useRoundMap(roundKey)

  const isPlaying = store.phase === 'playing' || store.phase === 'round-result'
  const { showModal: showLeaveModal, requestLeave, handleCancel: handleLeaveCancel, handleConfirm: handleLeaveConfirm } = useLeaveWarning(
    isPlaying,
    () => { store.reset(); router.push('/home') }
  )

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/guest-game')
  }, [status, router])

  useEffect(() => {
    if (store.phase === 'finished') store.reset()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!session) return
    fetch('/api/profile').then((r) => r.json()).then((d) => setUserCoins(d.coins ?? 0))
  }, [session])

  // Round countdown. It only runs once the panorama is actually on screen,
  // the curtain has lifted and 3-2-1 has played: on a slow phone the
  // 11904x5952 sphere can take seconds to arrive, and those seconds used to
  // come off a 15 s round.
  const timePerRound = activeSettings?.timePerRound ?? 0
  const timerOn = timePerRound > 0 && store.phase === 'playing'
  const clockRunning = timerOn && panoReady && introDone && countdownDone
  const roundStartTime = store.roundStartTime
  useEffect(() => {
    if (!clockRunning) return
    // The server scores a guess as zero once the limit plus its grace has
    // passed since it handed the round out (app/api/game/guess). If the image
    // and the countdown took longer than the grace, start the clock short
    // rather than let the player aim at a deadline the server has already
    // passed. One second of margin covers the guess request itself.
    const now = Date.now()
    const serverDeadline = soloRoundDeadlineMs(timePerRound)
    const serverCap = roundStartTime !== null && serverDeadline !== null
      ? roundStartTime + serverDeadline - 1000
      : Infinity
    const deadline = Math.min(now + timePerRound * 1000, serverCap)
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setTimeLeft(left)
      return left
    }
    const interval = setInterval(() => {
      if (tick() === 0) clearInterval(interval)
    }, 250)
    return () => clearInterval(interval)
  }, [clockRunning, timePerRound, roundStartTime, store.currentRound])

  // What the clock shows: frozen at the full limit until it starts.
  const shownTime = timerOn ? (timeLeft ?? timePerRound) : null
  const lowTime = useLowTime({ timeLeft: shownTime, roundSeconds: timePerRound, running: clockRunning })

  // Auto-submit when timer expires
  useEffect(() => {
    if (timeLeft === 0 && store.phase === 'playing') {
      store.submitGuess(0, 0, 1, 'WF-1', true)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft])

  function handleStart(settings: GameSettings) {
    setActiveSettings(settings)
    setShowSettings(false)
    store.startGame(settings)
  }

  function handleGuess(x: number, y: number, floor: Floor, building: Building) {
    if (store.phase !== 'playing') return
    store.submitGuess(x, y, floor, building)
    setShowMap(false)
  }

  function openMap() {
    setShowMap(true)
    if (!hasOpenedMap) setHasOpenedMap(true)
  }

  function handleNext() {
    if (store.phase !== 'round-result' || store.advancing) return
    if (store.currentRound >= store.totalRounds) {
      setShowOriginal(false)
      store.finishGame()
    } else {
      void store.advanceRound().then((ok) => {
        if (!ok) {
          toast.error('Nie udało się wczytać kolejnej rundy. Spróbuj jeszcze raz.')
          return
        }
        setShowOriginal(false)
        setShowMap(false)
      })
    }
  }

  // ── Keys ────────────────────────────────────────────────────────────────────
  const inRound = store.phase === 'playing' && Boolean(store.currentPanorama)
  const inResult = store.phase === 'round-result'
  const roundLive = inRound && introDone && countdownDone
  useGameHotkeys(
    () => roundHotkeys({
      mapAvailable: inRound,
      mapOpen: inRound && showMap,
      setMapOpen: (open) => (open ? openMap() : setShowMap(false)),
      map,
      canGuess: inRound && !store.submitting,
      onGuess: (pin) => handleGuess(pin.x, pin.y, pin.floor, pin.building),
      pano: () => (inResult ? resultPanoRef.current : panoRef.current),
      helpOpen,
      setHelpOpen,
      onNext: inResult ? handleNext : undefined,
    }),
    // Nothing while the curtain or the countdown is up, and nothing behind
    // the leave confirmation (the hook also stands down for any modal).
    { enabled: (roundLive || inResult) && !showLeaveModal },
  )

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <GameWall>
        <Loader2 className="h-9 w-9 animate-spin text-[var(--gg-pink)]" />
      </GameWall>
    )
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
        sessionId={store.sessionId}
        shareUsername={session?.user?.name ?? null}
        boost={store.boost ?? undefined}
        clan={store.clan}
        onPlayAgain={() => { store.reset(); setShowSettings(true) }}
      />
    )
  }

  if (showSettings) {
    return (
      <div className="min-h-screen bg-[#1B1524]">
        {/* The settings, the round and the result all cover the viewport, so
            the shell's HUD and dock step aside (and leave the tab order). */}
        <HideShellChrome hud dock />
        <SoloSettingsModal userCoins={userCoins} onStart={handleStart} onClose={() => router.push('/home')} />
      </div>
    )
  }

  if (store.phase === 'idle' && store.loadError) {
    const noPanoramas = store.loadError.status === 422
    return (
      <GameWall>
        <HideShellChrome hud dock />
        <GameLoadError
          title={noPanoramas ? 'Brak panoram do gry' : 'Gra nie wystartowała'}
          message={store.loadError.message}
          retryLabel={noPanoramas ? 'Zmień ustawienia' : 'Spróbuj jeszcze raz'}
          onRetry={() => {
            if (noPanoramas || !activeSettings) {
              store.reset()
              setShowSettings(true)
            } else {
              store.startGame(activeSettings)
            }
          }}
          onBack={() => { store.reset(); router.push('/home') }}
        />
      </GameWall>
    )
  }

  if (store.phase === 'loading' || store.phase === 'idle' || !store.currentPanorama) {
    return (
      <GameWall>
        <HideShellChrome hud dock />
        <div className="flex flex-col items-center gap-6">
          <div role="status" className="gg-surface gg-pop-in flex -rotate-1 flex-col items-center gap-3 px-8 py-7">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('blobThinking')}
              alt=""
              aria-hidden
              draggable={false}
              width={72}
              height={72}
              className="w-[72px] select-none object-contain"
              style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.3))' }}
            />
            <Loader2 aria-hidden className="h-6 w-6 animate-spin text-[var(--gg-pink)]" />
            <p className="m-0 font-hand text-[22px] text-[var(--gg-muted)]">Ładowanie gry...</p>
          </div>

          {/* Dead time while the panorama downloads: fill it with something useful. */}
          <TipRotator />
        </div>
      </GameWall>
    )
  }

  const currentResult = store.rounds.find((r) => r.roundNumber === store.currentRound) ?? null
  const hasGuessed = store.phase === 'round-result'
  const mods: ModifierKey[] = activeSettings?.modifiers ?? []
  const viewerUrl = store.currentPanorama.viewerUrl ?? store.currentPanorama.imageUrl

  // ── Round result: panorama fills the screen, paper panel sits at the bottom ──

  if (hasGuessed && currentResult) {
    const isLast = store.currentRound >= store.totalRounds

    return (
      <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#1B1524]">
        <HideShellChrome hud dock />
        <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />
        <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} />

        {/* Panorama: takes every pixel the paper panel below doesn't need */}
        <section aria-label="Panorama rundy" className="relative min-h-[190px] flex-1 overflow-hidden">
          <PanoramaViewer
            ref={resultPanoRef}
            panoramaPath={viewerUrl}
            className="h-full w-full"
            modifiers={showOriginal ? [] : mods}
            gamemode="standard"
            keysEnabled={!helpOpen}
          />

          <div className="gg-round-top pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3">
            <span className="max-w-[60%] truncate border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.65)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[3px] text-white">
              Panorama · {currentResult.correctName}
            </span>

            {/* Reset view: flies the camera back to where the round started */}
            <button
              type="button"
              onClick={() => resultPanoRef.current?.resetView()}
              aria-label="Wróć do pozycji startowej"
              title="Wróć do pozycji startowej [R]"
              className="group pointer-events-auto relative flex h-12 w-12 flex-none gg-press cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-[translate,rotate] duration-150 hover:-translate-y-0.5 hover:-rotate-3"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggIcon('nature', 'compass')}
                alt=""
                aria-hidden
                draggable={false}
                width={30}
                height={30}
                className="w-[30px] select-none object-contain transition-[rotate] duration-300 group-hover:rotate-[-20deg]"
              />
              <KeyHint className="absolute -bottom-2 -right-2 min-w-[18px]">R</KeyHint>
            </button>
          </div>

          {mods.length > 0 && (
            <div
              role="group"
              aria-label="Podgląd panoramy"
              className="absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]"
            >
              <button
                type="button"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal(true)}
                className={`min-h-11 cursor-pointer px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors ${
                  showOriginal ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-muted)] hover:text-[var(--gg-yellow)]'
                }`}
              >
                Oryginał
              </button>
              <button
                type="button"
                aria-pressed={!showOriginal}
                onClick={() => setShowOriginal(false)}
                className={`min-h-11 cursor-pointer border-l-[3px] border-[var(--gg-edge)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors ${
                  !showOriginal ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-muted)] hover:text-[var(--gg-yellow)]'
                }`}
              >
                Zmodyfikowana
              </button>
            </div>
          )}
        </section>

        {/* Paper panel: content-sized, pinned to the bottom edge */}
        <div
          className="relative max-h-[62dvh] shrink-0 overflow-y-auto border-t-4 border-[var(--gg-edge)] bg-[var(--gg-paper)]"
          style={{ boxShadow: '0 -8px 0 rgb(0 0 0 / 0.3)', animation: 'ggslideup 0.28s ease-out' }}
        >
          <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:gap-6 sm:p-6 md:grid-cols-2 md:items-stretch">

            {/* Answer map */}
            <div className="h-[254px] -rotate-[0.5deg] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)] sm:h-[272px] md:h-auto md:min-h-[264px]">
              <FloorPlanMap onGuess={() => {}} hasGuessed result={currentResult} className="h-full" hotkeys={false} />
            </div>

            {/* Score card */}
            <div className="relative overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-5 shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] rotate-[0.5deg]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggArt('splotchMagenta')}
                alt=""
                aria-hidden
                draggable={false}
                className="pointer-events-none absolute -right-[16%] -top-[14%] w-[70%] select-none opacity-70"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={scoreBlob(currentResult.score, currentResult.wrongFloor)}
                alt=""
                aria-hidden
                draggable={false}
                className="pointer-events-none absolute bottom-3 right-3 w-[76px] select-none sm:w-[92px]"
                style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.35))' }}
              />

              <span
                className={`relative inline-block -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)] ${
                  currentResult.wrongFloor || currentResult.timedOut || currentResult.skipped ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-lime)] text-[#141118]'
                }`}
              >
                {currentResult.timedOut || currentResult.skipped ? 'Za późno!' : currentResult.wrongFloor ? 'Złe piętro!' : 'Runda zaliczona'}
              </span>

              <div className="relative mt-3.5 flex items-baseline gap-2.5">
                <span
                  className="font-num text-[54px] leading-none tabular-nums sm:text-[60px]"
                  style={{ color: scoreColor(currentResult.score), textShadow: '3px 3px 0 var(--gg-purple)' }}
                >
                  {currentResult.score}
                </span>
                <span className="font-hand text-[24px] text-[var(--gg-pink)]">pkt!</span>
              </div>

              <p className="relative mt-1.5 mb-0 font-mono text-[12px] text-[var(--gg-muted)]">
                {currentResult.timedOut || currentResult.skipped
                  ? 'czas minął, runda bez punktów'
                  : currentResult.wrongFloor
                    ? 'pinezka na złym piętrze, runda bez punktów'
                    : currentResult.distance !== null
                      ? `odległość: ${formatDistance(currentResult.distance)} od celu`
                      : 'odległość: brak pomiaru'}
              </p>
              <p className="relative mt-1 mb-0 flex items-center gap-1.5 font-ui text-[13px] text-[var(--gg-ink)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggIcon('nature', 'map-pin')} alt="" aria-hidden draggable={false} width={14} height={14} className="w-3.5 select-none" />
                <span className="truncate">{currentResult.correctName} · piętro {currentResult.correctFloor}</span>
              </p>

              <div
                className="relative my-4 h-[3px]"
                style={{ background: 'repeating-linear-gradient(90deg, var(--gg-sketch) 0 10px, transparent 10px 18px)' }}
              />

              <div className="relative flex flex-wrap gap-2.5">
                <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} width={15} height={15} className="w-[15px] select-none" />
                  {store.totalScore.toLocaleString('pl-PL')} pkt łącznie
                </span>
                <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-[5px] font-mono text-[12px] font-bold text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
                  max {MAX_ROUND_SCORE} / rundę
                </span>
              </div>

              <div className="relative mt-5">
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={store.advancing}
                  aria-busy={store.advancing}
                  aria-keyshortcuts="N"
                  className="gg-press inline-flex min-h-11 cursor-pointer items-center gap-2.5 disabled:cursor-wait disabled:opacity-70 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[16px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-[translate,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[0_0_0_2px_var(--gg-halo),6px_7px_0_var(--gg-edge)] active:translate-x-0.5 active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--gg-halo),1px_1px_0_var(--gg-edge)]"
                  style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
                >
                  {isLast ? 'Pokaż wyniki →' : store.advancing ? 'Ładowanie...' : 'Następna runda →'}
                  <KeyHint>N</KeyHint>
                </button>
                <p className="mb-0 mt-3.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
                  Runda {store.currentRound}/{store.totalRounds}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Playing ───────────────────────────────────────────────────────────────────

  // The pink clock is information, not an effect, so it shows whatever the
  // "Efekt kończącego się czasu" switch says; the switch gates the vignette,
  // the shake and the heartbeat.
  const lowClock = shownTime !== null && shownTime <= lowTimeThreshold(timePerRound)

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-[#1B1524]">
      <HideShellChrome hud dock />

      {/* The stage: panorama, vignette and HUD. It is what shakes in the last
          seconds (`translate`, see components/gg/GGLowTimeFx.tsx), so nothing
          `position: fixed` may live inside it: the map sheet, the modals and
          the countdown are its siblings below. */}
      <div className="absolute inset-0" data-gg-stage {...lowTimeStageProps(lowTime)}>
        <div className="gg-round-pano">
          <PanoramaViewer
            ref={panoRef}
            panoramaPath={viewerUrl}
            className="h-full w-full"
            modifiers={mods}
            gamemode={activeSettings?.gamemode ?? 'standard'}
            onReady={() => setPanoReady(true)}
            keysEnabled={roundLive && !showMap && !helpOpen}
          />
        </div>

        <GGLowTimeFx state={lowTime} />

        <RoundTopBar
          mapOpen={showMap}
          left={
            <>
              <RoundPlate round={store.currentRound} total={store.totalRounds} />
              {mods.length > 0 && (
                <div className="flex max-w-full flex-wrap gap-1.5 sm:max-w-[340px] sm:gap-2">
                  {mods.map((m) => (
                    <span
                      key={m}
                      className="inline-flex rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={MODIFIER_ART[m]} alt="" aria-hidden draggable={false} width={14} height={14} className="w-3.5 select-none" />
                      <span className="hidden sm:inline">{MODIFIERS[m]?.label ?? m}</span>
                      <span className="sr-only sm:hidden">{MODIFIERS[m]?.label ?? m}</span>
                    </span>
                  ))}
                </div>
              )}
            </>
          }
          center={
            shownTime !== null && (
              <RoundTimer seconds={shownTime} running={clockRunning} low={lowClock} beat={lowTime.heartbeat} />
            )
          }
          right={
            <>
              <ScorePlate score={store.totalScore} />
              <HudButton label="Klawisze" onClick={() => setHelpOpen(true)} keyHint="?" className="hidden [@media(hover:hover)_and_(pointer:fine)]:flex">
                ?
              </HudButton>
              <HudButton label="Opuść grę" onClick={requestLeave}>
                ×
              </HudButton>
            </>
          }
        />

        {!showMap && <MapLauncher onOpen={openMap} hasPin={Boolean(map.pin)} />}
        {showMap && <MapKeysChip canGuess={Boolean(map.pin)} />}

        {!hasOpenedMap && !showMap && (
          <RoundBottomLeft>
            <MapNudge />
          </RoundBottomLeft>
        )}
      </div>

      {/* Map sheet: full height on a phone, a drawer from `sm`. Keyed by the
          round so the pin and the view start clean. Its own Space key is off:
          the page's key layer submits from anywhere, map open or not. */}
      <FloorPlanMap
        key={roundKey}
        presentation="sheet"
        open={showMap}
        onOpenChange={(open) => (open ? openMap() : setShowMap(false))}
        onGuess={handleGuess}
        hasGuessed={store.submitting}
        persistKey={roundKey}
        floor={map.floor}
        onFloorChange={map.setFloor}
        viewCommand={map.viewCommand}
        onPinChange={map.setPin}
        hotkeys={false}
      />

      {/* The curtain over the panorama while it downloads. Round one gets the
          full beat; later rounds get half of it, or five in a row starts to
          feel like waiting rather than like arriving. */}
      {!introDone && (
        <GGMatchIntro
          title={`Runda ${store.currentRound}`}
          subtitle={`z ${store.totalRounds}`}
          chips={mods.map((m) => MODIFIERS[m].label)}
          ready={panoReady}
          minMs={store.currentRound === 1 ? 900 : 450}
          onDone={() => setIntroDone(true)}
        />
      )}

      {/* Then 3-2-1-START, and the clock starts when it ends. A round with
          no clock only gets the START flash: there is nothing to count to. */}
      {introDone && !countdownDone && (
        timerOn ? (
          <GGCountdown auto stepMs={store.currentRound === 1 ? 650 : 500} onDone={() => setCountdownDone(true)} />
        ) : (
          <GGCountdown auto from={0} blocking={false} onDone={() => setCountdownDone(true)} />
        )
      )}

      <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      <LeaveWarningModal isOpen={showLeaveModal} onCancel={handleLeaveCancel} onLeave={handleLeaveConfirm} />
    </div>
  )
}
