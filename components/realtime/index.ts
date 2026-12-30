/**
 * The realtime social layer on the client: presence, duel challenges, party
 * invites. Server side: lib/socket/presence.ts, challenges.ts, invites.ts;
 * the wire contract: lib/socket/realtimeContract.ts.
 *
 *   RealtimeProvider      mounted once by components/redesign/app/AppOver.tsx,
 *                         signed-in only; renders the pop-ups (Calls.tsx)
 *   OnlineList            the online list (friends first), for any sheet
 *   usePresence(ids)      statuses of these players, as the viewer may see them
 *   useOnlineCount()      the public online count (per viewer: blocks left out)
 *   useOnlineList(active) the raw list payload, if OnlineList does not fit
 *   sendChallenge(id)     "Wyzwij" from anywhere (profile, friends page)
 *   sendInvite(id, code)  "Zaproś" into the viewer's lobby
 */
export { default as RealtimeProvider } from './RealtimeProvider'
export { OnlineList, type OnlineListProps } from './OnlineList'
export { usePresence, useOnlineCount, useOnlineList, type OnlineListState } from './usePresence'
export { usePresenceSettings, type PresenceSettings, type PresenceSettingsState } from './usePresenceSettings'
export { sendChallenge, sendInvite, respondChallenge, respondInvite, cancelChallenge } from './actions'
export { useRealtimeStore } from './realtimeStore'
export { PRESENCE_LABELS, type PresenceEntry, type VisibleStatus, type OnlineListEntry } from '@/lib/socket/realtimeContract'
