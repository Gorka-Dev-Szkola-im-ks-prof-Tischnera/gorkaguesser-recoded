/** The tabs of /znajomi in order; `?tab=` takes one of these. A computer shows the last one next to the list instead. */
export const FRIEND_TABS = ['znajomi', 'zaproszenia', 'szukaj', 'zapros'] as const
export type FriendTab = (typeof FRIEND_TABS)[number]

export function parseFriendTab(raw: string | null | undefined): FriendTab {
  // suggestions had a tab of their own; now they are what the search shows before anything is typed
  if (raw === 'sugestie') return 'szukaj'
  return FRIEND_TABS.find((t) => t === raw) ?? 'znajomi'
}
