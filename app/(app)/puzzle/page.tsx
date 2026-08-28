'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { ggArt } from '@/lib/ggAssets'
import { GGGrain, GGMeta, GGNum, GGSticker } from '@/components/gg'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import PuzzleBoard from '@/features/puzzle/PuzzleBoard'
import { formatPuzzleTime, initialSlots, isSolved } from '@/lib/puzzle'
import type { Floor } from '@/lib/constants'
import type { RoundResult } from '@/features/game/useGameStore'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per sticker for no benefit. */

/**
 * Codzienne puzzle.
 *
 * Two halves in sequence: assemble a scrambled crop of a real panorama against
 * the clock, then say where in the school it was taken — three guesses, best
 * one counts. The clock runs across both, so being quick at one covers being
 * slow at the other.
 *
 * The guess half reuses `FloorPlanMap` rather than growing a second map: it
 * already owns the pan/zoom/pin behaviour, the floor switcher and the
 * natural-pixel coordinate space that scoring is defined in.
 */

interface ScoreRow {
  username: string
  displayName: string
  avatarUrl: string | null
  isMe: boolean
  totalMs: number | null
  bestScore: number
  solved: boolean
  guessesUsed: number
}

interface PuzzleMeta {
  available: boolean
  date: string
  cols?: number
  rows?: number
  building?: string
  spriteUrl?: string
  nextAt: string
  maxGuesses?: number
  attempt?: {
    startedAt: string
    assembledAt: string | null
    settledAt: string | null
    assembleMs: number | null
    totalMs: number | null
    guessesUsed: number
    bestScore: number
    solved: boolean
    coinsEarned: number
    gemsEarned: number
    xpEarned: number
  } | null
  scoreboard?: ScoreRow[]
}

type Phase = 'loading' | 'unavailable' | 'intro' | 'assembling' | 'guessing' | 'done'

const CARD =
  'relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'

const PRIMARY =
  'cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'

export default function PuzzlePage() {
  const router = useRouter()
  const [meta, setMeta] = useState<PuzzleMeta | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const [permutation, setPermutation] = useState<number[]>([])
  const [slots, setSlots] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [assembleMs, setAssembleMs] = useState<number | null>(null)
  const [guessResult, setGuessResult] = useState<RoundResult | null>(null)
  const [guessesLeft, setGuessesLeft] = useState(3)
  const [settled, setSettled] = useState<{
    bestScore: number
    solved: boolean
    totalMs: number
    reward: { coins: number; gems: number; xp: number }
    answer: { x: number; y: number; floor: number; name: string }
  } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/puzzle')
      if (res.status === 401) { router.push('/login?callbackUrl=/puzzle'); return }
      const data: PuzzleMeta = await res.json()
      setMeta(data)
      if (!data.available) { setPhase('unavailable'); return }
      if (data.attempt?.settledAt) { setPhase('done'); return }
      setGuessesLeft((data.maxGuesses ?? 3) - (data.attempt?.guessesUsed ?? 0))
      setPhase('intro')
    } catch {
      setError('Nie udało się wczytać puzzli.')
      setPhase('unavailable')
    }
  }, [router])

  useEffect(() => { void load() }, [load])

  async function begin() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/puzzle/start', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Nie udało się zacząć.'); return }
      setPermutation(data.permutation)
      setSlots(initialSlots(data.permutation))
      setPhase(data.assembledAt ? 'guessing' : 'assembling')
      setGuessesLeft((meta?.maxGuesses ?? 3) - (data.guessesUsed ?? 0))
    } finally {
      setBusy(false)
    }
  }

  const handleBoardChange = useCallback(async (next: number[], moveCount: number) => {
    setSlots(next)
    setMoves(moveCount)
    if (!isSolved(next)) return

    // Solved — stamp the assembly time and move on to the guess.
    const res = await fetch('/api/puzzle/assemble', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slots: next, moveCount }),
    })
    const data = await res.json()
    if (res.ok) {
      setAssembleMs(data.assembleMs)
      setPhase('guessing')
    }
  }, [])

  async function handleGuess(x: number, y: number, floor: Floor) {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/puzzle/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x, y, floor }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Nie udało się wysłać strzału.'); return }

      setGuessResult({
        roundNumber: 1,
        score: data.score,
        distance: data.distance,
        wrongFloor: data.wrongFloor,
        correctX: data.answer?.x ?? x,
        correctY: data.answer?.y ?? y,
        correctFloor: data.answer?.floor ?? floor,
        correctName: data.answer?.name ?? '',
        guessedX: x,
        guessedY: y,
        guessedFloor: floor,
      } as RoundResult)
      setGuessesLeft(data.guessesLeft)

      if (data.settled) {
        setSettled({
          bestScore: data.bestScore,
          solved: data.solved,
          totalMs: data.totalMs,
          reward: data.reward,
          answer: data.answer,
        })
        setPhase('done')
        void load()
      }
    } finally {
      setBusy(false)
    }
  }

  /* ── Render ─────────────────────────────────────────────────────────────── */

  if (phase === 'loading') {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        <GGMeta>Wczytywanie puzzli…</GGMeta>
      </div>
    )
  }

  if (phase === 'unavailable') {
    return (
      <div className="mx-auto flex max-w-[520px] flex-col items-center gap-3 px-4 py-16 text-center">
        <img src={ggArt('blobSad')} alt="" aria-hidden draggable={false} className="w-28" />
        <span className="font-hand text-[26px] text-[var(--gg-muted)]">dziś bez puzzli</span>
        <GGMeta>{error ?? 'Dzisiejsza układanka jeszcze nie powstała'}</GGMeta>
        <Link href="/home" className="mt-2 font-mono text-[11px] text-[var(--gg-link)]">
          ← strona główna
        </Link>
      </div>
    )
  }

  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] overflow-hidden">
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.35} />
      <GGSticker art="puzzlePiece" rotate={-10} float={4} className="absolute right-[6%] top-[8%] hidden w-[90px] lg:block" />

      <div className="relative z-10 mx-auto flex max-w-[900px] flex-col items-center gap-5 px-4 py-8">
        <div className="flex flex-col items-center gap-1.5 text-center">
          <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">Codzienne puzzle</span>
          <h1
            className="m-0 font-display text-[clamp(1.8rem,4vw,2.6rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
            style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
          >
            {meta?.date}
          </h1>
        </div>

        {phase === 'intro' && (
          <div className={`${CARD} w-full max-w-[520px] -rotate-[0.4deg] text-center`}>
            <img src={ggArt('puzzleScattered')} alt="" aria-hidden draggable={false} className="mx-auto w-[120px]" />
            <p className="m-0 mt-3 font-ui text-[15px] leading-snug text-[var(--gg-ink)]">
              Ułóż zdjęcie z dziewięciu kawałków, a potem zgadnij, gdzie w Górce je zrobiono.
            </p>
            <p className="m-0 mt-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              Trzy strzały · czas liczy się od startu
            </p>
            <button type="button" disabled={busy} onClick={begin} className={`${PRIMARY} mt-4 w-full`} style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}>
              {busy ? '…' : 'Zaczynamy'}
            </button>
          </div>
        )}

        {phase === 'assembling' && meta?.spriteUrl && (
          <>
            <PuzzleBoard
              spriteUrl={meta.spriteUrl}
              cols={meta.cols ?? 3}
              rows={meta.rows ?? 3}
              permutation={permutation}
              slots={slots}
              onChange={handleBoardChange}
            />
            <GGMeta>Ruchy: {moves} · przeciągnij albo stuknij dwa kafelki</GGMeta>
          </>
        )}

        {phase === 'guessing' && (
          <div className="flex w-full flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="gg-tape bg-[var(--gg-yellow)] text-[#141118]">
                Ułożone w {formatPuzzleTime(assembleMs ?? meta?.attempt?.assembleMs)}
              </span>
              <span className="gg-tape bg-[var(--gg-cyan)] text-[#141118]">
                Strzały: {guessesLeft}
              </span>
            </div>
            {guessResult && guessResult.score >= 0 && guessesLeft > 0 && (
              <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
                {guessResult.wrongFloor ? 'Złe piętro!' : `${guessResult.score} pkt — spróbuj bliżej`}
              </span>
            )}
            <div className="h-[min(70vh,620px)] w-full">
              <FloorPlanMap onGuess={handleGuess} hasGuessed={false} className="h-full w-full" />
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className={`${CARD} w-full max-w-[520px] -rotate-[0.4deg]`}>
            <img
              src={ggArt((settled?.solved ?? meta?.attempt?.solved) ? 'puzzleGrid' : 'blobThinking')}
              alt=""
              aria-hidden
              draggable={false}
              className="mx-auto w-[110px]"
            />
            <p className="m-0 mt-3 text-center font-display text-[19px] uppercase tracking-[1px] text-[var(--gg-ink)]">
              {(settled?.solved ?? meta?.attempt?.solved) ? 'Rozwiązane!' : 'Koniec prób'}
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-2.5">
              <span className="gg-tape bg-[var(--gg-yellow)] text-[#141118]">
                {settled?.bestScore ?? meta?.attempt?.bestScore ?? 0} pkt
              </span>
              <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">
                {formatPuzzleTime(settled?.totalMs ?? meta?.attempt?.totalMs)}
              </span>
            </div>

            {settled?.answer?.name && (
              <p className="m-0 mt-3 text-center font-ui text-[13px] text-[var(--gg-muted)]">
                To było: <strong className="text-[var(--gg-ink)]">{settled.answer.name}</strong>
              </p>
            )}

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {[
                { art: 'coinG' as const, value: settled?.reward.coins ?? meta?.attempt?.coinsEarned ?? 0 },
                { art: 'gemV2' as const, value: settled?.reward.gems ?? meta?.attempt?.gemsEarned ?? 0 },
                { art: 'xpOrb' as const, value: settled?.reward.xp ?? meta?.attempt?.xpEarned ?? 0 },
              ]
                .filter((r) => r.value > 0)
                .map((r) => (
                  <span key={r.art} className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1">
                    <img src={ggArt(r.art)} alt="" aria-hidden draggable={false} style={{ width: 15, height: 'auto' }} />
                    <GGNum className="text-[14px] text-[var(--gg-ink)]">+{r.value}</GGNum>
                  </span>
                ))}
            </div>
          </div>
        )}

        {/* Friends scoreboard — the point of the daily, and the reason it is a
            friends list rather than a global one: a global daily board is won by
            whoever is awake at 00:01 UTC. */}
        {(meta?.scoreboard?.length ?? 0) > 0 && (
          <div className={`${CARD} w-full max-w-[520px] rotate-[0.3deg]`}>
            <span className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
              Znajomi dzisiaj
            </span>
            <div className="pt-2">
              {meta!.scoreboard!.map((row, i) => (
                <div
                  key={row.username}
                  className={`flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] py-2 last:border-b-0 ${
                    row.isMe ? 'bg-[var(--gg-paper)]' : ''
                  }`}
                >
                  <GGNum className="w-5 flex-none text-[13px] text-[var(--gg-meta)]">{i + 1}</GGNum>
                  <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                    {row.displayName || row.username}
                    {row.isMe && <span className="ml-1 font-mono text-[9px] text-[var(--gg-meta)]">(TY)</span>}
                  </span>
                  <span className="flex-none font-mono text-[10px] font-bold text-[var(--gg-meta)]">
                    {formatPuzzleTime(row.totalMs)}
                  </span>
                  <GGNum className="w-10 flex-none text-right text-[14px] text-[var(--gg-yellow)]">
                    {row.bestScore}
                  </GGNum>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-pink)]">{error}</p>}

        <Link href="/home" className="font-mono text-[11px] text-[var(--gg-link)] no-underline">
          ← strona główna
        </Link>
      </div>
    </div>
  )
}
