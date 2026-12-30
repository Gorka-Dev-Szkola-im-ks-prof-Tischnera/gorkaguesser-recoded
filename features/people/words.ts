import { money } from '@/components/redesign/Island'
import type { PresenceStatus } from '@/lib/socket/realtimeContract'

/** The right Polish plural: many(5, 'gra', 'gry', 'gier'). */
export const many = (n: number, one: string, few: string, lots: string) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : lots

/** The number and its word: "1 240 graczy". */
export const count = (n: number, one: string, few: string, lots: string) => `${money(n)} ${many(n, one, few, lots)}`

const DAY = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw' })
/** "26 cze 2026", the date in Warsaw. */
export const day = (iso: string) => DAY.format(new Date(iso))
/** The last day before a moment that ends something: a season that ends at midnight on 26 June lasts until the 25th. */
export const lastDay = (iso: string) => DAY.format(new Date(Date.parse(iso) - 1))
/** "poz. 23", which never breaks before the number. The first letter of a line is made a capital by the sheet. */
export const level = (p: { level: number }) => `poz.\u00a0${p.level}`
/** What somebody does right now. */
export const NOW: Record<PresenceStatus, string> = { game: 'Gra teraz', lobby: 'W lobby', online: 'Online' }
