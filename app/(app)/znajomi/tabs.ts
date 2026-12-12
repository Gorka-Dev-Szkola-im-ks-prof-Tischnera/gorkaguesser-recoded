/** The /znajomi tabs, in order; `?tab=` takes one of these (shared by the page and the hub). */
export const FRIEND_TABS = ['znajomi', 'zaproszenia', 'szukaj', 'sugestie', 'zapros'] as const
export type FriendTab = (typeof FRIEND_TABS)[number]

export function parseFriendTab(raw: string | string[] | undefined): FriendTab {
  const v = Array.isArray(raw) ? raw[0] : raw
  return (FRIEND_TABS as readonly string[]).includes(v ?? '') ? (v as FriendTab) : 'znajomi'
}
