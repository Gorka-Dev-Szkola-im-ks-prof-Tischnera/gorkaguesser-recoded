import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { rateQuickMatch, type QuickScore } from '@/lib/versusRating'
import { serverState } from './roomState'
import { getMode } from './modes'
import type { PlayerState, QuickRatedState, RoomData } from './types'

/*
 * Rating the match that the quick match queue made.
 *
 * One queue room is good for ONE rated match: the first one, between the two
 * accounts the queue paired. A win gives more than a loss takes
 * (lib/versusRating.ts), so if rematches counted, two friends could stay in one
 * room and trade wins.
 *
 * How a match ends, and what that does to the rating:
 *
 *   last round scored, both seated       by score (resolveRound)
 *   one left, or did not come back       that one loses, the other wins
 *   both gone                            nothing: nobody stayed to win
 *   left before round one was on screen  nothing
 *   a panorama does not load             nothing, for good
 *   left while the server is draining    nothing: people were told it restarts
 *   the process ends mid-match           nothing was written
 *
 * The result is fixed here, in memory and before any await, the moment it is
 * known, so whatever happens in the 8 s before the podium cannot change it. The
 * unique matchRef is the second guard, in the database.
 */

/** The rating side of a new queue room. Undefined if there is nobody to rate. */
export function newQuickRated(userIdA: number, userIdB: number): QuickRatedState | undefined {
  if (userIdA === userIdB) return undefined
  return {
    matchRef: randomBytes(16).toString('hex'),
    pair: userIdA < userIdB ? [userIdA, userIdB] : [userIdB, userIdA],
    phase: 'waiting',
  }
}

function seatOfUser(room: RoomData, userId: number): PlayerState | undefined {
  return Array.from(room.players.values()).find((p) => !p.bot && p.userId === userId)
}

/**
 * A first round was asked for. Only the first time in this room can be rated,
 * and only with the two people and the settings the queue put in it: somebody
 * who left the lobby may have been replaced by a friend with the code.
 */
export function quickRatedStarting(room: RoomData): void {
  const rated = room.quickRated
  if (!rated) return
  const asQueued = room.players.size === 2
    && rated.pair.every((id) => seatOfUser(room, id))
    && room.settingsVersion === 0
  rated.phase = rated.phase === 'waiting' && asQueued ? 'starting' : 'closed'
}

/** Round one is on screen: from here on leaving is a loss. */
export function quickRatedStarted(room: RoomData): void {
  if (room.quickRated?.phase === 'starting') room.quickRated.phase = 'running'
}

/** The match was called off by the server (a panorama that does not load). */
export function quickRatedAborted(room: RoomData): void {
  if (room.quickRated) room.quickRated.phase = 'closed'
}

/** The last round is scored: the match is decided by the mode's own order. */
export function settleQuickByScore(room: RoomData): void {
  const rated = room.quickRated
  if (rated?.phase !== 'running') return
  const a = seatOfUser(room, rated.pair[0])
  const b = seatOfUser(room, rated.pair[1])
  // A round also resolves as "over" when one seat is left. That is a forfeit,
  // and the two functions below have it.
  if (!a || !b) return
  // The podium crowns the first seat on equal scores; for a rating it is a draw.
  const order = getMode(room.settings.gamemode).rank(a, b, room)
  decide(room, rated, order < 0 ? 'a_won' : order > 0 ? 'b_won' : 'draw')
}

/** A seat is gone for good: left on purpose, or its reconnect grace ran out. */
export function quickSeatGone(room: RoomData, userId: number | undefined): void {
  const rated = room.quickRated
  if (rated?.phase !== 'running' || userId === undefined || !rated.pair.includes(userId)) return
  if (serverState.draining || rated.goneUserId !== undefined) {
    rated.phase = 'closed'
    return
  }
  rated.goneUserId = userId
  settleQuickForfeit(room)
}

/**
 * The forfeit, once the other player is really there. If both dropped (school
 * wifi), the first grace to run out must not hand a win to somebody who is gone
 * too, so it waits: called again when a held seat is taken back.
 */
export function settleQuickForfeit(room: RoomData): void {
  const rated = room.quickRated
  if (rated?.phase !== 'running' || rated.goneUserId === undefined) return
  const aLeft = rated.goneUserId === rated.pair[0]
  const stayed = seatOfUser(room, aLeft ? rated.pair[1] : rated.pair[0])
  if (!stayed || stayed.disconnectedAt !== null) return
  decide(room, rated, aLeft ? 'a_left' : 'b_left')
}

function decide(room: RoomData, rated: QuickRatedState, result: QuickResult): void {
  rated.phase = 'closed'
  record({
    matchRef: rated.matchRef,
    pair: rated.pair,
    result,
    gamemode: room.settings.gamemode,
    roomCode: room.code,
  })
}

/* ---------------------------------------------------------- the write ------ */

/** `QuickRatedMatch.result`, and what each one is worth to player A. */
const SCORE_A = { a_won: 1, b_left: 1, draw: 0.5, b_won: 0, a_left: 0 } satisfies Record<string, QuickScore>
export type QuickResult = keyof typeof SCORE_A

export interface QuickMatchResult {
  matchRef: string
  pair: [number, number]
  result: QuickResult
  gamemode: string
  roomCode: string
}

/**
 * Move both ratings and write the match, or do nothing at all.
 *
 * Both accounts are locked first, always lower id first, so two matches of one
 * player that end together are both counted and cannot deadlock. A second settle
 * of the same match waits for that lock and then loses on the unique matchRef
 * (P2002), which rolls all of it back. Resolves to false if nothing was written.
 *
 * NO KEY UPDATE, because a plain FOR UPDATE would also hold up every insert that
 * only refers to one of the two accounts (a gift, a notification).
 */
export async function writeQuickRating(match: QuickMatchResult): Promise<boolean> {
  const [idA, idB] = match.pair
  try {
    return await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: number; rating: number; matches: number }[]>`
        SELECT id, "quickRating" AS rating, "quickRatedMatches" AS matches
        FROM "User" WHERE id IN (${idA}, ${idB}) ORDER BY id FOR NO KEY UPDATE`
      const a = rows.find((r) => r.id === idA)
      const b = rows.find((r) => r.id === idB)
      if (!a || !b || idA === idB) return false

      const after = rateQuickMatch(a, b, SCORE_A[match.result])
      await tx.quickRatedMatch.create({
        data: {
          matchRef: match.matchRef,
          playerAId: idA, ratingABefore: a.rating, ratingAAfter: after.a,
          playerBId: idB, ratingBBefore: b.rating, ratingBAfter: after.b,
          result: match.result,
          gamemode: match.gamemode,
          roomCode: match.roomCode,
        },
      })
      for (const [id, quickRating] of [[idA, after.a], [idB, after.b]]) {
        await tx.user.update({
          where: { id },
          data: { quickRating, quickRatedMatches: { increment: 1 } },
          select: { id: true },
        })
      }
      return true
    })
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'P2002') return false
    throw err
  }
}

/**
 * The waits between tries, 32 s in all, so that a match survives a database that
 * restarts. The matchRef makes a repeat safe.
 */
const RETRY_MS = [500, 2_000, 5_000, 10_000, 15_000]

const pending = new Set<Promise<void>>()

/** Ratings still on their way to the database; a shutdown waits for them. */
export function pendingQuickRatings(): number {
  return pending.size
}

function record(match: QuickMatchResult): void {
  const job = recordWithRetry(match).finally(() => { pending.delete(job) })
  pending.add(job)
}

/** Never throws: a rating that cannot be written must not take the room with it. */
async function recordWithRetry(match: QuickMatchResult): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await writeQuickRating(match)
      return
    } catch (err) {
      if (attempt >= RETRY_MS.length) {
        console.error(`[quick rating] match ${match.matchRef} was not rated`, err)
        return
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS[attempt]))
    }
  }
}
