'use client'

import { useEffect, useRef, useState } from 'react'
import { floorName } from '@/components/redesign/map/PlanParts'
import { Btn } from '@/components/redesign/ui'
import { useDialog } from '@/components/redesign/useDialog'
import { viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import { floorLabel, type Floor } from '@/lib/constants'
import { plural } from '@/lib/mapCoverage'
import type { Gamemode } from '@/lib/versusTypes'
import type { PlayedRound, RoundPhoto } from './matchLog'
import { RoundSheet } from './RoundSheet'
import { points } from './seats'

const photoStyle = (photo: RoundPhoto | undefined) => (photo ? { backgroundImage: `url("${viewerPanoramaUrl(photo.imageUrl)}")` } : undefined)
const shortFloor = (r: PlayedRound) => floorLabel(r.spot.building, r.spot.floor as Floor)
const longFloor = (r: PlayedRound) => floorName(r.spot.building, r.spot.floor as Floor)

/** Where a photo was taken. The plan knows whether it was a corridor or a classroom; that geometry is heavy, so it is read only here. */
function Place({ round, photo }: { round: PlayedRound; photo: RoundPhoto | undefined }) {
  const [room, setRoom] = useState<string | null>(null)
  const { spot } = round
  useEffect(() => {
    // Only the school's rooms are drawn with their shapes; the gym is its floor.
    if (spot.building !== 'WF-1') return
    let on = true
    void import('@/lib/floorPlans').then(({ roomAt }) => {
      const at = roomAt(spot, spot.floor)
      if (on && at && at.kind !== 'niedostepne') setRoom(at.name)
    })
    return () => {
      on = false
    }
  }, [spot])
  return <div className="vrplace"><span aria-hidden className="pano" style={photoStyle(photo)} /><span><small>Tu zrobiono zdjęcie</small><b>{room ? `${room} · ${shortFloor(round)}` : longFloor(round)}</b></span></div>
}

/** "Gdzie to było?": every round of the match as a small photo. A tap opens what everybody shot in it. */
export function RoundsStrip({ rounds, photos, me, onOpen }: { rounds: PlayedRound[]; photos: Record<number, RoundPhoto>; me: string; onOpen: (round: number) => void }) {
  return (
    <div className="vrec" role="group" aria-label="Rundy tego meczu: miejsca i strzały wszystkich">
      <small>Gdzie to było? Kliknij rundę</small>
      <div className="vrecl">
        {rounds.map((r) => {
          const mine = r.rows.find((x) => x.username === me)
          return (
            <button key={r.round} type="button" className="vrc" data-sfx="open" aria-label={`Runda ${r.round}: ${longFloor(r)}${mine ? `, ${mine.score} ${plural(mine.score, 'punkt', 'punkty', 'punktów')}` : ''}. Pokaż strzały wszystkich`} onClick={() => onOpen(r.round)}>
              <span className="pano" style={photoStyle(photos[r.round])} /><i>{r.round}</i><b>{shortFloor(r)}</b><small>{mine ? `${points(mine.score)} pkt` : 'nie było cię'}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** One of those rounds: its photo, the plan and the table it had. */
export function RoundsAgain({ rounds, photos, at, onPick, onClose, username, gamemode, startHp }: {
  rounds: PlayedRound[]
  photos: Record<number, RoundPhoto>
  at: number
  onPick: (round: number) => void
  onClose: () => void
  username: string
  gamemode: Gamemode
  startHp: number
}) {
  const ref = useDialog(onClose)
  const now = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // In braces: newer browsers return a promise from it, and an effect may not.
    now.current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [at])
  const r = rounds.find((x) => x.round === at)
  if (!r) return null
  return (
    <>
      <div className="shade" style={{ zIndex: 50 }} onClick={onClose} />
      <RoundSheet
        sheetRef={ref}
        dialog
        tag={`Runda ${r.round} z ${rounds.at(-1)?.round ?? r.round}`}
        spot={r.spot}
        rows={r.rows}
        mode={r.mode}
        gamemode={gamemode}
        username={username}
        startHp={startHp}
        top={<Place key={r.round} round={r} photo={photos[r.round]} />}
        foot={(
          <div className="vrf">
            <div className="vrnav" role="group" aria-label="Runda">
              {rounds.map((x) => <button key={x.round} ref={x.round === at ? now : undefined} type="button" className={x.round === at ? 'on' : ''} data-sfx="tab" aria-pressed={x.round === at} aria-label={`Runda ${x.round}: ${longFloor(x)}`} onClick={() => onPick(x.round)}>{x.round}</button>)}
            </div>
            <Btn tone="k" small data-focus data-sfx="close" onClick={onClose}>Zamknij</Btn>
          </div>
        )}
      />
    </>
  )
}
