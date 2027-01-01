import type { Building, Floor } from '@/lib/constants'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import type { BoardPayload } from '@/lib/puzzleBoard'
import type { PuzzleRevealDTO, StoredGuess } from '@/lib/puzzleReveal'

/** One line of the day's results. */
export interface ScoreRow {
  username: string
  displayName: string
  avatarUrl: string | null
  cosmetics?: PlayerCosmetics | null
  isMe: boolean
  totalMs: number | null
  bestScore: number
  solved: boolean
  guessesUsed: number
  assembled: boolean
}

/** GET /api/puzzle. Without a puzzle for the day only the first three are there. */
export interface PuzzleDay {
  available: boolean
  date: string
  nextAt: string
  maxGuesses?: number
  attempt?: {
    assembledAt: string | null
    settledAt: string | null
    totalMs: number | null
    guessesUsed: number
    bestScore: number
    solved: boolean
    coinsEarned: number
    gemsEarned: number
    xpEarned: number
  } | null
  /** the panorama and the place it was taken: the server keeps them back until the attempt is over */
  reveal?: PuzzleRevealDTO | null
  bestGuess?: StoredGuess | null
  scoreboard?: ScoreRow[]
  todayBoard?: ScoreRow[]
}

/** POST /api/puzzle/start: the pieces to lay out and how far the attempt has got. /reroll answers with the pieces and the two last fields. */
export interface PuzzleRun extends BoardPayload {
  startedAt: string
  serverNow: string
  assembledAt: string | null
  settledAt: string | null
  guessesUsed: number
  rerollUsed: boolean
  rerollAvailable: boolean
}

export interface PuzzlePin {
  x: number
  y: number
  floor: Floor
  building: Building
}

export interface PuzzleShot extends PuzzlePin {
  score: number
  wrongFloor: boolean
  /** the photo is from the other building, which is a wrong floor too */
  wrongBuilding?: boolean
}

/** POST /api/puzzle/guess. The second half comes with the guess that ends the attempt. */
export interface GuessAnswer {
  settled: boolean
  score: number
  wrongFloor: boolean
  wrongBuilding: boolean
  bestScore: number
  guessesLeft: number
  solved?: boolean
  totalMs?: number
  assembled?: boolean
  reward?: PuzzleResult['reward']
  clan?: { name: string; points: number } | null
  chestAvailable?: boolean
  reveal?: PuzzleRevealDTO | null
  bestGuess?: StoredGuess | null
}

/** A finished attempt, as the last guess or a later visit tells it. */
export interface PuzzleResult {
  score: number
  solved: boolean
  totalMs: number | null
  guessesUsed: number
  assembled: boolean
  reward: { coins: number; gems: number; xp: number }
  reveal: PuzzleRevealDTO | null
  bestGuess: StoredGuess | null
  /** it ended just now, not on an earlier visit */
  fresh: boolean
  /** what the class got for it; only the guess that ended the attempt knows */
  classPoints: number | null
}
