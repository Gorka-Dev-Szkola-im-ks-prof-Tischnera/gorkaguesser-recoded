import type { VersusSocket } from './io'
import { attachPresence, detachPresence, liveSocketsOf, registerPresenceHandlers, startPresenceLoop } from './presence'
import { deliverPendingChallenges, registerChallengeHandlers, withdrawChallengesFrom } from './challenges'
import { deliverPendingInvites, registerInviteHandlers } from './invites'
import { allow } from './social'

/*
 * The social realtime layer on the versus socket server: presence, duel
 * challenges, party invites. Wire contract: ./realtimeContract.ts. Server
 * state that routes also read: ./presenceStore.ts (on globalThis).
 *
 * lib/socket.ts calls startRealtime() once at boot and
 * registerRealtimeHandlers(socket) for every connection, next to the versus
 * registrars. Nothing here touches game or mode logic: statuses are read off
 * the rooms, and an accepted duel opens an ordinary custom room
 * (./seatedRoom.ts).
 */

export function registerRealtimeHandlers(socket: VersusSocket): void {
  const userId = socket.data.userId
  if (!userId) return
  registerPresenceHandlers(socket)
  registerChallengeHandlers(socket)
  registerInviteHandlers(socket)
  // A new tab (or a reconnect) sees what is still waiting for it.
  deliverPendingChallenges(socket)
  deliverPendingInvites(socket)

  /* The socket outlives the app shell: a soft navigation to /lern-map, the
     landing page or a site page unmounts RealtimeProvider but keeps the
     connection (a versus seat may need it). That tab says so here and stops
     counting as the player being online: pop-ups go to the player's other
     tabs or become Notifications, and it is never seated for a duel. What
     the account had sent is withdrawn when no live tab is left. Back in the
     shell, the provider attaches again and gets what is still pending. */
  socket.on('realtime:detach', () => {
    if (!allow(userId, 'realtime:attach', 60, 60_000)) return
    if (!detachPresence(socket)) return
    if (liveSocketsOf(userId).length === 0) withdrawChallengesFrom(userId)
  })
  socket.on('realtime:attach', () => {
    if (!allow(userId, 'realtime:attach', 60, 60_000)) return
    if (!attachPresence(socket)) return
    deliverPendingChallenges(socket)
    deliverPendingInvites(socket)
  })
}

export function startRealtime(): void {
  startPresenceLoop()
}
