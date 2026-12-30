'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { respondChallenge, respondInvite, useRealtimeStore } from '@/components/realtime'
import type { PendingChallengeIn, PendingInvite } from '@/components/realtime/realtimeStore'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { nick } from '@/features/people/Person'
import { sfx } from '@/lib/redesign/sfx'
import { Answers, Line } from './Line'

function Duel({ call: { id, from, ttlMs } }: { call: PendingChallengeIn }) {
  const [busy, setBusy] = useState(false)
  const answer = async (yes: boolean) => {
    if (busy) return
    setBusy(true)
    sfx.play(yes ? 'claim' : 'close')
    const res = await respondChallenge(id, yes)
    // accepted: the server opens the room and takes the challenge off every list
    if (!res?.ok) setBusy(false)
    else if (!yes) say(`Odrzucono wyzwanie od ${nick(from)}`, { sound: null })
  }
  return (
    <Line who={from} icon="ic-fist" title="wyzywa Cię na pojedynek" when={`Teraz · masz ${Math.round(ttlMs / 1000)} sekund`} fresh>
      <Answers>
        <Btn small data-sfx="none" off={busy} aria-label={`Przyjmij wyzwanie od ${nick(from)}`} onClick={() => void answer(true)}>Przyjmij</Btn>
        <Btn tone="c" small className="wp6-ink" data-sfx="none" off={busy} aria-label={`Odrzuć wyzwanie od ${nick(from)}`} onClick={() => void answer(false)}>Odrzuć</Btn>
      </Answers>
    </Line>
  )
}

function Room({ call: { id, from, modeLabel } }: { call: PendingInvite }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const answer = async (yes: boolean) => {
    if (busy) return
    setBusy(true)
    sfx.play(yes ? 'claim' : 'close')
    const res = await respondInvite(id, yes)
    setBusy(false)
    if (yes && res?.ok && res.roomCode) router.push(`/versus?join=${encodeURIComponent(res.roomCode)}`)
  }
  return (
    <Line who={from} icon="j-dice" title="zaprasza Cię do pokoju" when={`Teraz · ${modeLabel}`} fresh>
      <Answers>
        <Btn tone="l" small data-sfx="none" off={busy} aria-label={`Dołącz do pokoju: ${nick(from)}`} onClick={() => void answer(true)}>Dołącz</Btn>
        <Btn tone="c" small className="wp6-ink" data-sfx="none" off={busy} onClick={() => void answer(false)}>Nie teraz</Btn>
      </Answers>
    </Line>
  )
}

/** Challenges and invitations that wait for an answer this very moment. The server keeps no notification of them while the player is here. */
export function useLive() {
  const duels = useRealtimeStore((s) => s.incoming)
  const rooms = useRealtimeStore((s) => s.invites)
  const rows = [...duels.map((c) => ({ at: c.at, row: <Duel key={c.id} call={c} /> })), ...rooms.map((c) => ({ at: c.at, row: <Room key={c.id} call={c} /> }))]
  return rows.sort((a, b) => b.at - a.at).map((r) => r.row)
}
