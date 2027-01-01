'use client'

import { useEffect, useRef } from 'react'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import type { PlanSpot } from '@/lib/constants'
import { plural } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import { GRANT_REASON_TEXT, POWER_UPS } from '@/lib/versusPowerUps'
import { DEFAULT_START_HP, type Gamemode, type PlayerRoundResult, type RoundModeInfo } from '@/lib/versusTypes'
import { MatchHud } from './match/MatchHud'
import { noteResult, useMatchLog } from './match/matchLog'
import { RoundSheet } from './match/RoundSheet'
import { roundStory } from './match/roundStory'
import { clock, sortRows, wasOut } from './match/seats'
import { POWER_UP_LOOK } from './match/usePowerUps'
import { usePowerUpStore } from './powerUpStore'
import { ReconnectOverlay } from './ReconnectOverlay'
import { useVersusSession } from './versusSocket'

interface VersusRoundResultsScreenProps {
  username: string
  socketDisconnected: boolean
  onGiveUp?: () => void
  roundNumber: number
  /** The round cap, or null in an elimination match without one. */
  totalRounds: number | null
  startHp?: number
  hpThreshold?: number | null
  roundPanorama: PlanSpot | null
  roundResults: PlayerRoundResult[]
  /** Seconds until the server moves on, or null once it has. */
  nextRoundIn: number | null
  showHp: boolean
  gamemode?: Gamemode
  /** What the round did in the mode's own terms. */
  mode?: RoundModeInfo | null
}

/** The server waits 5 s before the next round and 8 s before the podium; from here the seconds are counted out loud. */
const COUNT_FROM = 3
/** A shot that is worth this much sounds good even when somebody else was closer. */
const GOOD_SHOT = 250

/** The result of a round: everybody's shots on the plan, the table, what the mode made of it, and how long until it goes on. */
export function VersusRoundResultsScreen({
  username, socketDisconnected, onGiveUp, roundNumber, totalRounds, startHp = DEFAULT_START_HP, hpThreshold, roundPanorama, roundResults,
  nextRoundIn, showHp, gamemode = 'standard', mode = null,
}: VersusRoundResultsScreenProps) {
  const { phone, width, height } = useLayout()
  const roomCode = useVersusSession((s) => s.roomCode)
  const photo = useMatchLog((s) => (s.room === roomCode ? s.photos[roundNumber] : undefined))
  const grant = usePowerUpStore((s) => (s.grant?.round === roundNumber ? s.grant : null))
  const block = usePowerUpStore((s) => s.block)
  const shield = block?.round === roundNumber ? block.blocked : null
  const me = roundResults.find((r) => r.username === username)
  const place = sortRows(roundResults).findIndex((r) => r.username === username) + 1

  useEffect(() => {
    if (roomCode && roundPanorama && roundResults.length) noteResult(roomCode, { round: roundNumber, spot: roundPanorama, rows: roundResults, mode, shield })
  }, [roomCode, roundNumber, roundPanorama, roundResults, mode, shield])

  /* One round, one set of sounds: the shots, then what it did to you. */
  const heard = useRef(0)
  useEffect(() => {
    if (!me || heard.current === roundNumber) return
    heard.current = roundNumber
    sfx.play(me.guessFloor === undefined ? 'bell' : 'line')
    if (wasOut(me)) return
    if (me.eliminatedNow || (me.hpLost ?? 0) > 0) {
      sfx.play('hit', { at: 1.1 })
      sfx.play('bad', { at: 1.35 })
    } else sfx.play(place === 1 && me.score > 0 ? 'great' : me.score >= GOOD_SHOT ? 'good' : 'bad', { at: 0.8 })
  }, [me, place, roundNumber])
  useEffect(() => {
    if (nextRoundIn && nextRoundIn <= COUNT_FROM) sfx.play('beep', { rate: 1.24 - nextRoundIn * 0.08 })
  }, [nextRoundIn])

  // An elimination match has no round cap; it ends when one is left (or nobody).
  const last = (totalRounds !== null && roundNumber >= totalRounds) || (roundResults.some((r) => r.eliminated) && roundResults.filter((r) => !r.eliminated).length < 2)
  const story = roundStory(mode, roundResults, username, shield, !last)
  const tag = [
    `Runda ${roundNumber}${totalRounds !== null ? ` z ${totalRounds}` : ''}`,
    hpThreshold && `próg ${hpThreshold} pkt`,
  ].filter(Boolean).join(' · ')
  const said = [
    `Wynik rundy ${roundNumber}.`,
    me && !wasOut(me) && `Jesteś ${place}. z ${roundResults.length}, ${me.score} ${plural(me.score, 'punkt', 'punkty', 'punktów')}.`,
    me?.eliminatedNow && 'Odpadasz.',
    story?.lead,
    story?.detail,
  ].filter(Boolean).join(' ')

  return (
    <Screen
      cls="gm stg m-versus"
      wall={false}
      still
      behind={(
        <>
          <div className="wp8-pano" style={photo && { backgroundImage: `url("${viewerPanoramaUrl(photo.imageUrl)}")`, backgroundSize: 'auto 190%', backgroundPosition: '50% 45%' }} />
          <div aria-hidden className="vig" />
        </>
      )}
    >
      <div inert aria-hidden className="wp2-hud wp8-hud" style={{ width, height }}>
        <MatchHud phone={phone} round={roundNumber} total={totalRounds} rule={hpThreshold ? `Próg rundy: ${hpThreshold} pkt` : ''} value={(showHp ? me?.hp : me?.totalScore) ?? 0} unit={showHp ? 'HP' : 'pkt'} left={null} low={false} />
      </div>
      <div className="shade" style={{ zIndex: 50 }} />
      <main id="tresc" tabIndex={-1} className="wp8-hud" style={{ width, height }}>
        <p className="sr-only" role="status">{said}</p>
        <RoundSheet
          tag={tag}
          spot={roundPanorama}
          rows={roundResults}
          mode={mode}
          gamemode={gamemode}
          username={username}
          startHp={startHp}
          foot={(
            <div className="vrf">
              <div className="wp8-why">
                {grant && <p className="wp8-got" style={{ background: POWER_UP_LOOK[grant.key].color }}><span aria-hidden className={`ic ${POWER_UP_LOOK[grant.key].icon}`} /><span><b>Dostajesz: {POWER_UPS[grant.key].label}</b><small>{GRANT_REASON_TEXT[grant.reason]}</small></span></p>}
                {story && <small className="gnote">{story.detail ? <><b>{story.detail}</b> {story.lead}</> : story.lead}</small>}
              </div>
              <span className="wp8-next" role="timer">{last ? 'Podium' : 'Następna'} za <b>{nextRoundIn ? clock(nextRoundIn) : 'chwilę'}</b></span>
            </div>
          )}
        />
      </main>
      {socketDisconnected && <ReconnectOverlay onGiveUp={onGiveUp} />}
    </Screen>
  )
}
