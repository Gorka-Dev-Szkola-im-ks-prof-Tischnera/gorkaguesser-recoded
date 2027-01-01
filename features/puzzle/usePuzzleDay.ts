'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { say } from '@/components/redesign/app/say'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { openChest, useChestStore } from '@/features/chests/chestStore'
import { PUZZLE_ASSEMBLED_BONUS, PUZZLE_MAX_GUESSES, PUZZLE_SOLVE_THRESHOLD } from '@/lib/puzzle'
import { sfx } from '@/lib/redesign/sfx'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import type { GuessAnswer, PuzzleDay, PuzzlePin, PuzzleResult, PuzzleRun, PuzzleShot } from './puzzleTypes'
import { keepRun, readRun, type RunMemory } from './runMemory'

export type PuzzlePhase = 'loading' | 'error' | 'none' | 'intro' | 'play' | 'done'

interface State {
  phase: PuzzlePhase
  day: PuzzleDay | null
  run: PuzzleRun | null
  /** the pieces that already lie in the frame, and the shots so far */
  memory: RunMemory
  /** shots left */
  left: number
  /** the last shot has been scored and the result is about to open */
  over: boolean
  result: PuzzleResult | null
}

const NOTHING: RunMemory = { variant: 0, placed: [], moves: 0, shots: [] }
const FIRST: State = { phase: 'loading', day: null, run: null, memory: NOTHING, left: PUZZLE_MAX_GUESSES, over: false, result: null }

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** `status` is 0 when no readable answer came. */
async function call<T>(path: string, body?: object): Promise<{ status: number; data: Partial<T> & { error?: string } }> {
  try {
    const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
    // A session that has ended is sent on to /login by the proxy, and that page answers 200.
    if (res.ok && res.redirected) return { status: 401, data: {} }
    return { status: res.status, data: await res.json() }
  } catch {
    return { status: 0, data: {} }
  }
}

function resultOf({ attempt: a, reveal, bestGuess }: PuzzleDay): PuzzleResult | null {
  if (!a?.settledAt) return null
  return {
    score: a.bestScore,
    solved: a.solved,
    totalMs: a.totalMs,
    guessesUsed: a.guessesUsed,
    assembled: a.assembledAt !== null,
    reward: { coins: a.coinsEarned, gems: a.gemsEarned, xp: a.xpEarned },
    reveal: reveal ?? null,
    bestGuess: bestGuess ?? null,
    fresh: false,
    classPoints: null,
  }
}

/**
 * What this tab remembers, or what the server knows: a picture finished on another device is shown finished. Once the camera was turned the
 * server cannot tell which of the two pictures it was, so there the tab knows better.
 */
function memoryOf(run: PuzzleRun): RunMemory {
  const kept = readRun(run.startedAt)
  if (kept?.variant === run.variant && (run.rerollUsed || !run.assembledAt)) return kept
  return { variant: run.variant, placed: run.assembledAt ? run.pieces.map((p) => p.i) : [], moves: 0, shots: kept?.shots ?? [] }
}

/**
 * Today's puzzle against its server: open, start, turn the camera, assemble, shoot, and the crate at the end.
 *
 * The server keeps the clock, the shots and the points. A visit in the middle of an attempt goes straight back into it, because the clock
 * never stopped; `/start` can be called again and again, it hands back the same attempt.
 */
export function usePuzzleDay() {
  const router = useRouter()
  const { sync } = useAppState()
  const [state, setState] = useState<State>(FIRST)
  const [busy, setBusy] = useState(false)
  /** the chest a finished puzzle earns is still waiting */
  const [crate, setCrate] = useState(false)
  /** one request at a time: two quick presses must not cost two shots */
  const working = useRef(false)
  /** the finished picture on its way to the server */
  const assembling = useRef<Promise<void>>(Promise.resolve())

  async function once(job: () => Promise<void>) {
    if (working.current) return
    working.current = true
    setBusy(true)
    try {
      await job()
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  const signIn = () => router.push('/login?callbackUrl=/puzzle')

  async function load() {
    const { status, data } = await call<PuzzleDay>('/api/puzzle')
    if (status === 401) return signIn()
    if (status !== 200) return setState((s) => (s.phase === 'loading' ? { ...FIRST, phase: 'error' } : s))
    const day = data as PuzzleDay
    if (!day.available) return setState({ ...FIRST, phase: 'none', day })
    const result = resultOf(day)
    if (result) {
      await askCrate()
      return setState({ ...FIRST, phase: 'done', day, result })
    }
    if (!day.attempt) return setState({ ...FIRST, phase: 'intro', day })
    if (!(await start(day))) setState({ ...FIRST, phase: 'error' })
  }

  async function start(day: PuzzleDay): Promise<boolean> {
    const { status, data } = await call<PuzzleRun>('/api/puzzle/start', {})
    if (status === 401) signIn()
    if (status !== 200 || !data.pieces) return status === 401
    const run = data as PuzzleRun
    // finished in another tab or on another device in the meantime
    if (run.settledAt) await load()
    else {
      const memory = memoryOf(run)
      setState({ ...FIRST, phase: 'play', day, run, memory, left: Math.max(0, (day.maxGuesses ?? PUZZLE_MAX_GUESSES) - run.guessesUsed) })
      // the picture was finished, but the tab closed before the server heard about it
      if (!run.assembledAt && memory.placed.length === run.pieces.length) assemble(run, memory.moves)
    }
    return true
  }

  const begin = () =>
    once(async () => {
      if (!state.day) return
      if (await start(state.day)) sfx.play('go')
      else say('Nie udało się zacząć. Spróbuj jeszcze raz.', { bad: true })
    })

  const reload = () => {
    setState(FIRST)
    void load()
  }

  /** The server says this attempt is not what we think it is: midnight has passed, or it went on somewhere else. */
  async function outdated(error?: string): Promise<boolean> {
    if (error === 'NOT_STARTED' || error === 'PUZZLE_NOT_READY') say('Tamte puzzle już się skończyły. Są nowe.')
    else if (!['ALREADY_SETTLED', 'NO_GUESSES_LEFT', 'CONCURRENT_GUESS', 'ALREADY_REROLLED'].includes(error ?? '')) return false
    await load()
    return true
  }

  const remember = (change: (memory: RunMemory) => Partial<RunMemory>) => setState((s) => ({ ...s, memory: { ...s.memory, ...change(s.memory) } }))

  /** Another window of the same panorama, once. The clock runs on; the shots stay, and so does the bonus for a picture already laid. */
  const reroll = () =>
    once(async () => {
      if (!state.run?.rerollAvailable) return
      const { status, data } = await call<PuzzleRun>('/api/puzzle/reroll', {})
      if (status === 401) return signIn()
      if (status !== 200 || !data.pieces) {
        if (data.error === 'NO_SECOND_VIEW') {
          setState((s) => (s.run ? { ...s, run: { ...s.run, rerollAvailable: false } } : s))
          say('To zdjęcie nie ma drugiego ujęcia.', { bad: true })
        } else if (!(await outdated(data.error))) say('Kamera się zacięła. Spróbuj jeszcze raz.', { bad: true })
        return
      }
      sfx.play('gift')
      say('Inne ujęcie, kawałki rozsypane od nowa', { sound: null })
      remember(() => ({ variant: data.variant, placed: [], moves: 0 }))
      setState((s) => (s.run ? { ...s, run: { ...s.run, ...data } } : s))
    })

  /** Tells the server that the picture is whole. The bonus depends on it, so a lost request is sent again. */
  function assemble(run: PuzzleRun, moves: number) {
    const body = { placements: run.pieces.map((p) => ({ i: p.i, x: p.hx, y: p.hy })), moveCount: moves }
    assembling.current = (async () => {
      for (const wait of [0, 1500, 4000]) {
        if (wait) await pause(wait)
        const { status, data } = await call<{ assembleMs: number }>('/api/puzzle/assemble', body)
        if (status === 200 && data.assembleMs !== undefined) {
          const assembledAt = new Date(Date.parse(run.startedAt) + data.assembleMs).toISOString()
          return setState((s) => (s.run ? { ...s, run: { ...s.run, assembledAt } } : s))
        }
        if (status !== 0 && status < 500) return
      }
    })()
  }

  /** A piece was let go. `home` when it landed in its place. */
  function dropped(i: number, home: boolean) {
    const { run, memory } = state
    if (!run) return
    const moves = memory.moves + 1
    const placed = home ? [...memory.placed, i] : memory.placed
    remember(() => ({ placed, moves }))
    if (!home) return sfx.play('piece', { rate: 0.8, gain: 0.7 })
    sfx.play('snap', { rate: 0.94 + placed.length * 0.02 })
    if (placed.length < run.pieces.length) return
    sfx.play('great', { at: 0.25 })
    say(`Ułożone! +${Math.round(PUZZLE_ASSEMBLED_BONUS * 100)}% do nagrody`, { sound: null })
    if (!run.assembledAt) assemble(run, moves)
  }

  const shoot = (pin: PuzzlePin) =>
    once(async () => {
      if (state.over || state.left < 1) return
      sfx.play('guess')
      // this shot may end the attempt, and the bonus counts only if the server heard about the picture before
      await assembling.current
      const { status, data } = await call<GuessAnswer>('/api/puzzle/guess', pin)
      if (status === 401) return signIn()
      if (status !== 200 || data.score === undefined) {
        if (!(await outdated(data.error))) say('Strzał nie doszedł. Spróbuj jeszcze raz.', { bad: true })
        return
      }
      const answer = data as GuessAnswer
      const shot: PuzzleShot = { ...pin, score: answer.score, wrongFloor: answer.wrongFloor, wrongBuilding: answer.wrongBuilding }
      sfx.play(shot.score >= PUZZLE_SOLVE_THRESHOLD ? 'good' : 'bad', { at: 0.5 })
      remember(({ shots }) => ({ shots: [...shots, shot] }))
      setState((s) => ({ ...s, left: answer.guessesLeft, over: answer.settled }))
      if (answer.settled) await finish(answer, (state.day?.maxGuesses ?? PUZZLE_MAX_GUESSES) - state.left + 1)
    })

  async function finish(answer: GuessAnswer, guessesUsed: number) {
    void sync()
    await pause(prefersReducedMotion() ? 100 : 900)
    sfx.play(answer.solved ? 'win' : 'close')
    setCrate(answer.chestAvailable === true)
    setState((s) => ({
      ...s,
      phase: 'done',
      result: {
        score: answer.bestScore,
        solved: answer.solved === true,
        totalMs: answer.totalMs ?? null,
        guessesUsed,
        assembled: answer.assembled === true,
        reward: answer.reward ?? { coins: 0, gems: 0, xp: 0 },
        reveal: answer.reveal ?? null,
        bestGuess: answer.bestGuess ?? null,
        fresh: true,
        classPoints: answer.clan?.points ?? null,
      },
    }))
    // the boards of the day, now with this attempt
    const { status, data } = await call<PuzzleDay>('/api/puzzle')
    if (status === 200 && data.available) setState((s) => ({ ...s, day: data as PuzzleDay }))
  }

  /** One that was left half open counts too: opening a chest brings that one back first. */
  async function askCrate() {
    const { status, data } = await call<{ puzzle: { earned: boolean; available: boolean }; pending: object | null }>('/api/chests')
    if (status === 200) setCrate(Boolean(data.puzzle?.available || (data.puzzle?.earned && data.pending)))
  }

  const { phase, run, memory } = state
  useEffect(() => {
    if (phase === 'play' && run) keepRun(run.startedAt, memory)
  }, [phase, run, memory])

  const opened = useEffectEvent(() => void load())
  const chestClosed = useEffectEvent(() => {
    if (state.phase === 'done') void askCrate()
  })
  useEffect(() => {
    const first = window.setTimeout(() => opened())
    const off = useChestStore.subscribe((now, was) => {
      if (now.phase === 'idle' && was.phase !== 'idle') chestClosed()
    })
    return () => {
      window.clearTimeout(first)
      off()
    }
  }, [])

  return { ...state, busy, crate, reload, begin, reroll, dropped, shoot, openCrate: () => void openChest('puzzle') }
}

export type PuzzleGame = ReturnType<typeof usePuzzleDay>
