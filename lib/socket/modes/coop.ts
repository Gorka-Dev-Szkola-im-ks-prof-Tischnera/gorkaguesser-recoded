import { randomBytes } from 'crypto'
import { getBot, type BotDefinition } from '@/lib/bots/roster'
import { ggBotAvatar } from '@/lib/ggAssets'
import { COOP_LEVELS, MODE_RULES, sanitizeCoopLevel } from '@/lib/versusModes'
import type { CoopLevel, CoopStanding } from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../types'
import { baseMode, compareStanding, humanSeats, seatCapBlocker } from './shared'
import type { GameMode } from './types'

/**
 * Razem na Węglarza: every person in the room against one Węglarz. Each
 * round the team's average round score stands against his score; the team
 * wins the match when the sum of its averages beats his total.
 *
 * Węglarz sits in the room as an ordinary bot seat (`PlayerState.bot`), so
 * the early-resolve set, the capacity gate and the host handover already
 * treat him right. Unlike a bot match his room is not `room.botMatch`: no
 * rating moves, and the people are paid as in any versus match.
 */

/** The roster Węglarz: his portrait, his voice, and his strength on `hard`. */
const ROSTER_WEGLARZ = getBot('weglarz')

/** Strength per level, as the roster tables them (lib/bots/roster.ts). */
const LEVEL_STATS: Record<CoopLevel, Pick<BotDefinition, 'closeChance' | 'closeScore' | 'farScore' | 'wrongFloorChance' | 'thinkMs'>> = {
  // About wąchała na dyżurze: realised ~300 a round.
  easy: { closeChance: 0.45, closeScore: [380, 490], farScore: [120, 340], wrongFloorChance: 0.08, thinkMs: [3000, 8000] },
  // About wąchała: realised ~355, a solid player's round.
  normal: { closeChance: 0.6, closeScore: [400, 495], farScore: [160, 360], wrongFloorChance: 0.05, thinkMs: [2500, 7000] },
  // The roster Węglarz himself: realised ~463.
  hard: {
    closeChance: ROSTER_WEGLARZ?.closeChance ?? 0.92,
    closeScore: ROSTER_WEGLARZ?.closeScore ?? [455, 500],
    farScore: ROSTER_WEGLARZ?.farScore ?? [280, 430],
    wrongFloorChance: ROSTER_WEGLARZ?.wrongFloorChance ?? 0.01,
    thinkMs: ROSTER_WEGLARZ?.thinkMs ?? [2000, 5500],
  },
}

const FALLBACK_TAUNTS: BotDefinition['taunts'] = { intro: ['Zaczynamy.'], roundGood: ['Tak.'], roundBad: ['Hm.'], win: ['Koniec.'], loss: ['Dobrze.'] }

/** Węglarz at a co-op level. Key `weglarz`, so every client draws his portrait. */
export function coopBotDefinition(level: CoopLevel): BotDefinition {
  const taunts = ROSTER_WEGLARZ?.taunts ?? FALLBACK_TAUNTS
  return {
    key: 'weglarz',
    name: 'Węglarz',
    premise: COOP_LEVELS[level].label,
    avatar: 'weglarz',
    elo: ROSTER_WEGLARZ?.elo ?? 2500,
    ...LEVEL_STATS[level],
    taunts: { ...taunts, intro: ['Wszyscy naraz? Proszę bardzo.', 'Siadajcie.', ...taunts.intro] },
  }
}

/** The bot seat's map key: namespaced like a bot match's, never a socket id. */
export function coopSeatId(code: string): string {
  return `bot:weglarz:${code}`
}

function makeCoopSeat(room: RoomData, level: CoopLevel): PlayerState {
  const bot = coopBotDefinition(level)
  const id = coopSeatId(room.code)
  return {
    socketId: id,
    // '#' is not a legal username, so no payout lookup can ever match it.
    username: '#bot:weglarz',
    displayName: bot.name,
    avatarUrl: ggBotAvatar(bot.avatar),
    frameEffect: null,
    title: bot.premise,
    // A bot has no socket to ready itself with.
    ready: true,
    score: 0,
    hp: room.settings.startHp,
    eliminated: false,
    eliminatedAtRound: null,
    seatToken: randomBytes(24).toString('hex'),
    disconnectedAt: null,
    bot,
  }
}

/**
 * Put the room's Węglarz seat in line with its settings: add him when the
 * mode is `coop`, swap his strength when the level changes, remove him when
 * the room leaves `coop`. Lobby only (create_room, change_settings).
 */
export function syncCoopSeat(room: RoomData): void {
  if (room.botMatch) return
  const entry = Array.from(room.players.entries()).find(([, p]) => p.bot)
  if (!MODE_RULES[room.settings.gamemode].coop) {
    if (entry) room.players.delete(entry[0])
    if (room.coopBot?.guessTimer) clearTimeout(room.coopBot.guessTimer)
    room.coopBot = undefined
    return
  }
  const level = sanitizeCoopLevel(room.settings.coopLevel)
  if (entry) {
    const bot = coopBotDefinition(level)
    entry[1].bot = bot
    entry[1].title = bot.premise
  } else {
    const seat = makeCoopSeat(room, level)
    room.players.set(seat.socketId, seat)
  }
  if (!room.coopBot) room.coopBot = { matchRef: randomBytes(16).toString('hex') }
}

function coopTotals(room: RoomData) {
  if (!room.modeState.coop) room.modeState.coop = { teamTotal: 0, botTotal: 0, roundsWon: 0 }
  return room.modeState.coop
}

function botSeat(room: RoomData): PlayerState | undefined {
  return Array.from(room.players.values()).find((p) => p.bot)
}

/** The match so far, in the shape the results screen and the podium read. */
export function coopStanding(room: RoomData, round?: Pick<CoopStanding, 'teamScore' | 'botScore' | 'roundWinner'>): CoopStanding {
  const t = coopTotals(room)
  const bot = botSeat(room)
  return {
    ...round,
    teamTotal: t.teamTotal,
    botTotal: t.botTotal,
    botName: bot?.displayName ?? 'Węglarz',
    botKey: bot?.bot?.key ?? 'weglarz',
    level: sanitizeCoopLevel(room.settings.coopLevel),
    roundsWon: t.roundsWon,
  }
}

export const coopMode: GameMode = {
  ...baseMode('coop'),
  startBlocker: (room) => {
    const cap = seatCapBlocker(room)
    if (cap) return cap
    if (!botSeat(room)) return 'Węglarz jeszcze nie usiadł. Zmień tryb i wróć.'
    if (humanSeats(room).length < 2) return 'Potrzeba co najmniej dwóch graczy. Węglarz już czeka.'
    return null
  },
  beginMatch: (room) => {
    room.modeState.coop = { teamTotal: 0, botTotal: 0, roundsWon: 0 }
  },
  applyRoundOutcome: (ctx) => {
    const t = coopTotals(ctx.room)
    const people = ctx.active.filter((p) => !p.bot)
    const bot = ctx.active.find((p) => p.bot)
    const teamScore = people.length > 0
      ? Math.round(people.reduce((s, p) => s + (ctx.scored.get(p.username)?.score ?? 0), 0) / people.length)
      : 0
    const botScore = bot ? ctx.scored.get(bot.username)?.score ?? 0 : 0
    t.teamTotal += teamScore
    t.botTotal += botScore
    const roundWinner = teamScore > botScore ? 'team' : teamScore < botScore ? 'bot' : 'draw'
    if (roundWinner === 'team') t.roundsWon++
    for (const p of people) ctx.note(p, { team: 'team' })
    return { gamemode: 'coop', coop: coopStanding(ctx.room, { teamScore, botScore, roundWinner }) }
  },
  // The people by their own totals; Węglarz is never on the podium.
  rank: (a, b) => {
    if (Boolean(a.bot) !== Boolean(b.bot)) return a.bot ? 1 : -1
    return compareStanding(a, b)
  },
  finalOutcome: (room, sorted) => {
    const standing = coopStanding(room)
    const won = standing.teamTotal > standing.botTotal
    const winners = new Set(won ? sorted.filter((p) => !p.bot) : [])
    return {
      winners,
      // Beating a bot together earns the class bonus and the gem bonus, not
      // a versus win or win-quest credit: those count beating people.
      ladderWinners: new Set(),
      summary: {
        gamemode: 'coop',
        winners: Array.from(winners, (p) => p.username),
        coop: { ...standing, won },
      },
    }
  },
  inFinalResults: (p) => !p.bot,
}

/** Mint a new seed for the next match, so a rematch is not a replay. */
export function reseedCoopBot(room: RoomData): void {
  if (room.coopBot) room.coopBot.matchRef = randomBytes(16).toString('hex')
}
