import type { ChatMsg } from '../versusTypes'

/** Lines made on this device (somebody left, "za szybko") have no id. */
export const keyOf = (m: ChatMsg) => m.id ?? `sys-${m.timestamp}-${m.text}`

/** What the server kept from before this page was opened, then what came since: one copy of each line, in time order, without the players muted on this device. */
export function inOrder(kept: readonly ChatMsg[], live: readonly ChatMsg[], hidden?: ReadonlySet<string>): ChatMsg[] {
  const once = new Map([...kept, ...live].map((m) => [keyOf(m), m]))
  return [...once.values()].filter((m) => m.isSystem || !hidden?.has(m.username)).sort((a, b) => a.timestamp - b.timestamp)
}

/** Lines of one person closer together than this carry the name once. */
const GROUP_GAP_MS = 3 * 60_000

/** Does this line start a new group, with a face and a name? */
export const startsGroup = (m: ChatMsg, before: ChatMsg | undefined) => !before || !!m.isSystem || !!before.isSystem || m.username !== before.username || m.timestamp - before.timestamp >= GROUP_GAP_MS

/** Lines of other people after the one that was last on the screen, which may be a line of somebody muted here. */
export function newSince(lines: readonly ChatMsg[], lastSeen: string | null, me: string, hidden?: ReadonlySet<string>): number {
  const from = lastSeen === null ? 0 : lines.findIndex((m) => keyOf(m) === lastSeen) + 1
  return lines.slice(from).filter((m) => !m.isSystem && m.username !== me && !hidden?.has(m.username)).length
}

export const hhmm = (ts: number) => new Date(ts).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })

/** A small tilt that a line keeps for good. */
export function tiltOf(key: string): number {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 17 + key.charCodeAt(i)) | 0
  return (Math.abs(h) % 9) - 4
}
