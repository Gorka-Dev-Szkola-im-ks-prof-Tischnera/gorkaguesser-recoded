/**
 * Chat mute lengths staff can pick (/moderate, Zgłoszenia). Pure, so the
 * route and the panel share one list. The socket server enforces the mute
 * from User.mutedUntil (lib/socket/chat.ts), re-reading it at most once a
 * minute, so a new mute lands in a running lobby within a minute.
 */
export const CHAT_MUTE_OPTIONS = [
  { minutes: 60, label: '1 godz.' },
  { minutes: 24 * 60, label: '24 godz.' },
  { minutes: 7 * 24 * 60, label: '7 dni' },
  { minutes: 30 * 24 * 60, label: '30 dni' },
] as const

export const CHAT_MUTE_MINUTES: readonly number[] = CHAT_MUTE_OPTIONS.map((o) => o.minutes)

/** "do 14 gru, 18:30" for a mute end, in Polish. */
export function formatMuteUntil(until: Date | string | number): string {
  return new Date(until).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
