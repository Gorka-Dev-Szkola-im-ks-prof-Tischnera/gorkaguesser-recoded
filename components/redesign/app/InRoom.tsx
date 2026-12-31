'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { getVersusSocket, hasStoredSeat, leaveVersusRoom, useVersusSession } from '@/features/versus/versusSocket'
import { Btn, BtnLink } from '../ui'
import { useLayout } from '../useLayout'
import { Over } from './Over'

/**
 * "You still sit in room K7X2QP": the way back to a Versus room from any other page. The connection outlives the page
 * (features/versus/versusSocket), so somebody can look at the shop while the room fills up.
 * It draws nothing without a seat, and never opens a connection just to find out.
 */
export function InRoom() {
  const pathname = usePathname()
  const { phone } = useLayout()
  const inRoom = useVersusSession((s) => s.inRoom)
  const code = useVersusSession((s) => s.roomCode)
  const room = useVersusSession((s) => s.room)
  const connected = useVersusSession((s) => s.connected)

  // After a hard reload the seat is in sessionStorage but nothing is connected yet.
  useEffect(() => {
    if (!inRoom && hasStoredSeat()) getVersusSocket()
  }, [inRoom])

  if (!inRoom || !code || pathname.startsWith('/versus')) return null
  const players = room?.players ?? []
  const seats = room?.settings?.maxPlayers ?? players.length
  const what = !connected ? 'Wracam do pokoju…' : room?.status === 'playing' ? 'Gra trwa' : `W środku: ${players.length} z ${seats}`
  return (
    <Over layer="dock">
      <section
        aria-label="Twój pokój"
        className="inroom"
        style={phone ? { left: 12, right: 12, bottom: 'calc(128px + var(--safe-b, 0px))' } : { right: 24, bottom: 24, width: 390 }}
      >
        <div className="froom">
          <span aria-hidden className="ic ic-fist" />
          <span className="gg-grow"><b>Pokój {code}</b><small role="status">{what}</small></span>
          <Btn tone="c" small onClick={leaveVersusRoom}>Wyjdź</Btn>
          <BtnLink tone="l" small href="/versus">Wróć</BtnLink>
        </div>
      </section>
    </Over>
  )
}
