import { tabHref } from '@/features/profile/MeTabs'
import { NOTIFICATION_DUEL_CHALLENGE, NOTIFICATION_PARTY_INVITE } from '@/lib/socket/realtimeContract'
import type { NotificationItem } from './useNotifications'

/** The white icon of every kind that is not about a player. */
const ICONS: Record<string, string> = {
  warn: 'i-alert',
  ban: 'j-lock',
  report_accepted: 'ic-check',
  report_rejected: 'i-cross',
  announcement: 'j-shoot',
  daily_reward: 'i-gift',
  weekly_reward: 'ic-chest',
  gift_received: 'i-gift',
  friend_request: 'ic-fist',
  friend_accepted: 'ic-peace',
  content_removed: 'j-trash',
  submission_rejected: 'ic-pin',
  badge_granted: 'ic-star',
  month_won: 'ic-trophy',
  contact_new: 'i-chat',
  contact_reply: 'i-chat',
  contact_status: 'i-chat',
  discord: 'i-chat',
  coin: 'j-gcoin',
  coin_order: 'j-gcoin',
  [NOTIFICATION_DUEL_CHALLENGE]: 'ic-fist',
  [NOTIFICATION_PARTY_INVITE]: 'j-dice',
}
export const iconOf = (type: string) => ICONS[type] ?? 'i-alert'

/** The server starts some titles with an emoji. The icon in front of the row says the same. */
export const titleOf = (n: NotificationItem) => n.title.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')

/** Where a row leads: your own nick in the address is your own page, and the e-mail address that a message from the game asks about is in the settings. */
export function linkOf({ type, link }: NotificationItem, username: string | undefined): string | null {
  if (type === 'system' && link === '/profile') return tabHref('ustawienia')
  return link === `/profile/${encodeURIComponent(username ?? '')}` ? '/profile' : link
}

/** What the button says that opens the link. */
export function openWord(link: string): string {
  if (link === tabHref('ustawienia')) return 'Do ustawień'
  if (link.startsWith('/shop')) return 'Do sklepu'
  if (link.startsWith('/level-rewards')) return 'Do karnetu'
  if (link.startsWith('/admin') || link.startsWith('/moderate')) return 'Do panelu'
  if (link.startsWith('/contact')) return 'Do kontaktu'
  return 'Zobacz'
}

/** An invitation is worth a button while the lobby may still be there. After this long nobody waits in it. */
const LOBBY_LIVES = 3 * 3_600_000
export const isOver = (n: NotificationItem, now: number) => now - Date.parse(n.createdAt) > LOBBY_LIVES

/** The thing in a parcel: the server writes "Zguba podarował Ci: Ramka Sopli". */
export const giftIn = (n: NotificationItem) => n.body.slice(n.body.indexOf(': ') + 2)
/** The mode of the room: the server writes "Tryb: Klasyczny. Dołącz, póki lobby czeka." */
export const modeIn = (n: NotificationItem) => /^Tryb: ([^.]+)\./.exec(n.body)?.[1] ?? null

const DAY = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw' })
/** "Przed chwilą", "2 godz. temu", "Wczoraj", "12 lis 2026" */
export function ago(iso: string, now: number): string {
  const min = Math.floor((now - Date.parse(iso)) / 60_000)
  if (min < 1) return 'Przed chwilą'
  if (min < 60) return `${min} min temu`
  if (min < 24 * 60) return `${Math.floor(min / 60)} godz. temu`
  const days = Math.floor(min / (24 * 60))
  return days === 1 ? 'Wczoraj' : days < 30 ? `${days} dni temu` : DAY.format(new Date(iso))
}
