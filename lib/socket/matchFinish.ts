import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { coinsFromScore, xpFromCoins } from '@/lib/scoreUtils'
import { handleLevelUp } from '@/lib/levelUtils'
import { buildQuestProgressUpdates } from '@/lib/questProgress'
import { ensureQuestWindows } from '@/lib/questWindows'
import { STREAK_SELECT, planStreakTouch } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { calcXpBoost, calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime } from '@/lib/gameSettings'
import { getBot } from '@/lib/bots/roster'
import { applyElo, botPayout, type MatchResult } from '@/lib/bots/elo'
import { planGrant } from '@/lib/grants'
import { clanPoints, planClanPoints } from '@/lib/clans'
import type { PlayerFinalResult, RoomSettings } from '@/lib/versusTypes'
import { io } from './io'
import { connectedPlayerCount } from './roomState'
import { getRoomState } from './roomView'
import { pickRandomPanoramaIds } from './panoramaPool'
import type { RoomData } from './types'

function xpMultiplierForPlayers(playerCount: number): number {
  return 1 + Math.max(0, playerCount - 1) * 0.1
}

function gemsFromScore(totalScore: number, settings: RoomSettings): number {
  const base = Math.floor(totalScore / 500)
  const restrictionBoost = calcGemsBoostFromRestriction(settings.restriction)
  const timeBoost = calcGemsBoostFromTime(settings.timePerRound)
  const gamemodeBoost = settings.gamemode === 'health_loss' ? 0.25 : settings.gamemode === 'best_score' ? 0.20 : 0
  return Math.max(0, Math.ceil(base * (1 + restrictionBoost + timeBoost + gamemodeBoost)))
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
 *  - The grant goes through `planGrant`, so it is unboosted by contract — a
 *    stockpile of bot matches opened under a ×2 potion is not a thing.
 *
 * Idempotent on `matchRef`: the unique index is what actually enforces it, so a
 * double finish loses the race rather than re-rating the player.
 */
export async function settleBotMatch(room: RoomData, code: string, forced?: MatchResult): Promise<void> {
  const match = room.botMatch
  if (!match || match.settled) return
  match.settled = true

  const bot = getBot(match.botKey)
  if (!bot) return

  const botSeat = Array.from(room.players.values()).find((p) => p.bot?.key === match.botKey)
  const humanSeat = Array.from(room.players.values()).find((p) => !p.bot)
  const playerScore = humanSeat?.score ?? 0
  const botScore = botSeat?.score ?? 0

  const result: MatchResult =
    forced ?? (playerScore > botScore ? 'win' : playerScore < botScore ? 'loss' : 'draw')

  try {
    const user = await prisma.user.findUnique({
      where: { id: match.userId },
      select: {
        id: true, level: true, experience: true,
        botElo: true, botPeakElo: true, botMatchesPlayed: true, botMatchesWon: true,
      },
    })
    if (!user) return

    const elo = applyElo(user.botElo, bot.elo, result, user.botMatchesPlayed)

    // How many of today's bot matches already paid. Same UTC day key as every
    // other daily window in the app.
    const dayStart = new Date(`${utcDayKey()}T00:00:00.000Z`)
    const paidToday = await prisma.botMatch.count({
      where: { userId: user.id, paid: true, createdAt: { gte: dayStart } },
    })
    const payout = botPayout(bot.elo, result, paidToday)
    const paid = payout.coins > 0 || payout.xp > 0

    const grant = planGrant(user.id, { level: user.level, experience: user.experience }, {
      coins: payout.coins,
      xp: payout.xp,
    })
    // Past the daily bot cap a match stops feeding the class too.
    const clan = await planClanPoints(user.id, clanPoints.bot(result, paid))

    await prisma.$transaction([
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
      ...grant.ops,
      ...clan.ops,
    ])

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
    })
  } catch {
    // A duplicate matchRef means somebody already settled this match — the
    // unique index doing its job. Anything else is a database problem the
    // player cannot act on, and must not take the room down with it.
  }
}

export async function finishGame(room: RoomData, code: string) {
  // Only players who are actually here earn the crowd bonus. Counting
  // `room.players.size` paid the bonus for seats whose owner had dropped — and
  // once bots exist it would pay a human for playing against fake opponents.
  const humanCount = Math.max(1, connectedPlayerCount(room))
  const crowdMultiplier = xpMultiplierForPlayers(humanCount)
  const xpMult = crowdMultiplier * (1 + calcXpBoost(room.settings.modifiers))
  const coinsMult = 1 + calcCoinsBoost(room.settings.modifiers)
  const sorted = Array.from(room.players.values()).sort((a, b) => b.score - a.score)

  const final: PlayerFinalResult[] = sorted.map((p, i) => {
    const baseCoins = coinsFromScore(p.score)
    const coinsEarned = Math.round(baseCoins * coinsMult)
    const xpEarned = Math.round(xpFromCoins(baseCoins) * xpMult)
    const gemsEarned = gemsFromScore(p.score, room.settings)
    return { username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl ?? null, frameEffect: p.frameEffect ?? null, totalScore: p.score, coinsEarned, gemsEarned, xpEarned, rank: i + 1, xpFromBoost: 0, coinsFromBoost: 0, crowdMultiplier }
  })

  const byUsername = new Map(final.map((entry) => [entry.username, entry]))
  // Seat -> authenticated account. Paying by id rather than by the display
  // username means a seat can only ever credit the account that took it.
  const userIdByUsername = new Map(
    sorted.filter((p) => p.userId !== undefined && !p.bot).map((p) => [p.username, p.userId as number]),
  )

  /* A bot match settles through its own path and pays nothing here.
     Routing it through the versus payout would credit `versusWins`, feed versus
     quest progress and pay a full match's coins for beating a machine — three
     separate ways for the ladder to inflate the things it is supposed to leave
     alone. The podium is still emitted, so the player sees the scores. */
  if (room.botMatch) {
    for (const entry of final) {
      entry.coinsEarned = 0
      entry.gemsEarned = 0
      entry.xpEarned = 0
    }
    await settleBotMatch(room, code)
    io!.to(code).emit('game_finished', final)
    room.players.forEach((p) => {
      p.ready = Boolean(p.bot)
      p.score = 0
      p.hp = 2000
      p.eliminated = false
      p.guess = undefined
    })
    room.currentRound = 0
    room.status = 'lobby'

    /* A rematch is a new match, not a replay of the old one.

       Every bot guess is seeded from `(matchRef, round)`, and the panoramas
       were picked once at `bot_match:start`. Keeping both across play-again
       meant a rematch served the same five panoramas with the bot clicking
       the same five spots, which a player could memorise in two runs. The
       stale `settled` flag also made every rematch silently unrated. */
    room.botMatch.matchRef = randomBytes(16).toString('hex')
    room.botMatch.settled = false
    try {
      room.panoramaIds = await pickRandomPanoramaIds(room.settings.rounds)
    } catch {}
    io!.to(code).emit('room_updated', getRoomState(room))
    return
  }

  // Award economy to authenticated users — parallel to avoid N sequential DB round-trips
  const paidUserIds = new Set<number>()
  const awards = Promise.allSettled(final.map(async (entry) => {
    const seatUserId = userIdByUsername.get(entry.username)
    // No authenticated account behind the seat (a bot), or this account was
    // already paid for this match: nothing to credit.
    if (seatUserId === undefined || paidUserIds.has(seatUserId)) return
    paidUserIds.add(seatUserId)
    const user = await prisma.user.findUnique({
      where: { id: seatUserId },
      select: {
        id: true, level: true, experience: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        ...STREAK_SELECT,
      },
    })
    if (!user) return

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

    const { newLevel, newXP } = handleLevelUp(user.level, user.experience, finalXpEarned)

    // Same window materialization the solo route needs: quest progress only
    // ever updates rows that already exist, so a player who has never opened
    // the season-pass page would earn nothing from a versus match either.
    await ensureQuestWindows(user.id, now)

    // A versus match counts as activity for the daily streak.
    const streakPlan = planStreakTouch(user, now)

    const questUpdates = await buildQuestProgressUpdates(user.id, {
      sessionScore: entry.totalScore,
      newLevel,
      xpEarned: finalXpEarned,
      coinsEarned: finalCoinsEarned,
      gemsEarned: entry.gemsEarned,
      isVersus: true,
      won: entry.rank === 1,
      modifierCount: room.settings.modifiers.length,
    }, now)

    const clan = await planClanPoints(user.id, clanPoints.versus(entry.totalScore, entry.rank === 1, humanCount), now)

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          coins: { increment: finalCoinsEarned },
          gems: { increment: entry.gemsEarned },
          experience: newXP,
          level: newLevel,
          gamesPlayed: { increment: 1 },
          totalScore: { increment: entry.totalScore },
          ...(entry.rank === 1 ? { wins: { increment: 1 }, versusWins: { increment: 1 } } : {}),
          dailyStreak: streakPlan.streak,
          streakLastDay: utcDayKey(now),
          streakBest: Math.max(user.streakBest, streakPlan.streak),
        },
      }),
      prisma.streakDay.createMany({
        data: [{ userId: user.id, day: utcDayKey(now), source: 'versus' }],
        skipDuplicates: true,
      }),
      ...questUpdates,
      ...clan.ops,
    ])
  }))

  // Emit AFTER the awards so the podium shows the numbers that were actually
  // credited. Bounded, because a slow or stuck database must never leave the
  // players staring at nothing — on timeout the podium simply shows the
  // unboosted base, which is what it always used to show.
  await Promise.race([awards, new Promise((resolve) => setTimeout(resolve, 1500))])
  io!.to(code).emit('game_finished', final)
  await awards

  /* Reset room to lobby for play-again — players can start another game without
     re-joining. A bot stays ready for the same reason it never gets unreadied
     anywhere else: it has no socket to ready itself with. Bot matches return
     early above and never reach this, but keeping the rule in one shape means a
     later change to that branch cannot quietly freeze a lobby. */
  room.players.forEach((p) => {
    p.ready = Boolean(p.bot)
    p.score = 0
    p.hp = 2000
    p.eliminated = false
    p.guess = undefined
  })
  room.currentRound = 0
  room.status = 'lobby'

  try {
    room.panoramaIds = await pickRandomPanoramaIds(room.settings.rounds)
  } catch {}

  prisma.room.update({ where: { code }, data: { status: 'waiting', currentPlayers: room.players.size } }).catch(() => {})
  io!.to(code).emit('room_updated', getRoomState(room))
}
