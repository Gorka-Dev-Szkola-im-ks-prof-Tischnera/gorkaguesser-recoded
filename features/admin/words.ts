/** Numbers and their nouns. */

/** "10 000" */
export const count = (n: number) => n.toLocaleString('pl-PL', { useGrouping: 'always' })

/** "1 moneta", "3 monety", "5 monet": the three forms Polish needs. */
export function many(n: number, one: string, few: string, lots: string): string {
  const [tens, units] = [Math.abs(n) % 100, Math.abs(n) % 10]
  const word = Math.abs(n) === 1 ? one : units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? few : lots
  return `${count(n)} ${word}`
}

export const coins = (n: number) => many(n, 'moneta', 'monety', 'monet')
export const gems = (n: number) => many(n, 'klejnot', 'klejnoty', 'klejnotów')

/** "500 monet i 20 klejnotów", only what is not zero. */
export const purse = (p: { coins: number; gems: number }) => [p.coins ? coins(p.coins) : '', p.gems ? gems(p.gems) : ''].filter(Boolean).join(' i ')

/** What the server marks a currency with. */
export const price = (amount: number, currency: string) => (currency === 'gems' ? gems(amount) : coins(amount))

/** "12 min", "3 godz. 5 min", "2 dni 4 godz." */
export function span(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  if (!hours) return `${minutes} min`
  if (hours < 48) return `${hours} godz. ${minutes % 60} min`
  return `${many(Math.floor(hours / 24), 'dzień', 'dni', 'dni')} ${hours % 24} godz.`
}
