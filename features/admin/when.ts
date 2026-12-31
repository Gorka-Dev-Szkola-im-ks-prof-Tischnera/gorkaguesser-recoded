/** Dates and times of the panel. Always Warsaw's, so the server and the browser write the same thing. */

const ZONE = { timeZone: 'Europe/Warsaw' } as const
const CLOCK = new Intl.DateTimeFormat('pl-PL', { hour: '2-digit', minute: '2-digit', ...ZONE })
const DAY = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', ...ZONE })
const DAY_YEAR = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', ...ZONE })
const DAY_MONTH = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', ...ZONE })
const LONG_DAY = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', ...ZONE })
const NUMBERS = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', ...ZONE })
/** "2026-12-30", to compare days */
const KEY = new Intl.DateTimeFormat('sv-SE', ZONE)

type When = string | Date
const date = (at: When) => (typeof at === 'string' ? new Date(at) : at)

/** How many calendar days ago in Warsaw. */
function daysBack(at: Date, now: Date): number {
  return Math.round((Date.parse(KEY.format(now)) - Date.parse(KEY.format(at))) / 86_400_000)
}

/** "12:41" */
export const clock = (at: When) => CLOCK.format(date(at))

/** "30 grudnia 2026", or "30 grudnia" when it is the same year as `now`. */
export const longDay = (at: When, now?: When) => (now && KEY.format(date(at)).slice(0, 4) === KEY.format(date(now)).slice(0, 4) ? DAY_MONTH : LONG_DAY).format(date(at))

/** "31.12.2026" */
export const dateOf = (at: When) => NUMBERS.format(date(at))

/** "dziś", "wczoraj", "9 gru", and with the year when it is not this one. */
export function day(at: When, now: When): string {
  const [a, b] = [date(at), date(now)]
  const back = daysBack(a, b)
  if (back === 0) return 'dziś'
  if (back === 1) return 'wczoraj'
  return KEY.format(a).slice(0, 4) === KEY.format(b).slice(0, 4) ? DAY.format(a) : DAY_YEAR.format(a)
}

/** "dziś 12:41", "wczoraj 19:05", "1 grudnia" */
export const moment = (at: When, now: When) => (daysBack(date(at), date(now)) < 2 ? `${day(at, now)} ${clock(at)}` : longDay(at, now))

/** "przed chwilą", "12 min temu", "3 godz. temu", "wczoraj", "4 dni temu", "9 gru" */
export function ago(at: When, now: When): string {
  const [a, b] = [date(at), date(now)]
  const minutes = Math.floor((b.getTime() - a.getTime()) / 60_000)
  if (minutes < 1) return 'przed chwilą'
  if (minutes < 60) return `${minutes} min temu`
  const back = daysBack(a, b)
  if (back === 0) return `${Math.floor(minutes / 60)} godz. temu`
  if (back === 1) return 'wczoraj'
  return back < 7 ? `${back} dni temu` : day(a, b)
}

/** "grudzień" of "2026-12" */
export const monthName = (key: string) => new Date(`${key}-15`).toLocaleDateString('pl-PL', { month: 'long', timeZone: 'UTC' })

/** What <input type="datetime-local"> holds, in the time of whoever looks at it. */
export function toLocalInput(at: When): string {
  const d = date(at)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** From <input type="datetime-local"> to what the server takes. Empty stays empty, and so does half a date. */
export function fromLocalInput(typed: string): string {
  const d = typed ? new Date(typed) : null
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : ''
}
