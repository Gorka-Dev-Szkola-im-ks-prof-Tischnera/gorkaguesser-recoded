'use client'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { GuessPinDecor } from '@/components/guessPins'
import FloorPlanCanvas, { type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { FloorTabs, planName } from '@/components/redesign/map/PlanParts'
import { BUILDINGS, buildingOf, floorLabel, type Building, type Floor, type PlanSpot } from '@/lib/constants'
import { faceOf } from '@/lib/redesign/faces'
import type { PlayerRoundResult } from '@/lib/versusTypes'
import { nameOf } from './lobby/people'
import { MY_COLOR, pinColor, sortRows } from './match/seats'

/** The whole plan first, then it closes in on the pins: a metre is five pixels wide on a phone. */
const CLOSE_IN = { after: 1100, most: 2.6 }
const DECOR = { w: 34, h: 40 }

interface Shot {
  r: PlayerRoundResult
  x: number
  y: number
  building: Building
  floor: Floor
  color: string
}

/** The plan after a round: where the photo was taken, everybody's face where they shot and a line from each to the place. */
export default function RoundResultsMap({ spot, rows, username }: { spot: PlanSpot; rows: readonly PlayerRoundResult[]; username: string }) {
  const answer = spot.floor as Floor
  const [{ building, floor }, look] = useState<{ building: Building; floor: Floor }>({ building: spot.building, floor: answer })
  const [command, setCommand] = useState<ViewCommand | null>(null)

  // In the order of the table, so a pin and its row have the same colour everywhere; you are drawn last and lie on top.
  const shots = useMemo<Shot[]>(() => {
    let k = 0
    return sortRows(rows)
      .flatMap((r) => {
        const color = r.username === username ? MY_COLOR : pinColor(k++)
        return r.guessX !== undefined && r.guessY !== undefined && r.guessFloor ? [{ r, x: r.guessX, y: r.guessY, building: buildingOf(r.guessBuilding), floor: r.guessFloor as Floor, color }] : []
      })
      .sort((a, b) => Number(a.r.username === username) - Number(b.r.username === username))
  }, [rows, username])

  const { x, y, building: home } = spot
  const atHome = (s: { building: Building; floor: Floor }) => s.building === home && s.floor === answer
  useEffect(() => {
    const near = shots.filter((s) => s.building === home && s.floor === answer)
    const t = setTimeout(() => setCommand({ type: 'fit', points: [{ x, y }, ...near], most: CLOSE_IN.most, seq: 1 }), CLOSE_IN.after)
    return () => clearTimeout(t)
  }, [shots, home, answer, x, y])

  /** the floors anybody shot on, and the one of the photo, building by building */
  const sheets = BUILDINGS.map((b) => ({ building: b, floors: [...new Set([...(b === home ? [answer] : []), ...shots.filter((s) => s.building === b).map((s) => s.floor)])].sort((a, b) => a - b) })).filter((s) => s.floors.length)
  const mine = shots.find((s) => s.r.username === username)
  const here = shots.filter((s) => s.building === building && s.floor === floor)
  const onAnswer = atHome({ building, floor })
  return (
    <FloorPlanCanvas
      building={building}
      floor={floor}
      head={null}
      legend={false}
      labelsFrom={1.6}
      scaleBar={false}
      zoomControls="inside"
      viewCommand={command}
      label={`${planName(building, floor)} ze strzałami wszystkich graczy. Strzałki przesuwają, plus i minus przybliżają.`}
      corner={(
        <>
          <span className="wp2-chip">Zdjęcie z {floorLabel(home, answer)}</span>
          {(sheets.length > 1 || sheets[0].floors.length > 1) && (
            <div className="wp8-floors wp8-hit">
              {sheets.map((s) => (
                <FloorTabs key={s.building} building={s.building} floors={s.floors} floor={s.building === building ? floor : null} marks={mine && mine.building === s.building && !atHome(mine) ? [mine.floor] : []} markLabel=", tu jest twój strzał" hit={s.building === home ? answer : null} onPick={(f) => look({ building: s.building, floor: f })} />
              ))}
            </div>
          )}
        </>
      )}
      overlay={(api) => {
        const goal = onAnswer ? api.toScreen(x, y) : null
        return (
          <>
            {goal && here.map(({ r, color, ...p }) => {
              const from = api.toScreen(p.x, p.y)
              const [dx, dy] = [goal.left - from.left, goal.top - from.top]
              return <span key={r.username} aria-hidden className="mline wp8-line" style={{ ...from, width: Math.hypot(dx, dy), transform: `rotate(${Math.atan2(dy, dx)}rad)`, '--pc': color } as CSSProperties} />
            })}
            {goal && <span className="vtrue" role="img" aria-label={`Tu zrobiono zdjęcie, ${floorLabel(home, answer)}`} style={goal}><span aria-hidden className="ic ic-check" /></span>}
            {here.map(({ r, color, ...p }, k) => (
              <span key={r.username} className="wp8-shot" style={{ ...api.toScreen(p.x, p.y), '--pc': color } as CSSProperties}>
                {r.pinEffect && <span className="wp8-decor" style={{ width: DECOR.w, height: DECOR.h }}><GuessPinDecor effect={r.pinEffect} width={DECOR.w} height={DECOR.h} /></span>}
                <span className="vpin" role="img" aria-label={`Strzał: ${r.username === username ? 'ty' : nameOf(r)}`} style={{ backgroundImage: `url("${faceOf(r.avatarUrl, r.username)}")`, animationDelay: `${150 + k * 130}ms` }} />
              </span>
            ))}
          </>
        )
      }}
    />
  )
}
