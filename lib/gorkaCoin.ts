import { z } from 'zod'
import type { CoinSettings, Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import { earned, spendEarned, type Balance } from '@/lib/spend'
import {
  COIN_PICKUPS,
  COIN_PRICE,
  type AdminCoins,
  type CoinBalance,
  type CoinOffer,
  type CoinPickup,
  type CoinSettingsInput,
  type CoinSource,
  type CoinStatus,
  type MyCoinOrder,
} from '@/lib/apiTypes'

/**
 * The GorkaCoin: a real coin, 100 pieces, handed over at school.
 *
 * Where the 100 are. `CoinSettings` shares out what is still free between three
 * parts: `shopLeft` (for sale), `rankLeft` (first place of a month) and
 * `otherLeft` (contests, help). Every order that is not cancelled holds one
 * more, whether it waits or is in somebody's hands. What is in none of these is
 * the reserve the admin panel shows. So an order takes a coin out of its part,
 * a cancelled one puts it back into the same part, and the three parts can
 * never be set to more than what no order holds.
 *
 * Every write locks the `CoinSettings` row first (`lockPool`). There are a
 * hundred coins and a handful of orders a day, so doing them strictly one after
 * another costs nothing, and the checks that follow are true until the commit:
 * the last coin is sold once, nobody gets a second one, a number is given out
 * once. The conditions in the writes and the unique indexes stay as the guard
 * for code that forgets the lock.
 *
 * Only what was earned by playing pays for it (`spendEarned`): it is a real
 * thing, and watching ads must not buy one.
 *
 * Contact data (Discord, Instagram) goes to the player who wrote it and to the
 * admin who hands the coin over. Never log it and never put it into a
 * notification.
 *
 * Accounts are removed by hand in the database, and their orders go with them.
 * Their coins then turn up in the reserve. One that was already handed over is
 * gone all the same, so leave that one there and do not use its number again.
 * One that was still waiting goes back where it came from with this, before the
 * DELETE:
 *
 *   UPDATE "CoinSettings" SET
 *     "shopLeft"  = "shopLeft"  + (SELECT count(*) FROM "CoinOrder" WHERE "userId" = X AND "status" = 'new' AND "source" = 'shop'),
 *     "rankLeft"  = "rankLeft"  + (SELECT count(*) FROM "CoinOrder" WHERE "userId" = X AND "status" = 'new' AND "source" = 'ranking'),
 *     "otherLeft" = "otherLeft" + (SELECT count(*) FROM "CoinOrder" WHERE "userId" = X AND "status" = 'new' AND "source" NOT IN ('shop', 'ranking'));
 *
 * No 'server-only' import: lib/monthly.ts gives prizes from here, and the
 * socket server may load that.
 */

/* ---------------------------------------------------------------- the contact */

/** A handle without its "@": empty, or exactly what the pattern allows. */
function handle(pattern: RegExp, error: string) {
  return z
    .string({ error })
    .max(100, { error })
    .transform((typed) => typed.trim().replace(/^@/, ''))
    .refine((name) => name === '' || pattern.test(name), { error })
    .default('')
}

const DISCORD = /^(?:[a-z0-9._]{2,32}|[a-z0-9._]{2,32}#\d{4})$/i
const INSTAGRAM = /^[a-z0-9._]{1,30}$/i

const contactFields = {
  discord: handle(DISCORD, 'Nick na Discordzie ma od 2 do 32 znaków: litery bez ogonków, cyfry, kropki i podkreślniki.'),
  instagram: handle(INSTAGRAM, 'Nick na Instagramie ma do 30 znaków: litery bez ogonków, cyfry, kropki i podkreślniki.'),
  pickup: z.enum(COIN_PICKUPS, { error: 'Wybierz, kiedy najłatwiej Cię złapać.' }),
}

export interface CoinContact {
  discord: string
  instagram: string
  pickup: CoinPickup
}

const NOT_A_FORM = { error: 'Nieprawidłowe dane.' }
const reachable = (contact: CoinContact) => contact.discord !== '' || contact.instagram !== ''
const UNREACHABLE = { error: 'Wpisz Discorda albo Instagrama, inaczej Cię nie znajdziemy.' }

const WRONG_ID = { error: 'Nie ma takiego zamówienia.' }
const orderId = z.int32(WRONG_ID).min(1, WRONG_ID)

/** The body of POST /api/coin/order. */
export const coinOrderSchema = z.object(contactFields, NOT_A_FORM).refine(reachable, UNREACHABLE)
/** The body of PATCH /api/coin/order. */
export const coinContactSchema = z.object({ ...contactFields, id: orderId }, NOT_A_FORM).refine(reachable, UNREACHABLE)
/** The body of POST /api/coin/cancel. */
export const coinCancelSchema = z.object({ id: orderId }, NOT_A_FORM)

/** The handles on the profile are free text. Only one that would be accepted here is worth starting the form with. */
function profileContact(user: { discord: string; instagram: string }): { discord: string; instagram: string } {
  const usable = (typed: string, pattern: RegExp) => {
    const name = typed.trim().replace(/^@/, '')
    return pattern.test(name) ? name : ''
  }
  return { discord: usable(user.discord, DISCORD), instagram: usable(user.instagram, INSTAGRAM) }
}

/* ---------------------------------------------------------------- the pool */

type Pool = 'shopLeft' | 'rankLeft' | 'otherLeft'

/** The part a coin comes from, and goes back to. */
function poolOf(source: string): Pool {
  if (source === 'shop') return 'shopLeft'
  return source === 'ranking' ? 'rankLeft' : 'otherLeft'
}

/** The settings, locked until the transaction ends: one change of coins at a time. Null only in a database without the row. */
async function lockPool(tx: Prisma.TransactionClient): Promise<CoinSettings | null> {
  const rows = await tx.$queryRaw<CoinSettings[]>`SELECT * FROM "CoinSettings" WHERE "id" = 1 FOR UPDATE`
  return rows[0] ?? null
}

const HOLDS_A_COIN = { status: { not: 'cancelled' } } as const

/** Does this player already have what they may have: any coin while it is one per person, else only a bought one. */
async function hasTheirs(tx: Prisma.TransactionClient, userId: number, onePerPerson: boolean): Promise<boolean> {
  const order = await tx.coinOrder.findFirst({
    where: { userId, ...HOLDS_A_COIN, ...(onePerPerson ? {} : { source: 'shop' }) },
    select: { id: true },
  })
  return order !== null
}

/* ---------------------------------------------------------------- answers */

/** A refusal is ready for the route: its status and the sentence for whoever asked. */
export interface CoinRefusal {
  ok: false
  status: number
  error: string
}
export type CoinResult = { ok: true } | CoinRefusal
const refuse = (status: number, error: string): CoinRefusal => ({ ok: false, status, error })

const NO_ORDER = refuse(404, 'Nie ma takiego zamówienia.')
const CLOSED = refuse(409, 'To zamówienie jest już zamknięte. Odśwież stronę.')
const HAS_ONE = refuse(409, 'Masz już swoją monetę albo czeka na odbiór. Jedna na osobę.')
const NO_SETTINGS = refuse(500, 'W bazie nie ma ustawień monety.')

const number = (n: number) => n.toLocaleString('pl-PL', { useGrouping: 'always' })

/** "10 000 monet i 1 000 gemów", only what is not zero. */
function amount({ coins, gems }: Balance): string {
  return [
    coins > 0 ? `${number(coins)} ${coins === 1 ? 'monety' : 'monet'}` : '',
    gems > 0 ? `${number(gems)} ${gems === 1 ? 'gema' : 'gemów'}` : '',
  ].filter(Boolean).join(' i ')
}

type OrderRow = {
  id: number
  source: string
  status: string
  serial: number | null
  discord: string
  instagram: string
  pickup: string
  createdAt: Date
  closedAt: Date | null
}

const ORDER_SELECT = {
  id: true, source: true, status: true, serial: true, discord: true, instagram: true, pickup: true, createdAt: true, closedAt: true,
} as const

/** The CHECK constraint on the table keeps the three words inside their lists. */
function orderJson(row: OrderRow): MyCoinOrder {
  return {
    id: row.id,
    source: row.source as CoinSource,
    status: row.status as CoinStatus,
    serial: row.serial,
    discord: row.discord,
    instagram: row.instagram,
    pickup: row.pickup as CoinPickup,
    createdAt: row.createdAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null,
  }
}

/* ---------------------------------------------------------------- notifications */

const SHOP_LINK = '/shop?moneta=1'
const ADMIN_LINK = '/admin?tab=monety'

/** One line in every admin's notifications, with the player's chip next to it. */
async function notifyAdmins(db: Prisma.TransactionClient, playerId: number, title: string, text: (name: string) => string): Promise<void> {
  const player = await db.user.findUnique({ where: { id: playerId }, select: { username: true, displayName: true } })
  if (!player) return
  const admins = await db.user.findMany({ where: { isAdmin: true }, select: { id: true } })
  const body = text(`${player.displayName} (@${player.username})`)
  await db.notification.createMany({
    data: admins.map((admin) => ({ userId: admin.id, type: 'coin_order', title, body, link: ADMIN_LINK, actorId: playerId })),
  })
}

/** The same after the commit: the change is stored, so a failure here is only logged. */
async function tellAdmins(playerId: number, title: string, text: (name: string) => string): Promise<void> {
  try {
    await notifyAdmins(prisma, playerId, title, text)
  } catch (err) {
    console.error('[coin] notification to the admins', err instanceof Error ? err.message : err)
  }
}

async function tellPlayer(playerId: number, title: string, body: string): Promise<void> {
  try {
    await createNotification(playerId, 'coin', title, body, SHOP_LINK)
  } catch (err) {
    console.error('[coin] notification to the player', err instanceof Error ? err.message : err)
  }
}

/* ---------------------------------------------------------------- the player */

/** The offer with the balances next to it, null for a guest and for an account that is gone. */
async function loadOffer(userId: number | null): Promise<{ offer: CoinOffer; balance: Balance | null }> {
  const [settings, user] = await Promise.all([
    prisma.coinSettings.findUnique({ where: { id: 1 } }),
    userId === null
      ? null
      : prisma.user.findUnique({
          where: { id: userId },
          select: {
            coins: true, gems: true, adCoins: true, adGems: true, discord: true, instagram: true,
            coinOrders: { where: HOLDS_A_COIN, orderBy: { id: 'desc' }, select: ORDER_SELECT },
          },
        }),
  ])
  const total = settings?.total ?? 100
  const left = settings?.shopLeft ?? 0
  if (!user) {
    return { offer: { state: left > 0 ? 'sell' : 'out', total, left, mine: null, order: null, contact: null }, balance: null }
  }

  // One that waits comes first: it needs a contact, and it can be taken back.
  const waiting = user.coinOrders.find((o) => o.status === 'new')
  const got = user.coinOrders.find((o) => o.status === 'done')
  // With one per person switched off, a prize in their hands does not stop them from buying one.
  const canBuy = left > 0 && (!got || (settings?.onePerPerson === false && !user.coinOrders.some((o) => o.source === 'shop')))
  const state = waiting ? 'wait' : canBuy ? 'sell' : got ? 'have' : 'out'
  const order = state === 'wait' ? waiting : state === 'have' ? got : undefined
  return {
    offer: { state, total, left, mine: earned(user), order: order ? orderJson(order) : null, contact: profileContact(user) },
    balance: { coins: user.coins, gems: user.gems },
  }
}

/** The coin as the shop shows it to this player, or to a guest (null). */
export async function coinOffer(userId: number | null): Promise<CoinOffer> {
  return (await loadOffer(userId)).offer
}

/** The same with the player's balances: what every change of an order answers with. */
export async function coinBalance(userId: number): Promise<CoinBalance> {
  const { offer, balance } = await loadOffer(userId)
  return { coins: balance?.coins ?? 0, gems: balance?.gems ?? 0, offer }
}

/** Buy one: a coin out of the shop's part, both currencies off the account and the order, all or nothing. */
export async function orderCoin(userId: number, contact: CoinContact): Promise<CoinResult> {
  let deal: CoinResult
  try {
    deal = await prisma.$transaction(async (tx): Promise<CoinResult> => {
      const pool = await lockPool(tx)
      const buyer = await tx.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
      if (buyer?.isBanned) return refuse(403, 'Konto zablokowane')
      if (await hasTheirs(tx, userId, pool?.onePerPerson ?? true)) return HAS_ONE
      if (!pool || pool.shopLeft < 1) return refuse(409, 'Ktoś był szybszy. W sklepie nie ma już ani jednej monety.')

      if (!(await spendEarned(tx, userId, COIN_PRICE))) return cannotPay(tx, userId)
      await tx.coinSettings.update({ where: { id: 1, shopLeft: { gt: 0 } }, data: { shopLeft: { decrement: 1 } } })
      await tx.coinOrder.create({
        data: {
          userId, source: 'shop',
          discord: contact.discord, instagram: contact.instagram, pickup: contact.pickup,
          paidCoins: COIN_PRICE.coins, paidGems: COIN_PRICE.gems,
        },
      })
      return { ok: true }
    })
  } catch (err) {
    // The partial unique index: a second bought coin for the same person.
    if ((err as { code?: string } | null)?.code !== 'P2002') throw err
    return HAS_ONE
  }
  if (deal.ok) await tellAdmins(userId, 'Nowe zamówienie na GorkaCoina', (name) => `${name} czeka na swoją monetę.`)
  return deal
}

/** Why the price was not taken: what is missing, in the words of the shop. */
async function cannotPay(tx: Prisma.TransactionClient, userId: number): Promise<CoinRefusal> {
  const user = await tx.user.findUnique({ where: { id: userId }, select: { coins: true, gems: true, adCoins: true, adGems: true } })
  if (!user) return refuse(401, 'Zaloguj się jeszcze raz.')
  const has = earned(user)
  const missing = amount({ coins: Math.max(0, COIN_PRICE.coins - has.coins), gems: Math.max(0, COIN_PRICE.gems - has.gems) })
  const ads = user.adCoins > 0 || user.adGems > 0 ? ' Te z reklam wydasz na wszystko inne.' : ''
  return refuse(402, `Brakuje Ci jeszcze ${missing} z grania.${ads}`)
}

const PAID_SELECT = { id: true, userId: true, source: true, status: true, paidCoins: true, paidGems: true } as const
type PaidOrder = Prisma.CoinOrderGetPayload<{ select: typeof PAID_SELECT }>

/** Put a coin back into its part and give back what was paid. */
async function takeBack(tx: Prisma.TransactionClient, order: PaidOrder, closedById: number | null): Promise<void> {
  // `update` with the status in the filter throws when somebody closed it first, and the transaction is undone.
  await tx.coinOrder.update({ where: { id: order.id, status: 'new' }, data: { status: 'cancelled', closedAt: new Date(), closedById } })
  await tx.coinSettings.update({ where: { id: 1 }, data: { [poolOf(order.source)]: { increment: 1 } } })
  // The earned part paid for it, so it all goes back there: adCoins and adGems stay as they are.
  await tx.user.update({
    where: { id: order.userId },
    data: { coins: { increment: order.paidCoins }, gems: { increment: order.paidGems } },
  })
}

/** The player changes their mind while the coin still waits. Only for one they bought: a prize was not theirs to pay for. */
export async function cancelMyOrder(userId: number, orderId: number): Promise<CoinResult> {
  const deal = await prisma.$transaction(async (tx): Promise<CoinResult> => {
    await lockPool(tx)
    const order = await tx.coinOrder.findUnique({ where: { id: orderId }, select: PAID_SELECT })
    if (!order || order.userId !== userId) return NO_ORDER
    if (order.source !== 'shop') return refuse(409, 'To nagroda, nie zakup, więc nie ma czego oddawać. Napisz do nas, jeśli jej nie chcesz.')
    if (order.status !== 'new') return CLOSED
    await takeBack(tx, order, null)
    return { ok: true }
  })
  if (deal.ok) await tellAdmins(userId, 'Anulowane zamówienie na GorkaCoina', (name) => `${name} rezygnuje. Moneta wróciła do sklepu.`)
  return deal
}

/** New contact or pick-up time, for as long as the coin waits. Also for a prize, which starts with what the profile says. */
export async function changeMyContact(userId: number, orderId: number, contact: CoinContact): Promise<CoinResult> {
  const { discord, instagram, pickup } = contact
  const { count } = await prisma.coinOrder.updateMany({
    where: { id: orderId, userId, status: 'new' },
    data: { discord, instagram, pickup },
  })
  if (count > 0) return { ok: true }
  const order = await prisma.coinOrder.findUnique({ where: { id: orderId }, select: { userId: true } })
  return order?.userId === userId ? CLOSED : NO_ORDER
}

/* ---------------------------------------------------------------- prizes */

/** Why a prize coin was not given. */
export type PrizeRefusal = 'none_left' | 'has_one'

export type PrizeResult = { ok: true; orderId: number } | { ok: false; why: PrizeRefusal }

const FOR_WHAT: Record<Exclude<CoinSource, 'shop'>, string> = {
  ranking: 'To nagroda za pierwsze miejsce w rankingu.',
  contest: 'To nagroda za konkurs.',
  help: 'To podziękowanie za pomoc przy grze.',
  other: 'To prezent od nas.',
}

/**
 * Give somebody a free coin: takes one from the prize's part ('ranking' from
 * `rankLeft`, everything else from `otherLeft`) and creates the order, inside
 * the caller's transaction. Changes nothing when it answers `ok: false`.
 * `closedBy` is the admin who gives it, or null when the game does: then every
 * admin hears about it, because one of them has to hand it over. Telling the
 * player is up to the caller.
 */
export async function createPrizeOrder(
  tx: Prisma.TransactionClient,
  prize: { userId: number; source: Exclude<CoinSource, 'shop'>; note?: string; closedBy: number | null },
): Promise<PrizeResult> {
  const { userId, source, note = '', closedBy } = prize
  const part = poolOf(source)
  const pool = await lockPool(tx)
  if (pool?.onePerPerson && await hasTheirs(tx, userId, true)) return { ok: false, why: 'has_one' }
  if (!pool || pool[part] < 1) return { ok: false, why: 'none_left' }

  const { discord, instagram } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { discord: true, instagram: true } })
  await tx.coinSettings.update({ where: { id: 1, [part]: { gt: 0 } }, data: { [part]: { decrement: 1 } } })
  const order = await tx.coinOrder.create({
    data: { userId, source, note, ...profileContact({ discord, instagram }) },
    select: { id: true },
  })
  if (closedBy === null) await notifyAdmins(tx, userId, 'GorkaCoin do wydania', (name) => `${name} czeka na swoją monetę. ${FOR_WHAT[source]}`)
  return { ok: true, orderId: order.id }
}

/* ---------------------------------------------------------------- the admin */

/** Cancelled orders are history: the panel gets the newest ones, not a list without an end. */
const CANCELLED_SHOWN = 50

/** Everything the "monety" tab shows. The only answer with other people's contacts in it. */
export async function adminCoins(): Promise<AdminCoins> {
  const select = {
    ...ORDER_SELECT,
    note: true, paidCoins: true, paidGems: true,
    user: {
      select: {
        id: true, username: true, displayName: true, avatarUrl: true,
        clanMembership: { select: { clan: { select: { name: true } } } },
      },
    },
  } as const
  const newestFirst = { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] } satisfies Prisma.CoinOrderFindManyArgs
  const [settings, live, cancelled] = await Promise.all([
    prisma.coinSettings.findUnique({ where: { id: 1 } }),
    prisma.coinOrder.findMany({ where: HOLDS_A_COIN, ...newestFirst, select }),
    prisma.coinOrder.findMany({ where: { status: 'cancelled' }, ...newestFirst, take: CANCELLED_SHOWN, select }),
  ])
  const waiting = live.filter((o) => o.status === 'new')
  const closed = [...live.filter((o) => o.status !== 'new'), ...cancelled]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)

  return {
    settings: {
      total: settings?.total ?? 100,
      shopLeft: settings?.shopLeft ?? 0,
      rankLeft: settings?.rankLeft ?? 0,
      otherLeft: settings?.otherLeft ?? 0,
      autoRanking: settings?.autoRanking ?? false,
      onePerPerson: settings?.onePerPerson ?? true,
    },
    waiting: waiting.length,
    handedOver: live.length - waiting.length,
    orders: [...waiting, ...closed].map((row) => {
      const { clanMembership, ...user } = row.user
      return {
        ...orderJson(row),
        note: row.note,
        paid: { coins: row.paidCoins, gems: row.paidGems },
        user: { ...user, className: clanMembership?.clan.name ?? null },
      }
    }),
  }
}

/** Which admin did what to which coin, after the commit. Ids only: a log is no place for nicks and contacts. */
function audit(adminId: number, what: string): void {
  console.info(`[coin] by=${adminId} ${what}`)
}

/** Share the free coins out anew, or flip one of the two switches. */
export async function changeCoinSettings(change: CoinSettingsInput, adminId: number): Promise<CoinResult> {
  const done = await prisma.$transaction(async (tx): Promise<CoinResult> => {
    const now = await lockPool(tx)
    if (!now) return NO_SETTINGS
    const sum = (s: Pick<CoinSettings, Pool>) => s.shopLeft + s.rankLeft + s.otherLeft
    const wanted = sum({ ...now, ...change })
    const free = now.total - await tx.coinOrder.count({ where: HOLDS_A_COIN })
    // Lowering a part is always allowed, so a pool that is off for any reason can be put right step by step.
    if (wanted > free && wanted > sum(now)) {
      return refuse(409, `Razem wychodzi ${wanted}, a do podziału jest ${free}.`)
    }
    await tx.coinSettings.update({ where: { id: 1 }, data: change })
    return { ok: true }
  })
  if (done.ok) audit(adminId, `settings ${JSON.stringify(change)}`)
  return done
}

/** A free coin by hand, for whoever the admin names. */
export async function giveCoin(
  gift: { username: string; source: Exclude<CoinSource, 'shop'>; note?: string },
  adminId: number,
): Promise<CoinResult> {
  const typed = gift.username.trim().replace(/^@/, '')
  // Not `mode: 'insensitive'`: that is an ILIKE, where the "_" of a nick matches any letter.
  const found = await prisma.$queryRaw<{ id: number; username: string; isBanned: boolean }[]>`
    SELECT "id", "username", "isBanned" FROM "User" WHERE lower("username") = lower(${typed}) LIMIT 5`
  const user = found.find((u) => u.username === typed) ?? (found.length === 1 ? found[0] : undefined)
  if (!user) return refuse(404, found.length > 1 ? 'Jest kilka takich nicków. Wpisz go z tymi samymi dużymi literami.' : 'Nie ma gracza o takim nicku.')
  if (user.isBanned) return refuse(409, `Konto ${user.username} jest zablokowane.`)

  const given = await prisma.$transaction((tx) =>
    createPrizeOrder(tx, { userId: user.id, source: gift.source, note: gift.note, closedBy: adminId }))
  if (!given.ok) {
    return refuse(409, given.why === 'has_one'
      ? `${user.username} ma już swoją monetę albo na nią czeka.`
      : `Pula „${gift.source === 'ranking' ? 'Ranking miesiąca' : 'Inne nagrody'}” jest pusta. Przełóż do niej monetę i spróbuj jeszcze raz.`)
  }
  audit(adminId, `prize order=${given.orderId} user=${user.id} source=${gift.source}`)
  await tellPlayer(user.id, 'Dostajesz GorkaCoina!', `${FOR_WHAT[gift.source]} Sprawdź swój kontakt, żebyśmy umówili odbiór w szkole.`)
  return { ok: true }
}

type OrderChange = (tx: Prisma.TransactionClient, order: PaidOrder, pool: CoinSettings) => Promise<CoinRefusal | void>

/** Load an order under the pool's lock and change it, if it is in the state the change is for. */
async function withOrder(orderId: number, status: CoinStatus, change: OrderChange): Promise<{ ok: true; order: PaidOrder } | CoinRefusal> {
  return prisma.$transaction(async (tx) => {
    const pool = await lockPool(tx)
    if (!pool) return NO_SETTINGS
    const order = await tx.coinOrder.findUnique({ where: { id: orderId }, select: PAID_SELECT })
    if (!order) return NO_ORDER
    if (order.status !== status) return CLOSED
    return (await change(tx, order, pool)) ?? { ok: true as const, order }
  })
}

/** In their hands: the number on the back of the coin closes the order. */
export async function handOverCoin(orderId: number, serial: number, adminId: number): Promise<CoinResult> {
  const done = await withOrder(orderId, 'new', async (tx, order, pool) => {
    if (serial < 1 || serial > pool.total) return refuse(400, `Numery są od 1 do ${pool.total}.`)
    const taken = await tx.coinOrder.findUnique({ where: { serial }, select: { user: { select: { username: true } } } })
    if (taken) return refuse(409, `Monetę numer ${serial} ma już ${taken.user.username}.`)
    await tx.coinOrder.update({
      where: { id: order.id, status: 'new' },
      data: { status: 'done', serial, closedAt: new Date(), closedById: adminId },
    })
  })
  if (!done.ok) return done
  audit(adminId, `hand order=${orderId} user=${done.order.userId} serial=${serial}`)
  await tellPlayer(done.order.userId, 'GorkaCoin jest Twój!', `Masz monetę numer ${serial}. Pilnuj jej, drugiej takiej nie ma.`)
  return { ok: true }
}

/** Called off by the admin: what was paid goes back to the player, the coin to its part. */
export async function cancelCoinOrder(orderId: number, adminId: number): Promise<CoinResult> {
  const done = await withOrder(orderId, 'new', async (tx, order) => { await takeBack(tx, order, adminId) })
  if (!done.ok) return done
  const { userId, paidCoins, paidGems } = done.order
  audit(adminId, `cancel order=${orderId} user=${userId} back=${paidCoins}/${paidGems}`)
  const back = amount({ coins: paidCoins, gems: paidGems })
  await tellPlayer(userId, 'Zamówienie na GorkaCoina anulowane', back
    ? `Na Twoje konto wróciło ${back}. Masz pytanie? Napisz do nas.`
    : 'Tej monety już dla Ciebie nie trzymamy. Masz pytanie? Napisz do nas.')
  return { ok: true }
}

/** A slip of the admin: the coin was not handed over after all. Its number is free again. */
export async function reopenCoinOrder(orderId: number, adminId: number): Promise<CoinResult> {
  const done = await withOrder(orderId, 'done', async (tx, order) => {
    await tx.coinOrder.update({
      where: { id: order.id, status: 'done' },
      data: { status: 'new', serial: null, closedAt: null, closedById: null },
    })
  })
  if (!done.ok) return done
  audit(adminId, `reopen order=${orderId} user=${done.order.userId}`)
  return { ok: true }
}
