/**
 * The pop-ups of the day on the play screen (table Popup, admin tab "popupy").
 *
 * A player gets at most POPUPS_A_DAY of them a day: from the top of the list, without the ones that do not fit, so nobody in a class
 * is told to join one. Closing them ends it for the UTC day (User.popupsSeenDay). "Nie pokazuj, dopóki nie wyjdą nowe" stores the
 * moment (User.popupsMutedAt), and what is published after it still shows.
 *
 * `views` counts players who saw a card, once a day each, and `opens` those who went where it leads. They are for the admin's list
 * only, so nothing depends on them.
 */
import { z } from 'zod'
import {
  POPUP_AUDIENCES, POPUP_BODY_MAX, POPUP_ICONS, POPUP_TITLE_MAX, POPUPS_A_DAY,
  type AdminPopup, type PopupAudience, type PopupIcon, type PopupsClosed, type TodayPopup,
} from '@/lib/apiTypes'
import { utcDayKey } from '@/lib/dayUtils'
import type { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'

/* ---------------------------------------------------------------- what a pop-up may say and where it may lead */

/** Popup.target of a card about our Discord. It is stored as a word, so a new invite needs no edit in the panel. */
export const DISCORD_TARGET = 'discord'
const DISCORD_INVITE = 'https://discord.gg/EeStgVSB4R'

/** Path segments one slash apart, then an optional query and hash. No second slash, backslash or space, which browsers read as "another host". */
const APP_PATH = /^\/(?!(?:api|_next)(?:[/?#]|$))(?:[\p{L}\p{N}._~%@+-]+(?:\/[\p{L}\p{N}._~%@+-]+)*\/?)?(?:\?[^\s\\#]*)?(?:#[^\s\\]*)?$/u
const TARGET_MAX = 200

/** `discord` or a path of a page of this app, trimmed; null for everything else, above all for another host. */
export function popupTarget(raw: string): string | null {
  const target = raw.trim()
  if (target.toLowerCase() === DISCORD_TARGET) return DISCORD_TARGET
  if (target.length > TARGET_MAX || !APP_PATH.test(target)) return null
  // "/shop/" is "/shop": one spelling, because what a card is about is read from its address (sellsCoin, and the card itself).
  return target.replace(/^(\/[^?#]+)\/(?=[?#]|$)/, '$1')
}

/**
 * One line of clean text. A long dash is never shown in this game: inside a word or between two numbers it becomes a hyphen, between
 * words a comma.
 */
export function popupText(raw: string): string {
  return raw
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .replace(/[\u2012-\u2015](?: ?[\u2012-\u2015])+/gu, '\u2014')
    .replace(/(\S)[\u2012-\u2015](?=\S)/gu, '$1-')
    .replace(/(\p{N}) ?[\u2012-\u2015] ?(?=\p{N})/gu, '$1-')
    .replace(/([.,:;!?…]) ?[\u2012-\u2015] ?/gu, '$1 ')
    .replace(/ ?[\u2012-\u2015] ?(?=[.,:;!?…])/gu, '')
    .replace(/ ?[\u2012-\u2015] ?/gu, ', ')
    .replace(/^[,\s]+|[,\s]+$/gu, '')
}

const line = (max: number, empty: string, long: string) =>
  z.string({ message: empty }).max(2000, long).transform(popupText).pipe(z.string().min(1, empty).max(max, long))

const WRONG = { message: 'Nieprawidłowe dane' }

/** What the admin form sends (PopupInput). `.partial()` of it is an edit. */
export const popupInputSchema = z.object({
  icon: z.enum(POPUP_ICONS, { message: 'Wybierz obrazek' }),
  title: line(POPUP_TITLE_MAX, 'Podaj tytuł', `Tytuł może mieć najwyżej ${POPUP_TITLE_MAX} znaków`),
  body: line(POPUP_BODY_MAX, 'Podaj treść', `Treść może mieć najwyżej ${POPUP_BODY_MAX} znaków`),
  audience: z.enum(POPUP_AUDIENCES, { message: 'Wybierz, kto ma zobaczyć popup' }),
  target: z.string({ message: 'Podaj, dokąd prowadzi przycisk' }).transform((raw, ctx) => {
    const target = popupTarget(raw)
    if (target) return target
    ctx.addIssue({ code: 'custom', message: 'Przycisk może prowadzić tylko do strony w grze, np. /klasy, albo na Discorda (wpisz: discord)' })
    return z.NEVER
  }),
  active: z.boolean(WRONG),
}, WRONG)
export type CleanPopup = z.infer<typeof popupInputSchema>

/** The cards that came with the update are named after their subject, not after an icon. */
const NAMED_ICONS: Record<string, PopupIcon> = { class: 'fist', crew: 'peace' }

function popupIcon(stored: string): PopupIcon {
  return POPUP_ICONS.find((icon) => icon === stored) ?? NAMED_ICONS[stored] ?? 'star'
}

/* ---------------------------------------------------------------- the player's three for today */

const FEW_FRIENDS = 3
const NEW_PLAYER_GAMES = 5

interface PlayerFacts {
  inClass: boolean
  schoolAccount: boolean
  games: number
  friends: number
}

const FITS: Record<PopupAudience, (player: PlayerFacts) => boolean> = {
  all: () => true,
  no_class: (player) => !player.inClass,
  few_friends: (player) => player.friends < FEW_FRIENDS,
  no_school: (player) => !player.schoolAccount,
  new_players: (player) => player.games < NEW_PLAYER_GAMES,
}

/** The card that sells the GorkaCoin opens it in the shop. */
function sellsCoin(target: string): boolean {
  const { pathname, searchParams } = new URL(target, 'https://app.invalid')
  return pathname === '/shop' && searchParams.get('moneta') === '1'
}

/** Can this player still order a GorkaCoin: they have none, none is on its way, and the shop's part is not gone. */
async function canOrderCoin(userId: number): Promise<boolean> {
  const [settings, order] = await Promise.all([
    prisma.coinSettings.findUnique({ where: { id: 1 }, select: { shopLeft: true } }),
    prisma.coinOrder.findFirst({ where: { userId, status: { not: 'cancelled' } }, select: { id: true } }),
  ])
  return (settings?.shopLeft ?? 0) > 0 && !order
}

/** What the play screen shows this player now. Empty once they have closed them today. */
export async function todayPopups(userId: number, now: Date = new Date()): Promise<TodayPopup[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      popupsSeenDay: true, popupsMutedAt: true, gamesPlayed: true,
      clanMembership: { select: { clanId: true } },
      gorkaApiLink: { select: { id: true } },
    },
  })
  if (!user || user.popupsSeenDay === utcDayKey(now)) return []

  const list = await prisma.popup.findMany({
    where: { active: true, ...(user.popupsMutedAt ? { publishedAt: { gt: user.popupsMutedAt } } : {}) },
    orderBy: LIST_ORDER,
    select: { id: true, icon: true, title: true, body: true, audience: true, target: true },
  })
  const [friends, coin] = await Promise.all([
    list.some((p) => p.audience === 'few_friends')
      ? prisma.friendship.count({ where: { status: 'accepted', OR: [{ requesterId: userId }, { addresseeId: userId }] } })
      : 0,
    list.some((p) => sellsCoin(p.target)) ? canOrderCoin(userId) : false,
  ])
  const player: PlayerFacts = { inClass: !!user.clanMembership, schoolAccount: !!user.gorkaApiLink, games: user.gamesPlayed, friends }

  return list
    .filter((p) => FITS[p.audience as PopupAudience](player) && (coin || !sellsCoin(p.target)))
    .slice(0, POPUPS_A_DAY)
    .map((p) => ({ id: p.id, icon: popupIcon(p.icon), title: p.title, body: p.body, target: p.target === DISCORD_TARGET ? DISCORD_INVITE : p.target }))
}

/**
 * The player closed them, or left through one: done for today. Only the first close of a day counts views and opens, so two tabs, a
 * double click or a script cannot count one player twice.
 */
export async function closePopups(userId: number, closed: PopupsClosed, now: Date = new Date()): Promise<void> {
  const today = utcDayKey(now)
  const first = await prisma.user.updateMany({
    where: { id: userId, OR: [{ popupsSeenDay: null }, { popupsSeenDay: { not: today } }] },
    data: { popupsSeenDay: today },
  })
  if (closed.mute) await prisma.user.updateMany({ where: { id: userId }, data: { popupsMutedAt: now } })
  if (first.count === 0) return

  // The card somebody left through was on top too, whatever the list says.
  const ids = new Set(closed.opened === undefined ? closed.seen : [closed.opened, ...closed.seen])
  let counted = 0
  for (const id of ids) {
    if (counted === POPUPS_A_DAY) break
    const hit = await prisma.popup.updateMany({
      where: { id, active: true },
      data: { views: { increment: 1 }, ...(id === closed.opened ? { opens: { increment: 1 } } : {}) },
    })
    counted += hit.count
  }
}

/* ---------------------------------------------------------------- the admin's list */

/** Two rows made at the same moment can share a position: the older one comes first. */
const LIST_ORDER: Prisma.PopupOrderByWithRelationInput[] = [{ position: 'asc' }, { id: 'asc' }]

/** Every pop-up in the order they are shown. `target` as it is stored, so the form can show `discord`. */
export async function adminPopups(): Promise<AdminPopup[]> {
  const rows = await prisma.popup.findMany({ orderBy: LIST_ORDER })
  return rows.map((p) => ({
    id: p.id,
    icon: popupIcon(p.icon),
    title: p.title,
    body: p.body,
    audience: p.audience as PopupAudience,
    target: p.target,
    position: p.position,
    active: p.active,
    publishedAt: p.publishedAt.toISOString(),
    views: p.views,
    opens: p.opens,
  }))
}

/** A new one goes to the end of the list. Returns its id. */
export async function createPopup(adminId: number, popup: CleanPopup): Promise<number> {
  const last = await prisma.popup.aggregate({ _max: { position: true } })
  const row = await prisma.popup.create({ data: { ...popup, position: (last._max.position ?? 0) + 1, createdById: adminId }, select: { id: true } })
  return row.id
}

/**
 * Change part of one. Those who muted see it again only with `republish`: fixing a typo or switching it off and on is not news. One that
 * nobody has seen yet is news: it comes out when it is switched on, or muting would hide a card from before its first day.
 * False when it is gone.
 */
export async function updatePopup(id: number, change: Partial<CleanPopup>, republish: boolean, now: Date = new Date()): Promise<boolean> {
  const write = async (where: Prisma.PopupWhereInput, publish: boolean) =>
    (await prisma.popup.updateMany({ where: { id, ...where }, data: { ...change, ...(publish ? { publishedAt: now } : {}) } })).count === 1
  if (change.active && !republish && (await write({ active: false, views: 0 }, true))) return true
  return write({}, republish)
}

/** Put them in this order. Ids that are gone are skipped, and rows the list does not name (made by another admin meanwhile) keep their order behind it. */
export async function orderPopups(ids: number[]): Promise<void> {
  const rows = await prisma.popup.findMany({ orderBy: LIST_ORDER, select: { id: true } })
  const known = new Set(rows.map((p) => p.id))
  const order = [...new Set([...ids.filter((id) => known.has(id)), ...known])]
  // Written lowest id first, so two admins sorting at once wait for each other instead of deadlocking.
  const moves = order.map((id, i) => ({ id, position: i + 1 })).sort((a, b) => a.id - b.id)
  await prisma.$transaction(moves.map(({ id, position }) => prisma.popup.updateMany({ where: { id }, data: { position } })))
}

/** False when it was already gone. */
export async function deletePopup(id: number): Promise<boolean> {
  return (await prisma.popup.deleteMany({ where: { id } })).count === 1
}
