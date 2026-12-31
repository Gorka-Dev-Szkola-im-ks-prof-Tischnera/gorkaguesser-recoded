'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AppIsland } from '@/components/redesign/app/AppIsland'
import { useGuestNick } from '@/components/redesign/app/guest'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { sfx } from '@/lib/redesign/sfx'
import { DeskDock, DeskRail, Go, PhoneDock } from './Bar'
import { CodeField, GuestLinks, NickField, PerksRail, RankNote, RoomLine } from './GuestCards'
import { Moment } from './Moment'
import { GUEST_MODES, type ModeId } from './modes'
import { PlayWall } from './PlayWall'
import { isRoomCode, type RoomLook } from './room'
import { DeskStage, PhoneStage } from './Stage'
import { useFirst } from './useFirst'
import { usePlay } from './usePlay'
import { useRoomCode } from './useRoomCode'

/** Joining a room as a guest. Resolves with a seat, as the way into its lobby; rejects with the reason, in words for the player. */
export type JoinRoom = (code: string, nick: string, signal: AbortSignal) => Promise<() => void>

/**
 * The play screen for somebody without an account: `/`, `/home` and, with the code of an invitation, `/versus/<code>`. Solo and a room by
 * its code are open, everything else has a padlock and says why.
 */
export function GuestPlay({ start = 'solo', heading, front = false, code: invited = '', room: known, atRoom = false, onJoin }: {
  start?: ModeId
  /** the page's heading. It is read out and indexed, not drawn: the lettering is the heading everybody else sees */
  heading: string
  /** the front page of the site: all the small links */
  front?: boolean
  /** the room of an invitation, in capitals */
  code?: string
  /** what is known about that room, null when there is none */
  room?: RoomLook | null
  /** this is the address of the room itself: GRAJ joins here, or leads to the sign-in when there is no `onJoin` */
  atRoom?: boolean
  onJoin?: JoinRoom
}) {
  const router = useRouter()
  const { phone, scale, height } = useLayout()
  const first = useFirst()
  const { shown } = useGuestNick()
  const { code, room, type } = useRoomCode(invited, known)
  const [shy, setShy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const signIn = atRoom && !onJoin

  const modes = useMemo(
    () => GUEST_MODES.map((m) => (m.id === 'versus' ? { ...m, href: isRoomCode(code) ? `/versus/${code}` : '', doing: `Kod ${code}`, found: onJoin && m.found, blurb: invited ? 'Zaproszenie do pokoju' : m.blurb } : m)),
    [code, invited, onJoin],
  )

  useEffect(() => {
    if (!shy) return
    const t = window.setTimeout(() => setShy(false), 700)
    return () => window.clearTimeout(t)
  }, [shy])

  const play = usePlay({
    modes,
    start: invited ? 'versus' : start,
    fixed: !!invited,
    guest: true,
    /** GRAJ in Versus needs a room first: it points at the code instead of doing nothing. */
    hold: (mode) => {
      if (mode.id !== 'versus') return false
      if (room === '' || room === 'none' || (typeof room === 'object' && room.state !== 'open')) {
        setShy(true)
        sfx.play('nope')
        field.current?.focus({ preventScroll: true })
        return true
      }
      if (!signIn) return false
      router.push(`/login?callbackUrl=${encodeURIComponent(`/versus?join=${code}`)}`)
      return true
    },
    enter: (mode, signal) => (mode.id === 'versus' && onJoin ? onJoin(code, shown, signal) : Promise.resolve(() => router.push(mode.href))),
  })

  const versus = play.mode.id === 'versus'
  const busy = play.phase !== 'idle'
  const tape = play.mode.blurb
  const go = (
    <Go
      phone={phone}
      word={versus ? 'DOŁĄCZ' : 'GRAJ'}
      short={versus && signIn ? 'PO ZALOGOWANIU' : play.mode.short}
      label={versus ? `Dołącz do pokoju${code && ` ${code}`}${signIn ? ', po zalogowaniu' : ''}` : `Graj: ${play.mode.name}`}
      onPlay={play.play}
    />
  )
  const codeField = <CodeField code={code} room={room} shy={shy} field={field} onType={type} onEnter={play.play} />
  const line = <RoomLine room={room} shy={shy} />
  return (
    <main id="tresc" tabIndex={-1}>
      <Screen
        cls={`${phone ? 's-play-ph' : 's-play-dt'} pl-guest m-${play.mode.id} ${first ? 'pl-first' : ''}`}
        wall={<PlayWall tint={play.mode.id} guest links={front} />}
        still={busy}
        style={typeof scale === 'number' ? ({ '--pl-h': height } as CSSProperties) : undefined}
        overlay={<Moment play={play} phone={phone} tape={tape} />}
      >
        <div inert={busy} style={{ display: 'contents' }}>
          <h1 className="sr-only">{heading}</h1>
          <AppIsland />
          {phone ? (
            <>
              <PhoneStage play={play} guest tape={tape} />
              <section className="gcard plcard" aria-label="Zanim zagrasz">
                <NickField />
                {versus ? <>{codeField}{line}</> : <RankNote />}
              </section>
              <GuestLinks phone all={front} />
              <PhoneDock guest>{go}</PhoneDock>
            </>
          ) : (
            <>
              <DeskRail guest />
              <DeskStage play={play} guest tape={tape}>
                <DeskDock space={play.cap === 'space'}>
                  <div className="gcard plcard" style={{ left: 18, top: 50 }}><NickField /></div>
                  <div className="gcard plcard" style={{ right: 18, top: 49 }}>{versus ? codeField : <RankNote short />}</div>
                  {go}
                  {versus && line}
                </DeskDock>
              </DeskStage>
              <PerksRail />
              <GuestLinks phone={false} all={front} />
            </>
          )}
        </div>
      </Screen>
    </main>
  )
}
