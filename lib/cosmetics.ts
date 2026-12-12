import { prisma } from '@/lib/prisma'
import { NO_COSMETICS, type PlayerCard, type PlayerCosmetics } from '@/lib/playerCosmetics'

export type { PlayerCard, PlayerCosmetics, PlayerTitle, PlayerChipData } from '@/lib/playerCosmetics'
export { NO_COSMETICS, cosmeticsFromSeat, seatCosmetics } from '@/lib/playerCosmetics'

/*
 * The one place that turns "these players" into "what they are wearing".
 *
 * Every surface that shows a player (ranking, versus, chat, friends, search,
 * classes, notifications, gifts, referrals, puzzle board, HUD, profile) used
 * to resolve the equipped slots on its own, each with its own subset: the
 * leaderboard had frame, font and title, the socket had frame and title as a
 * bare string, most lists had nothing. This file answers all of them.
 *
 * One SQL statement per call: the User rows LEFT JOINed to ShopItem once per
 * slot, so a page of 50 players is one round trip on a pool of three. The
 * equipped columns have no foreign keys, which is why this is a join in SQL
 * and not a Prisma include.
 *
 * Results are cached per user for CACHE_MS. The cache lives on globalThis so
 * the Next route bundles and the socket server (one Node process, separate
 * module instances) share it, and invalidateCosmetics() from an equip route
 * also clears what the socket server would hand out next.
 *
 * Server only (Prisma). Client code imports the types from
 * lib/playerCosmetics.ts.
 */

const CACHE_MS = 20_000
const CACHE_MAX = 4000
/** A guard against a caller passing a whole table: chunks of this many ids. */
const CHUNK = 500

interface Row {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  level: number
  frameEffect: string | null
  titleName: string | null
  titleIcon: string | null
  titleEffect: string | null
  nameEffect: string | null
  fontName: string | null
  pinEffect: string | null
  themeName: string | null
}

interface CacheEntry { at: number; card: PlayerCard }

const store = globalThis as unknown as { __ggCosmeticsCache?: Map<number, CacheEntry> }
function cache(): Map<number, CacheEntry> {
  if (!store.__ggCosmeticsCache) store.__ggCosmeticsCache = new Map()
  return store.__ggCosmeticsCache
}

function remember(card: PlayerCard, now: number) {
  const c = cache()
  // Re-insert so the Map's order stays oldest-first for eviction.
  c.delete(card.id)
  c.set(card.id, { at: now, card })
  if (c.size > CACHE_MAX) {
    const drop = c.size - CACHE_MAX
    let i = 0
    for (const key of c.keys()) {
      if (i++ >= drop) break
      c.delete(key)
    }
  }
}

function toCard(r: Row): PlayerCard {
  const cosmetics: PlayerCosmetics = {
    frameEffect: r.frameEffect ?? null,
    title: r.titleName ? { name: r.titleName, icon: r.titleIcon ?? null, effect: r.titleEffect ?? null } : null,
    nameEffect: r.nameEffect ?? null,
    fontName: r.fontName ?? null,
    pinEffect: r.pinEffect ?? null,
    themeName: r.themeName ?? null,
  }
  return {
    id: r.id,
    username: r.username,
    displayName: r.displayName || r.username,
    avatarUrl: r.avatarUrl ?? null,
    level: r.level,
    cosmetics,
  }
}

/* The SELECT list and joins are spelled out twice (by id, by username)
   because a tagged $queryRaw template cannot take a column name as a value. */

async function queryByIds(ids: number[]): Promise<Row[]> {
  return prisma.$queryRaw<Row[]>`
    SELECT u.id, u.username, u."displayName", u."avatarUrl", u.level,
           f."frameEffect" AS "frameEffect",
           t.name AS "titleName", t.icon AS "titleIcon", t."titleEffect" AS "titleEffect",
           n."nameEffect" AS "nameEffect",
           fo.name AS "fontName",
           p."pinEffect" AS "pinEffect",
           th.name AS "themeName"
      FROM "User" u
      LEFT JOIN "ShopItem" f  ON f.id  = u."equippedFrameId"
      LEFT JOIN "ShopItem" t  ON t.id  = u."equippedTitleId"
      LEFT JOIN "ShopItem" n  ON n.id  = u."equippedNameStyleId"
      LEFT JOIN "ShopItem" fo ON fo.id = u."equippedFontId"
      LEFT JOIN "ShopItem" p  ON p.id  = u."equippedPinId"
      LEFT JOIN "ShopItem" th ON th.id = u."equippedThemeId"
     WHERE u.id = ANY(${ids}::int[])`
}

async function queryByUsernames(names: string[]): Promise<Row[]> {
  return prisma.$queryRaw<Row[]>`
    SELECT u.id, u.username, u."displayName", u."avatarUrl", u.level,
           f."frameEffect" AS "frameEffect",
           t.name AS "titleName", t.icon AS "titleIcon", t."titleEffect" AS "titleEffect",
           n."nameEffect" AS "nameEffect",
           fo.name AS "fontName",
           p."pinEffect" AS "pinEffect",
           th.name AS "themeName"
      FROM "User" u
      LEFT JOIN "ShopItem" f  ON f.id  = u."equippedFrameId"
      LEFT JOIN "ShopItem" t  ON t.id  = u."equippedTitleId"
      LEFT JOIN "ShopItem" n  ON n.id  = u."equippedNameStyleId"
      LEFT JOIN "ShopItem" fo ON fo.id = u."equippedFontId"
      LEFT JOIN "ShopItem" p  ON p.id  = u."equippedPinId"
      LEFT JOIN "ShopItem" th ON th.id = u."equippedThemeId"
     WHERE u.username = ANY(${names}::text[])`
}

function uniqueIds(userIds: Iterable<number | null | undefined>): number[] {
  const out = new Set<number>()
  for (const id of userIds) if (typeof id === 'number' && Number.isInteger(id) && id > 0) out.add(id)
  return [...out]
}

/**
 * Identity plus cosmetics for every id, keyed by user id. Missing or deleted
 * accounts are simply absent from the map. Never throws: on a database error
 * it logs and returns what the cache had, so a list still renders, bare.
 */
export async function loadPlayerCards(
  userIds: Iterable<number | null | undefined>,
): Promise<Map<number, PlayerCard>> {
  const ids = uniqueIds(userIds)
  const out = new Map<number, PlayerCard>()
  if (ids.length === 0) return out

  const now = Date.now()
  const c = cache()
  const missing: number[] = []
  for (const id of ids) {
    const hit = c.get(id)
    if (hit && now - hit.at < CACHE_MS) out.set(id, hit.card)
    else missing.push(id)
  }
  if (missing.length === 0) return out

  try {
    for (let i = 0; i < missing.length; i += CHUNK) {
      const rows = await queryByIds(missing.slice(i, i + CHUNK))
      for (const r of rows) {
        const card = toCard(r)
        remember(card, now)
        out.set(card.id, card)
      }
    }
  } catch (e) {
    console.error('[loadPlayerCards] failed', e)
    // A stale entry beats a bare chip while the database hiccups.
    for (const id of missing) {
      const stale = c.get(id)
      if (stale && !out.has(id)) out.set(id, stale.card)
    }
  }
  return out
}

/** Cosmetics only, keyed by user id. An id with no account maps to nothing. */
export async function loadCosmetics(
  userIds: Iterable<number | null | undefined>,
): Promise<Map<number, PlayerCosmetics>> {
  const cards = await loadPlayerCards(userIds)
  const out = new Map<number, PlayerCosmetics>()
  for (const [id, card] of cards) out.set(id, card.cosmetics)
  return out
}

/** The same, by username (the socket server knows seats by username). */
export async function loadPlayerCardsByUsername(
  usernames: Iterable<string | null | undefined>,
): Promise<Map<string, PlayerCard>> {
  const names = [...new Set([...usernames].filter((n): n is string => typeof n === 'string' && n.length > 0))]
  const out = new Map<string, PlayerCard>()
  if (names.length === 0) return out

  // The cache is keyed by id; a username hit is a linear scan, which is
  // fine at CACHE_MAX and saves a round trip for every chat seat refresh.
  const now = Date.now()
  const byName = new Map<string, CacheEntry>()
  for (const entry of cache().values()) byName.set(entry.card.username, entry)
  const missing: string[] = []
  for (const name of names) {
    const hit = byName.get(name)
    if (hit && now - hit.at < CACHE_MS) out.set(name, hit.card)
    else missing.push(name)
  }
  if (missing.length === 0) return out

  try {
    for (let i = 0; i < missing.length; i += CHUNK) {
      const rows = await queryByUsernames(missing.slice(i, i + CHUNK))
      for (const r of rows) {
        const card = toCard(r)
        remember(card, now)
        out.set(card.username, card)
      }
    }
  } catch (e) {
    console.error('[loadPlayerCardsByUsername] failed', e)
    for (const name of missing) {
      const stale = byName.get(name)
      if (stale && !out.has(name)) out.set(name, stale.card)
    }
  }
  return out
}

/**
 * Add `cosmetics` to each row of a list that already has the identity
 * (`id` is the user id). Rows whose account is gone get NO_COSMETICS.
 */
export async function withCosmetics<T extends { id: number }>(
  rows: T[],
): Promise<(T & { cosmetics: PlayerCosmetics })[]> {
  const map = await loadCosmetics(rows.map((r) => r.id))
  return rows.map((r) => ({ ...r, cosmetics: map.get(r.id) ?? NO_COSMETICS }))
}

/**
 * Forget what is cached for a player (or everyone, with no id). Call it after
 * anything that changes what loadPlayerCards returns for them: equip,
 * unequip, a new avatar, a new display name.
 */
export function invalidateCosmetics(userId?: number | null): void {
  if (userId == null) cache().clear()
  else cache().delete(userId)
}
