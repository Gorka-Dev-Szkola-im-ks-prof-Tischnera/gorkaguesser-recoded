import { randomBytes } from 'crypto'
import type { PassStep } from '@/lib/apiTypes'
import { prisma } from '@/lib/prisma'
import { coinsFromScore, xpFromCoins } from '@/lib/scoreUtils'
import { handleLevelUp } from '@/lib/levelUtils'
import { buildQuestProgressUpdates } from '@/lib/questProgress'
import { ensureQuestWindows } from '@/lib/questWindows'
import { STREAK_SELECT, planStreakTouch } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { calcXpBoost, calcCoinsBoost } from '@/lib/gameSettings'
import { getBot } from '@/lib/bots/roster'
import { applyElo, botPayout, type MatchResult } from '@/lib/bots/elo'
import { planGrant } from '@/lib/grants'
import { passStep } from '@/lib/passStep'
import { periodStatOps } from '@/lib/periodStats'
import { currentSeasonSafe } from '@/lib/season'
import { clanPoints, planClanPoints } from '@/lib/clans'
import { gemsFromScore } from '@/lib/gems'
import { seatLook } from '@/lib/playerCosmetics'
import type { MatchSummary, PlayerFinalResult } from '@/lib/versusTypes'
import { io } from './io'
import { connectedPlayerCount, occupiedSeatCount } from './roomState'
import { getRoomState } from './roomView'
import { pickRandomPanoramaIds, panoramaCountFor } from './panoramaPool'
import { getMode } from './modes'
import { reseedCoopBot } from './modes/coop'
import type { PlayerState, RoomData } from './types'

/** Final standings for the last-seat modes; now lives with the modes. */
export { compareStanding } from './modes/shared'

function resetSeatForLobby(p: PlayerState, startHp: number): void {
  p.ready = Boolean(p.bot)
  p.score = 0
  p.hp = startHp
  p.eliminated = false
  p.eliminatedAtRound = null
  p.guess = undefined
}

function xpMultiplierForPlayers(playerCount: number): number {
  return 1 + Math.max(0, playerCount - 1) * 0.1
}

/**
 * Write the result of a match against a roster bot.
 *
 * Everything about the reward here is deliberately NOT the versus payout:
 *
 *  - `versusWins`, `versusWinStreak` and versus quest credit are untouched, so
 *    the human ladder keeps meaning "beat people".
 *  - Currency is flat and capped at BOT_PAID_MATCHES_PER_DAY per UTC day. Past
 *    the cap the rating still moves and the coins stop, which is what keeps
 *    grinding bekier from out-earning the actual game.
 *  - The grant goes through `planGrant`, so it is unboosted by contract: a
 *    stockpile of bot matches opened under a ×2 potion is not a thing.
 *
 * Idempotent on `matchRef`: the unique index is what actually enforces it, so a
 * double finish loses the race rather than re-rating the player.
 *
 * Returns what the payout did to the battle pass, null when nothing was paid out here.
 */
export async function settleBotMatch(room: RoomData, code: string, forced?: MatchResult): Promise<PassStep | null> {
  const match = room.botMatch
  if (!match || match.settled) return null
  // Leaving the lobby is no forfeit: the match has not started, or it is over
  // and this is the rematch the room was already set up for.
  if (forced && room.status === 'lobby') return null
  match.settled = true

  const bot = getBot(match.botKey)
  if (!bot) return null

  const botSeat = Array.from(room.players.values()).find((p) => p.bot?.key === match.botKey)
  const humanSeat = Array.from(room.players.values()).find((p) => !p.bot)
  const playerScore = humanSeat?.score ?? 0
  const botScore = botSeat?.score ?? 0

  // Who finished ahead in the mode's own order: points in Klasyk, HP and
  // survival in Pojedynek (a duel is lost at 0 HP whatever the points say).
  const mode = getMode(room.settings.gamemode)
  const order = humanSeat && botSeat ? mode.rank(humanSeat, botSeat, room) : botScore - playerScore
  const result: MatchResult =
    forced ?? (order < 0 ? 'win' : order > 0 ? 'loss' : 'draw')

  try {
    const user = await prisma.user.findUnique({
      where: { id: match.userId },
      select: { id: true, isBanned: true, botElo: true, botPeakElo: true, botMatchesPlayed: true },
    })
    if (!user || user.isBanned) return null

    const elo = applyElo(user.botElo, bot.elo, result, user.botMatchesPlayed)

    // How many of today's bot matches already paid. Same UTC day key as every
    // other daily window in the app.
    const dayStart = new Date(`${utcDayKey()}T00:00:00.000Z`)
    const paidToday = await prisma.botMatch.count({
      where: { userId: user.id, paid: true, createdAt: { gte: dayStart } },
    })
    const payout = botPayout(bot.elo, result, paidToday)
    const paid = payout.coins > 0 || payout.xp > 0

    // The XP is battle-pass points too (lib/grants.ts).
    const season = await currentSeasonSafe()
    const grant = planGrant(user.id, { coins: payout.coins, xp: payout.xp }, season)
    // Past the daily bot cap a match stops feeding the class too.
    const clan = await planClanPoints(user.id, clanPoints.bot(result, paid))

    const [, granted] = await prisma.$transaction([
      prisma.botMatch.create({
        data: {
          matchRef: match.matchRef,
          userId: user.id,
          botKey: bot.key,
          botElo: bot.elo,
          roomCode: code,
          rounds: room.currentRound,
          playerScore,
          botScore,
          result,
          eloBefore: elo.before,
          eloAfter: elo.after,
          eloDelta: elo.delta,
          paid,
          coinsEarned: payout.coins,
          xpEarned: payout.xp,
          gamemode: room.settings.gamemode,
          restriction: room.settings.restriction,
          modifiers: JSON.stringify(room.settings.modifiers),
        },
      }),
      grant.op,
      prisma.user.update({
        where: { id: user.id },
        data: {
          botElo: elo.after,
          botPeakElo: Math.max(user.botPeakElo, elo.after),
          botMatchesPlayed: { increment: 1 },
          ...(result === 'win' ? { botMatchesWon: { increment: 1 } } : {}),
          botLastPlayedAt: new Date(),
        },
      }),
      ...clan.ops,
    ])
    const after = grant.read(granted)
    const pass = season && await passStep(user.id, season, after.seasonXpBefore, after.seasonXpAfter)

    io?.to(code).emit('bot_match:settled', {
      matchRef: match.matchRef,
      botKey: bot.key,
      result,
      eloBefore: elo.before,
      eloAfter: elo.after,
      eloDelta: elo.delta,
      coinsEarned: payout.coins,
      xpEarned: payout.xp,
      paid,
      pass,
    })
    return pass
  } catch (err) {
    // A duplicate matchRef means somebody already settled this match: the
    // unique index doing its job. Anything else is a database problem the
    // player cannot act on, and must not take the room down with it.
    if ((err as { code?: string } | null)?.code !== 'P2002') {
      console.error('[bot match]', err instanceof Error ? err.message : err)
    }
    return null
  }
}

type Finish = NonNullable<RoomData['lastFinished']>

/** The podium as one player may see it: with what the match did to their own battle pass, and nobody else's. */
export function podiumFor(last: Finish, username: string): PlayerFinalResult[] {
  const pass = last.passes.get(username)
  return pass ? last.results.map((r) => (r.username === username ? { ...r, pass } : r)) : last.results
}

/**
 * Send everybody the podium, and keep it on the room for `sync_state`
 * (FINISHED_REPLAY_MS), so a reload in the finish gap or on the podium lands
 * back on it. The entries and `passes` are the same objects the awards finish
 * filling in, so a late boost shows up in the replay too.
 */
function sendPodium(
  room: RoomData,
  code: string,
  results: PlayerFinalResult[],
  summary: MatchSummary | undefined,
  passes: Map<string, PassStep>,
): void {
  const id = randomBytes(6).toString('hex')
  const last: Finish = { id, at: Date.now(), results, summary: summary ?? null, passes }
  room.lastFinished = last
  const own = Array.from(room.players.values()).filter((p) => passes.has(p.username))
  io!.to(code).except(own.map((p) => p.socketId)).emit('game_finished', results, summary, id)
  for (const p of own) io!.to(p.socketId).emit('game_finished', podiumFor(last, p.username), summary, id)
}

/** Rooms whose finish is in flight, so a second trigger cannot pay twice. */
const finishing = new WeakSet<RoomData>()

export async function finishGame(room: RoomData, code: string) {
  if (room.currentRound === 0 || finishing.has(room)) return
  finishing.add(room)
  try {
    await finishGameOnce(room, code)
  } finally {
    finishing.delete(room)
  }
}

async function finishGameOnce(room: RoomData, code: string) {
  if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
  if (room.resolveTimer) { clearTimeout(room.resolveTimer); room.resolveTimer = undefined }
  room.status = 'results'
  // Only players who are actually here earn the crowd bonus. Counting
  // `room.players.size` paid the bonus for seats whose owner had dropped, and
  // once bots exist it would pay a human for playing against fake opponents.
  const humanCount = Math.max(1, connectedPlayerCount(room))
  const crowdMultiplier = xpMultiplierForPlayers(humanCount)
  const xpMult = crowdMultiplier * (1 + calcXpBoost(room.settings.modifiers))
  const coinsMult = 1 + calcCoinsBoost(room.settings.modifiers)
  // The order, the winners and the summary are the mode's (lib/socket/modes):
  // survival in the last-seat modes, the class total in `class_teams`, and
  // in `coop` the team's total against Węglarz, who is left off the podium.
  const mode = getMode(room.settings.gamemode)
  const sorted = Array.from(room.players.values())
    .filter((p) => mode.inFinalResults(p))
    .sort((a, b) => mode.rank(a, b, room))
  const outcome = mode.finalOutcome(room, sorted)
  const ladderWinners = new Set(Array.from(outcome.ladderWinners, (p) => p.username))

  const final: PlayerFinalResult[] = sorted.map((p, i) => {
    const won = outcome.winners.has(p)
    const baseCoins = coinsFromScore(p.score)
    const coinsEarned = Math.round(baseCoins * coinsMult)
    const xpEarned = Math.round(xpFromCoins(baseCoins) * xpMult)
    const gemsEarned = gemsFromScore(p.score, room.settings, won)
    return {
      username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl ?? null,
      ...seatLook(p),
      totalScore: p.score, coinsEarned, gemsEarned, xpEarned, rank: i + 1, xpFromBoost: 0, coinsFromBoost: 0, crowdMultiplier,
      hp: p.hp, eliminatedAtRound: p.eliminated ? (p.eliminatedAtRound ?? null) : null,
      won,
      ...(mode.rules.teams && p.team ? { team: p.team } : {}),
      ...(p.bot ? { isBot: true } : {}),
    }
  })

  const byUsername = new Map(final.map((entry) => [entry.username, entry]))
  // Seat -> authenticated account. Paying by id rather than by the display
  // username means a seat can only ever credit the account that took it.
  const userIdByUsername = new Map(
    sorted.filter((p) => p.userId !== undefined && !p.bot).map((p) => [p.username, p.userId as number]),
  )

  /* A bot match settles through its own path and pays nothing here.
     Routing it through the versus payout would credit `versusWins`, feed versus
     quest progress and pay a full match's coins for beating a machine: three
     separate ways for the ladder to inflate the things it is supposed to leave
     alone. The podium is still emitted, so the player sees the scores. */
  if (room.botMatch) {
    for (const entry of final) {
      entry.coinsEarned = 0
      entry.gemsEarned = 0
      entry.xpEarned = 0
    }
    const pass = await settleBotMatch(room, code)
    sendPodium(room, code, final, outcome.summary, new Map(pass ? [[room.botMatch.username, pass]] : []))
    room.players.forEach((p) => resetSeatForLobby(p, room.settings.startHp))
    room.currentRound = 0
    room.status = 'lobby'
    room.currentPanoramaId = undefined
    room.roundInfo = undefined
    room.lastResults = undefined

    /* A rematch is a new match, not a replay of the old one.

       Every bot guess is seeded from `(matchRef, round)`, and the panoramas
       were picked once at `bot_match:start`. Keeping both across play-again
       meant a rematch served the same five panoramas with the bot clicking
       the same five spots, which a player could memorise in two runs. The
       stale `settled` flag also made every rematch silently unrated. */
    room.botMatch.matchRef = randomBytes(16).toString('hex')
    room.botMatch.settled = false
    try {
      room.panoramaIds = await pickRandomPanoramaIds(panoramaCountFor(room.settings))
    } catch {}
    io!.to(code).emit('room_updated', getRoomState(room))
    return
  }

  // Award economy to authenticated users, in parallel to avoid N sequential DB round-trips
  const paidUserIds = new Set<number>()
  const passes = new Map<string, PassStep>()
  // Read once for the whole table. Not awaited here, so a slow database still
  // cannot hold the podium past the race below.
  const seasonRead = currentSeasonSafe()
  const awards = Promise.allSettled(final.map(async (entry) => {
    const seatUserId = userIdByUsername.get(entry.username)
    // No authenticated account behind the seat (a bot), or this account was
    // already paid for this match: nothing to credit.
    if (seatUserId === undefined || paidUserIds.has(seatUserId)) return
    paidUserIds.add(seatUserId)
    const user = await prisma.user.findUnique({
      where: { id: seatUserId },
      select: {
        id: true, isBanned: true, level: true, experience: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        ...STREAK_SELECT,
      },
    })
    // Banned in the middle of the match: the socket stays open, but nothing is paid any more.
    if (!user || user.isBanned) return

    const now = new Date()
    const xpBoostFactor = (user.xpBoostActiveUntil && user.xpBoostActiveUntil > now)
      ? user.xpBoostMultiplier : 1.0
    const coinsBoostFactor = (user.coinsBoostActiveUntil && user.coinsBoostActiveUntil > now)
      ? user.coinsBoostMultiplier : 1.0

    const finalXpEarned = Math.round(entry.xpEarned * xpBoostFactor)
    const finalCoinsEarned = Math.round(entry.coinsEarned * coinsBoostFactor)

    // Report what the player is actually credited, and how much of it came
    // from their boost item. The podium used to be emitted before this ran, so
    // it showed the unboosted figure while the database wrote the boosted one.
    const wire = byUsername.get(entry.username)
    if (wire) {
      wire.xpFromBoost = finalXpEarned - wire.xpEarned
      wire.coinsFromBoost = finalCoinsEarned - wire.coinsEarned
      wire.xpEarned = finalXpEarned
      wire.coinsEarned = finalCoinsEarned
    }

    // A win over people. A co-op win over Węglarz is not one.
    const won = ladderWinners.has(entry.username)

    // Same window materialization the solo route needs: quest progress only
    // ever updates rows that already exist, so a player who has never opened
    // the season-pass page would earn nothing from a versus match either.
    await ensureQuestWindows(user.id, now)

    // A versus match counts as activity for the daily streak.
    const streakPlan = planStreakTouch(user, now)

    // The level is only expected here, for the "reach level N" quests; the
    // payout below adds the XP to whatever level the row has by then.
    const questUpdates = await buildQuestProgressUpdates(user.id, {
      sessionScore: entry.totalScore,
      newLevel: handleLevelUp(user.level, user.experience, finalXpEarned).newLevel,
      xpEarned: finalXpEarned,
      coinsEarned: finalCoinsEarned,
      gemsEarned: entry.gemsEarned,
      isVersus: true,
      won,
      modifierCount: room.settings.modifiers.length,
    }, now)

    // The class bonus follows the mode's winners, so the whole winning
    // class, and a team that beat Węglarz, get it (with 2+ people present).
    const clan = await planClanPoints(user.id, clanPoints.versus(entry.totalScore, entry.won === true, humanCount), now)

    const season = await seasonRead
    // The XP is battle-pass points too (lib/grants.ts).
    const grant = planGrant(user.id, { coins: finalCoinsEarned, gems: entry.gemsEarned, xp: finalXpEarned }, season)
    const [granted] = await prisma.$transaction([
      grant.op,
      prisma.user.update({
        where: { id: user.id },
        data: {
          gamesPlayed: { increment: 1 },
          totalScore: { increment: entry.totalScore },
          ...(won ? { wins: { increment: 1 }, versusWins: { increment: 1 } } : {}),
          dailyStreak: streakPlan.streak,
          streakLastDay: utcDayKey(now),
          streakBest: Math.max(user.streakBest, streakPlan.streak),
        },
      }),
      ...periodStatOps(user.id, { points: entry.totalScore, won }, season, now),
      prisma.streakDay.createMany({
        data: [{ userId: user.id, day: utcDayKey(now), source: 'versus' }],
        skipDuplicates: true,
      }),
      // Per-mode record for the profile (best mode, matches, wins). One row
      // per (player, mode); the increments are atomic, the best a greatest().
      prisma.$executeRaw`
        INSERT INTO "VersusModeStat" ("userId", mode, matches, wins, "bestScore", "updatedAt")
        VALUES (${user.id}, ${mode.key}, 1, ${won ? 1 : 0}, ${entry.totalScore}, NOW())
        ON CONFLICT ("userId", mode) DO UPDATE SET
          matches = "VersusModeStat".matches + 1,
          wins = "VersusModeStat".wins + EXCLUDED.wins,
          "bestScore" = GREATEST("VersusModeStat"."bestScore", EXCLUDED."bestScore"),
          "updatedAt" = NOW()`,
      ...questUpdates,
      ...clan.ops,
    ])
    const after = grant.read(granted)
    if (season) passes.set(entry.username, await passStep(user.id, season, after.seasonXpBefore, after.seasonXpAfter))
  }))

  // Emit AFTER the awards so the podium shows the numbers that were actually
  // credited. Bounded, because a slow or stuck database must never leave the
  // players staring at nothing: on timeout the podium simply shows the
  // unboosted base, which is what it always used to show.
  await Promise.race([awards, new Promise((resolve) => setTimeout(resolve, 1500))])
  sendPodium(room, code, final, outcome.summary, passes)
  for (const award of await awards) {
    if (award.status === 'rejected') {
      console.error('[versus award]', award.reason instanceof Error ? award.reason.message : award.reason)
    }
  }

  /* Reset room to lobby for play-again: players can start another game without
     re-joining. A bot stays ready for the same reason it never gets unreadied
     anywhere else: it has no socket to ready itself with. Bot matches return
     early above and never reach this, but keeping the rule in one shape means a
     later change to that branch cannot quietly freeze a lobby. */
  room.players.forEach((p) => resetSeatForLobby(p, room.settings.startHp))
  room.currentRound = 0
  room.status = 'lobby'
  room.currentPanoramaId = undefined
  room.roundInfo = undefined
  room.lastResults = undefined
  // A co-op rematch gets a fresh Węglarz seed, as a bot match does above.
  reseedCoopBot(room)

  try {
    room.panoramaIds = await pickRandomPanoramaIds(panoramaCountFor(room.settings))
  } catch {}

  prisma.room.update({ where: { code }, data: { status: 'waiting', currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
  io!.to(code).emit('room_updated', getRoomState(room))
}
