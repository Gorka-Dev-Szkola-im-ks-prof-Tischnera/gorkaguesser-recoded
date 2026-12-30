/** 84300 ms is "1:24". */
export function clockText(ms: number | null | undefined): string {
  const sec = Math.max(0, Math.floor((ms ?? 0) / 1000))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/** "2026-12-30", a UTC day, is "30 grudnia". */
export const dayText = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', timeZone: 'UTC' })

export function waitText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000))
  return min < 60 ? `Nowe puzzle za ${min} min` : `Nowe puzzle za ${Math.floor(min / 60)} h ${min % 60} min`
}
