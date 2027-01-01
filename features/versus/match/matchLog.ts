'use client'

import { create } from 'zustand'
import type { PlanSpot } from '@/lib/constants'
import type { PlayerRoundResult, RoundModeInfo } from '@/lib/versusTypes'

/** A photo of a round, as the round itself showed it. */
export interface RoundPhoto {
  imageUrl: string
  yaw: number
}

/** A finished round, for going through them again after the match. */
export interface PlayedRound {
  round: number
  spot: PlanSpot
  rows: PlayerRoundResult[]
  mode: RoundModeInfo | null
  /** HP your own Tarcza took in it */
  shield: number | null
}

interface MatchLog {
  room: string | null
  photos: Record<number, RoundPhoto>
  rounds: Record<number, PlayedRound>
}

const KEY = 'gg-versus-rounds'
const EMPTY: MatchLog = { room: null, photos: {}, rounds: {} }

function stored(): MatchLog {
  if (typeof window === 'undefined') return EMPTY
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as MatchLog | null
    return raw && typeof raw.photos === 'object' && typeof raw.rounds === 'object' ? raw : EMPTY
  } catch {
    return EMPTY
  }
}

/**
 * The rounds of the match that runs now, kept in this tab: what the server already sent for each of them, and nothing more. It survives a
 * reload, so the podium can show all of them, and starts over with the first round of the next match.
 */
export const useMatchLog = create<MatchLog>(stored)

function write(next: MatchLog) {
  useMatchLog.setState(next)
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // no storage: the rounds live as long as the page
  }
}

/** The photo of a round that has just started. */
export function notePhoto(room: string, round: number, photo: RoundPhoto) {
  const log = useMatchLog.getState()
  if (log.room === room && log.photos[round]?.imageUrl === photo.imageUrl) return
  const same = log.room === room && round > 1
  write({ room, photos: { ...(same ? log.photos : {}), [round]: photo }, rounds: same ? log.rounds : {} })
}

/** The result of a round, as the table showed it. */
export function noteResult(room: string, played: PlayedRound) {
  const log = useMatchLog.getState()
  const same = log.room === room
  if (same && log.rounds[played.round]?.rows === played.rows && log.rounds[played.round].shield === played.shield) return
  write({ room, photos: same ? log.photos : {}, rounds: { ...(same ? log.rounds : {}), [played.round]: played } })
}
