import type { ReactNode, Ref } from 'react'
import RoundResultsMap from '@/features/versus/RoundResultsMap'
import type { PlanSpot } from '@/lib/constants'
import type { Gamemode, PlayerRoundResult, RoundModeInfo } from '@/lib/versusTypes'
import { RoundRows } from './RoundRows'
import { CoopBoard, TeamBoard } from './TeamBoard'

/**
 * A finished round on one sheet of paper: the plan with everybody's shots and the table. The result of a round and, after the match, going
 * through the rounds again are this same sheet with another foot.
 */
export function RoundSheet({ tag, spot, rows, mode, gamemode, username, startHp, top, foot, sheetRef, dialog }: {
  tag: string
  /** null when the server has not said where the photo was taken */
  spot: PlanSpot | null
  rows: readonly PlayerRoundResult[]
  mode: RoundModeInfo | null
  gamemode: Gamemode
  username: string
  startHp: number
  /** over the table: where it was */
  top?: ReactNode
  foot: ReactNode
  sheetRef?: Ref<HTMLDivElement>
  /** it can be closed: the rounds after the match */
  dialog?: boolean
}) {
  const mine = rows.find((r) => r.username === username)
  const Title = dialog ? 'h2' : 'h1'
  return (
    <div ref={sheetRef} className="vres wp8-sheet" role={dialog ? 'dialog' : undefined} aria-modal={dialog || undefined} aria-labelledby="wp8-round" style={{ zIndex: 51 }}>
      <span className="stks poptag"><Title id="wp8-round" className="tp">{tag}</Title></span>
      <div className="vresc">
        {spot && <div className="wp8-plan"><RoundResultsMap key={`${spot.building}-${spot.floor}-${spot.x}-${spot.y}`} spot={spot} rows={rows} username={username} /></div>}
        <div className="vrl" tabIndex={-1}>
          {top}
          {mode?.coop && <CoopBoard coop={mode.coop} />}
          {mode?.teams && <TeamBoard teams={mode.teams} mine={mine?.team ?? null} />}
          <div className="wp8-rows" role="list" aria-label="Wyniki rundy"><RoundRows building={spot?.building} rows={rows} me={username} gamemode={gamemode} startHp={startHp} /></div>
          {!rows.length && <p className="wp8-none">Nie ma wyników tej rundy.</p>}
        </div>
        {foot}
      </div>
    </div>
  )
}
