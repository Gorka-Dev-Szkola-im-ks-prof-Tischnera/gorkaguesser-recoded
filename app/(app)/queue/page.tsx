import { redirect } from 'next/navigation'

/**
 * `/queue` was a second, socket-free matchmaker — and it could never match
 * anyone.
 *
 * It polled `GET /api/game/quickplay`, which filters `isPrivate: false`, while
 * the socket's quick match creates its rooms with `isPrivate: true` and
 * `currentPlayers: 2` (lib/socket.ts). The poll was structurally incapable of
 * seeing one, so after ten seconds it gave up and pushed the player into a
 * *solo* game — which is not what anybody who pressed "Szybka gra" asked for.
 *
 * The real matchmaker lives in the socket, on `/versus`. This route now forwards
 * there and lets `?quick=1` join the queue on arrival; if nobody turns up inside
 * 25 seconds the server offers a bot instead of a solo game.
 *
 * Kept as a redirect rather than deleted: the link is in the wild — HomeHero
 * pointed at it, and players have it bookmarked.
 */
export default function QueuePage() {
  redirect('/versus?quick=1')
}
