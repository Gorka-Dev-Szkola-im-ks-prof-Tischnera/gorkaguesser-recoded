/**
 * Versus power-ups, server logic without a server: who may use what where,
 * how they are earned, every refusal, parallel uses, the +15 s clock, the
 * shield through the real round engine, and that nothing secret reaches
 * getRoomState. No socket.io (the emits are no-ops with `io` unset), no
 * database (panoramas come from a fixture through panoramaSource).
 *
 *   npx tsx lib/socket/dev/powerUps.ts
 *
 * The socket-level run (real clients, real rooms) is powerUpsHeadless.ts.
 */
import {
  EXTRA_TIME_MS,
  POWER_UP_MAX_HELD,
  type PlayerRoundResult,
  type PowerUpKey,
  type RoomSettings,
} from '@/lib/versusTypes'
import {
  NARROW_MAX_OFFSET,
  NARROW_RADIUS_PX,
  POWER_UP_REFUSALS,
  allowedPowerUps,
  clearViewModifiers,
} from '@/lib/versusPowerUps'
import { panoramaSource, type RoundPanorama } from '../panoramaPool'
import { rooms } from '../roomState'
import { getRoomState } from '../roomView'
import { applyGuess } from '../roundLifecycle'
import { normalizeSettings } from '../modes'
import { scoreRoundCore } from '../modes/engine'
import { check, eq, failureCount, rng, room, seat, settingsFor } from '../modes/dev/fixtures'
import {
  awardPowerUps,
  canStillGuess,
  latestExtendedDeadline,
  markPowerUpUse,
  narrowCircle,
  powerUpSeat,
  resetPowerUpsForMatch,
  selfState,
  spendPowerUp,
} from '../powerUps'
import type { PlayerState, RoomData } from '../types'

const PANO: RoundPanorama = { id: 77, building: 'WF-1', x: 1000, y: 1000, floor: 3, validFloors: '[]' }
panoramaSource.load = async (id) => (id === PANO.id ? PANO : null)

function on(extra: Partial<RoomSettings> = {}, gamemode: RoomSettings['gamemode'] = 'standard'): RoomSettings {
  return settingsFor(gamemode, { powerUps: true, ...extra })
}

/** A live round 1 of a fresh match, registered in `rooms` like the server's. */
function liveRoom(settings: RoomSettings, names: string[]): RoomData {
  const r = room(settings, names.map((n, i) => seat(n, { userId: 100 + i })))
  r.code = `PU${Math.floor(Math.random() * 1e6)}`
  resetPowerUpsForMatch(r)
  r.currentRound = 1
  r.status = 'playing'
  r.currentPanoramaId = PANO.id
  r.roundStartedAt = Date.now()
  r.roundEndsAt = Date.now() + 60_000
  rooms.set(r.code, r)
  return r
}

function p(r: RoomData, name: string): PlayerState {
  const found = Array.from(r.players.values()).find((s) => s.username === name)
  if (!found) throw new Error(`no seat ${name}`)
  return found
}

function rowsFor(r: RoomData, scores: Record<string, number>): PlayerRoundResult[] {
  return Array.from(r.players.values()).map((s) => ({
    username: s.username, displayName: s.username, score: scores[s.username] ?? 0, distance: null,
    wrongFloor: false, totalScore: s.score, hp: s.hp, eliminated: s.eliminated,
  }))
}

/** Score a round the way resolveRound does: the totals move, then earning. */
function earn(r: RoomData, scores: Record<string, number>, gameOver = false, rand: () => number = Math.random) {
  for (const s of r.players.values()) s.score += scores[s.username] ?? 0
  return awardPowerUps(r, rowsFor(r, scores), gameOver, rand)
}

async function main(): Promise<void> {
  /* ── Where each one is allowed ─────────────────────────────────────── */
  console.log('- allowed per mode and settings')
  eq(allowedPowerUps(settingsFor('standard')), [], 'absent switch: none')
  eq(allowedPowerUps(on({ powerUps: false })), [], 'switch off: none')
  eq(allowedPowerUps(on()), ['extra_time', 'floor_hint', 'narrow'], 'Klasyk, 60 s, no modifiers')
  eq(allowedPowerUps(on({ timePerRound: 0 })), ['floor_hint', 'narrow'], 'no time limit: no +15 s')
  eq(allowedPowerUps(on({ timePerRound: 20 }, 'blitz')), ['floor_hint', 'narrow'], 'Blitz: no +15 s')
  eq(allowedPowerUps(on({}, 'health_loss')), ['extra_time', 'floor_hint', 'narrow', 'shield'], 'Utrata HP: Tarcza')
  eq(allowedPowerUps(on({}, 'duel')), ['extra_time', 'floor_hint', 'narrow', 'shield'], 'Pojedynek: Tarcza')
  eq(allowedPowerUps(on({ modifiers: ['tighter_guess'] })), ['extra_time', 'floor_hint', 'narrow'], 'Precyzja alone: no Czysty obraz')
  eq(allowedPowerUps(on({ modifiers: ['grayscale'] })), ['extra_time', 'floor_hint', 'narrow', 'clear_view'], 'a visual modifier: Czysty obraz')
  eq(clearViewModifiers(['grayscale', 'tighter_guess', 'mirror']), ['tighter_guess'], 'Czysty obraz keeps Precyzja')
  for (const g of ['sudden_death', 'best_score', 'class_teams', 'coop'] as const) {
    eq(allowedPowerUps(on({}, g)), ['extra_time', 'floor_hint', 'narrow'], `${g}: the base three`)
  }
  eq(normalizeSettings(on({}, 'duel'), { botMatch: true }).powerUps, false, 'a bot match never has them')
  eq(normalizeSettings(on(), { botMatch: false }).powerUps, true, 'a room keeps its switch')
  eq('powerUps' in normalizeSettings(settingsFor('standard')), false, 'normalize adds nothing to an old room')

  /* ── Earning ───────────────────────────────────────────────────────── */
  console.log('- earning')
  {
    const r = liveRoom(on(), ['a', 'b', 'c'])
    let g = earn(r, { a: 400, b: 299, c: 350 })
    eq(g.map((x) => [x.player.username, x.reason]), [['a', 'great_round']], '400+ earns at once, 350 starts a streak')
    g = earn(r, { a: 100, b: 300, c: 300 })
    eq(g.map((x) => [x.player.username, x.reason]), [['c', 'streak']], 'two rounds at 300+ earn')
    eq(powerUpSeat(p(r, 'c')).streak, 0, 'the streak that paid is spent')
    eq(powerUpSeat(p(r, 'b')).streak, 1, 'b is one round into a streak')
  }
  {
    const r = liveRoom(on(), ['a', 'b', 'c'])
    eq(earn(r, { a: 200, b: 150, c: 10 }).length, 0, 'one last place banks a charge')
    eq(powerUpSeat(p(r, 'c')).comeback, 1, 'c has one charge')
    const g = earn(r, { a: 200, b: 150, c: 10 })
    eq(g.map((x) => [x.player.username, x.reason]), [['c', 'comeback']], 'the second last place pays')
    eq(powerUpSeat(p(r, 'c')).comeback, 0, 'the charge is spent')
  }
  {
    const r = liveRoom(on(), ['a', 'b'])
    // A tie at the bottom is nobody's last place.
    earn(r, { a: 100, b: 100 })
    earn(r, { a: 100, b: 100 })
    eq([powerUpSeat(p(r, 'a')).comeback, powerUpSeat(p(r, 'b')).comeback], [0, 0], 'a tie banks no charge')
  }
  {
    const r = liveRoom(on(), ['a', 'b'])
    powerUpSeat(p(r, 'a')).held = ['floor_hint', 'narrow']
    eq(earn(r, { a: 500, b: 0 }).length, 0, 'a full tray earns nothing')
    eq(powerUpSeat(p(r, 'a')).held.length, POWER_UP_MAX_HELD, 'still two')
    eq(powerUpSeat(p(r, 'a')).streak, 0, 'and the round that would have paid is spent')
    eq(earn(r, { a: 500, b: 0 }, true).length, 0, 'nothing off the last round')
  }
  {
    const r = liveRoom(on(), ['a', 'b'])
    p(r, 'b').powerUpsEnabled = false
    eq(earn(r, { a: 0, b: 500 }).length, 0, 'an account that opted out earns nothing')
    eq(selfState(r, p(r, 'b')).off, 'opted_out', 'and is told why')
    eq(selfState(r, p(r, 'b')).held, [], 'with an empty tray')
  }
  {
    const r = liveRoom(on(), ['a', 'b'])
    r.kind = 'bot'
    eq(earn(r, { a: 500, b: 500 }).length, 0, 'a bot room earns nothing')
    const r2 = liveRoom(on(), ['a', 'bot'])
    p(r2, 'bot').bot = { key: 'x' } as PlayerState['bot']
    eq(earn(r2, { a: 0, bot: 500 }).map((x) => x.player.username), [], 'a bot seat earns nothing')
  }
  {
    // Something not already held, when there is a choice.
    const rand = rng(7)
    let fresh = true
    for (let i = 0; i < 60; i++) {
      const r = liveRoom(on(), ['a', 'b'])
      powerUpSeat(p(r, 'a')).held = ['floor_hint']
      const g = earn(r, { a: 500, b: 0 }, false, rand)
      if (g[0]?.key === 'floor_hint') fresh = false
      rooms.delete(r.code)
    }
    check(fresh, 'a grant prefers a power-up the seat does not hold')
  }

  /* ── Using one: refusals ───────────────────────────────────────────── */
  console.log('- using: refusals')
  {
    const r = liveRoom(on(), ['a', 'b'])
    const a = p(r, 'a')
    let res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.notHeld, 'not held')
    res = await spendPowerUp(r, r.code, a, 'teleport')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.notHeld, 'an unknown key')
    powerUpSeat(a).held = ['shield']
    res = await spendPowerUp(r, r.code, a, 'shield')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.notAllowed, 'Tarcza outside the HP modes')
    eq(powerUpSeat(a).held, ['shield'], 'a refusal keeps the slot')
    r.settings = { ...r.settings, powerUps: false }
    powerUpSeat(a).held = ['floor_hint']
    res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.off, 'room switched off')
    r.settings = { ...r.settings, powerUps: true }
    a.powerUpsEnabled = false
    res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.optedOut, 'account switched off')
    a.powerUpsEnabled = true
    r.status = 'results'
    res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.notPlaying, 'between rounds')
    r.status = 'playing'
    a.guess = { x: 1, y: 1, floor: 1, building: 'WF-1', submittedAt: Date.now() }
    res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.guessed, 'after the guess')
    a.guess = undefined
    r.roundEndsAt = Date.now() - 10
    res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.timeUp, 'after the clock')
    r.roundEndsAt = Date.now() + 60_000
    a.eliminated = true
    res = await spendPowerUp(r, r.code, a, 'floor_hint')
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.eliminated, 'knocked out')
    a.eliminated = false
    rooms.delete(r.code)
  }

  /* ── Using one: effects ────────────────────────────────────────────── */
  console.log('- using: effects')
  {
    const r = liveRoom(on(), ['a', 'b'])
    const a = p(r, 'a')
    powerUpSeat(a).held = ['floor_hint', 'narrow']
    const res = await spendPowerUp(r, r.code, a, 'floor_hint')
    check(res.ok, 'floor hint ok')
    eq(res.state?.hint, { kind: 'floor', building: PANO.building, floor: PANO.floor }, 'the true floor, to its owner')
    eq(res.state?.usedThisRound, 'floor_hint', 'marked used this round')
    eq(res.state?.held, ['narrow'], 'the other slot stays')
    const again = await spendPowerUp(r, r.code, a, 'narrow')
    eq(again.ok ? 'ok' : again.error, POWER_UP_REFUSALS.usedThisRound, 'one per round')
    rooms.delete(r.code)
  }
  {
    // Two uses in flight on one seat: exactly one lands.
    const r = liveRoom(on(), ['a', 'b'])
    const a = p(r, 'a')
    powerUpSeat(a).held = ['floor_hint', 'narrow']
    const [x, y] = await Promise.all([spendPowerUp(r, r.code, a, 'floor_hint'), spendPowerUp(r, r.code, a, 'narrow')])
    eq([x.ok, y.ok].filter(Boolean).length, 1, 'parallel uses: one wins')
    eq(powerUpSeat(a).held.length, 1, 'and only one slot is spent')
    rooms.delete(r.code)
  }
  {
    // The round ends while the panorama is read: the power-up comes back.
    const r = liveRoom(on(), ['a', 'b'])
    const a = p(r, 'a')
    powerUpSeat(a).held = ['narrow']
    const pending = spendPowerUp(r, r.code, a, 'narrow')
    r.status = 'results'
    const res = await pending
    eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.notPlaying, 'refused once the round is over')
    eq(powerUpSeat(a).held, ['narrow'], 'and given back')
    eq(powerUpSeat(a).usedRound, null, 'the round is not spent')
    rooms.delete(r.code)
  }
  {
    const r = liveRoom(on(), ['a', 'b'])
    const a = p(r, 'a')
    powerUpSeat(a).held = ['extra_time']
    const ends = r.roundEndsAt!
    const res = await spendPowerUp(r, r.code, a, 'extra_time')
    check(res.ok, '+15 s ok')
    eq(a.deadlineAt, ends + EXTRA_TIME_MS, 'own deadline 15 s past the room clock')
    eq(res.state?.deadlineAt, ends + EXTRA_TIME_MS, 'and the owner is told')
    // Past the room's clock, inside the extension.
    const late = ends + 5000
    eq([canStillGuess(r, a, late), canStillGuess(r, p(r, 'b'), late)], [true, false], 'only the +15 s seat may still guess')
    eq(latestExtendedDeadline(r, late), ends + EXTRA_TIME_MS, 'the round waits for it')
    eq(latestExtendedDeadline(r, ends + EXTRA_TIME_MS + 1), null, 'and not past it')
    p(r, 'a').guess = { x: 1, y: 1, floor: 1, building: 'WF-1', submittedAt: late }
    eq(latestExtendedDeadline(r, late), null, 'nor once it has guessed')
    rooms.delete(r.code)
  }
  {
    // applyGuess refuses a late guess and accepts one inside the extension.
    const r = liveRoom(on(), ['a', 'b', 'c'])
    r.roundEndsAt = Date.now() - 1000
    for (const n of ['a', 'b']) {
      const s = p(r, n)
      powerUpSeat(s).extraMs = EXTRA_TIME_MS
      s.deadlineAt = r.roundEndsAt + EXTRA_TIME_MS
    }
    eq(await applyGuess(r, r.code, p(r, 'c'), 500, 500, 1, 'WF-1'), false, 'a guess past the room clock is refused')
    eq(p(r, 'c').guess, undefined, 'and not recorded')
    // a guesses inside its extension; b still can, so the round stays open.
    eq(await applyGuess(r, r.code, p(r, 'a'), 500, 500, 1, 'WF-1'), true, 'a +15 s guess counts')
    eq(r.status, 'playing', 'the round waits for the other +15 s seat')
    rooms.delete(r.code)
  }
  {
    // Zawężenie: the answer is always inside, wherever it is.
    const rand = rng(42)
    let inside = true
    let offset = true
    let onPlan = true
    for (let i = 0; i < 4000; i++) {
      const ans = { building: PANO.building, x: Math.round(rand() * 2000), y: Math.round(rand() * 2000) }
      if (i < 4) Object.assign(ans, [{ x: 0, y: 0 }, { x: 2000, y: 2000 }, { x: 0, y: 2000 }, { x: 2000, y: 0 }][i])
      const h = narrowCircle(ans, rand)
      if (h.kind !== 'circle') throw new Error('not a circle')
      const d = Math.hypot(h.x - ans.x, h.y - ans.y)
      if (d > h.r) inside = false
      if (d > NARROW_MAX_OFFSET * NARROW_RADIUS_PX + 1) offset = false
      if (h.x < 0 || h.y < 0 || h.x > 2000 || h.y > 2000) onPlan = false
    }
    check(inside, 'Zawężenie: the circle always holds the answer')
    check(offset, 'Zawężenie: the centre is never more than 80% of the radius off')
    check(onPlan, 'Zawężenie: the centre is on the plan')
    const centred = narrowCircle(PANO, () => 0.999)
    check(centred.kind === 'circle' && Math.hypot(centred.x - 1000, centred.y - 1000) > 100, 'Zawężenie: the answer is not simply the middle')
  }

  /* ── Tarcza through the round engine ───────────────────────────────── */
  console.log('- Tarcza in Utrata HP and Pojedynek')
  {
    const r = liveRoom(on({ startHp: 300 }, 'health_loss'), ['a', 'b'])
    for (const s of r.players.values()) s.hp = 300
    const a = p(r, 'a')
    powerUpSeat(a).held = ['shield']
    a.guess = { x: PANO.x + 900, y: PANO.y, floor: PANO.floor, building: PANO.building, submittedAt: 0 }
    const res = await spendPowerUp(r, r.code, a, 'shield')
    check(res.ok, 'Tarcza goes up after the guess')
    eq(res.state?.shieldArmed, true, 'armed')
    p(r, 'b').guess = { x: PANO.x + 900, y: PANO.y, floor: PANO.floor, building: PANO.building, submittedAt: 0 }
    const out = scoreRoundCore(r, 1, PANO, [])
    const rowA = out.results.find((x) => x.username === 'a')!
    const rowB = out.results.find((x) => x.username === 'b')!
    eq([rowA.hp, rowA.hpLost, rowA.eliminated], [300, undefined, false], 'the shielded seat keeps its HP')
    eq([rowB.hp, rowB.hpLost, rowB.eliminated], [50, 250, false], 'the other one pays')
    eq(out.shielded.map((s) => [s.player.username, s.blocked]), [['a', 250]], 'the block is reported to the server')
    eq(powerUpSeat(a).shieldArmed, false, 'and the shield is spent')
    markPowerUpUse(r, 1, out.results)
    eq(out.results.filter((x) => x.usedPowerUp).map((x) => x.username), ['a'], 'the round marks who used one')
    rooms.delete(r.code)
  }
  {
    const r = liveRoom(on({ startHp: 1000, maxPlayers: 2 }, 'duel'), ['a', 'b'])
    for (const s of r.players.values()) s.hp = 1000
    powerUpSeat(p(r, 'b')).shieldArmed = true
    p(r, 'a').guess = { x: PANO.x, y: PANO.y, floor: PANO.floor, building: PANO.building, submittedAt: 0 }
    p(r, 'b').guess = { x: PANO.x + 300, y: PANO.y, floor: PANO.floor, building: PANO.building, submittedAt: 0 }
    const out = scoreRoundCore(r, 1, PANO, [])
    const d = out.info.duel!
    eq([d.loser, d.damage, d.diff > 0], ['b', 0, true], 'the duel hit lands on the shield')
    eq(p(r, 'b').hp, 1000, 'HP untouched')
    eq(out.shielded.map((s) => [s.player.username, s.blocked]), [['b', d.diff]], 'blocked the whole hit')
    // The next hit is not blocked.
    p(r, 'a').guess = { x: PANO.x, y: PANO.y, floor: PANO.floor, building: PANO.building, submittedAt: 0 }
    p(r, 'b').guess = { x: PANO.x + 300, y: PANO.y, floor: PANO.floor, building: PANO.building, submittedAt: 0 }
    const out2 = scoreRoundCore(r, 2, PANO, [])
    eq([out2.info.duel!.damage > 0, out2.shielded.length], [true, 0], 'one hit only')
    rooms.delete(r.code)
  }

  /* ── Nothing secret in the room state ──────────────────────────────── */
  console.log('- getRoomState strips every secret')
  {
    const r = liveRoom(on({}, 'health_loss'), ['a', 'b'])
    const a = p(r, 'a')
    a.powerUpsEnabled = true
    const seatA = powerUpSeat(a)
    seatA.held = ['shield', 'narrow'] as PowerUpKey[]
    await spendPowerUp(r, r.code, a, 'narrow')
    seatA.shieldArmed = true
    a.deadlineAt = Date.now() + 70_000
    const json = JSON.stringify(getRoomState(r))
    for (const secret of ['"held"', 'shieldArmed', 'deadlineAt', 'powerUpsEnabled', '"hint"', '"circle"', 'usedKey', 'streak', 'comeback', 'extraMs', 'clearViewRound']) {
      check(!json.includes(secret), `room state does not carry ${secret}`)
    }
    const players = getRoomState(r).players
    eq(players.map((x) => [x.username, x.usedPowerUp ?? false]), [['a', true], ['b', false]], 'only the marker goes out')
    r.status = 'lobby'
    eq(getRoomState(r).players.some((x) => x.usedPowerUp), false, 'no marker in the lobby')
    rooms.delete(r.code)
  }

  const failures = failureCount()
  console.log(failures === 0 ? 'powerUps: OK' : `powerUps: ${failures} FAILED`)
  process.exit(failures === 0 ? 0 : 1)
}

void main()
