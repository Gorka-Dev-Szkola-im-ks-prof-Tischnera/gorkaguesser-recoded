'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Btn } from '@/components/redesign/ui'
import { passXpToReach, SEASON_TRACK_LENGTH, type PassProgress } from '@/lib/seasonPass'
import { LevelRow } from './LevelRow'
import type { PassReward } from './types'

/** Levels on the screen at once. Only these are drawn: a hundred live frames and themes are too much for a phone. */
const GROUP = 20
/** From this many taken in a row they fold into one line. */
const FOLD = 3
/** Free space kept under the current level: the dock of a phone covers the bottom of the list. */
const ROOM = 150

/** How far down something lies, by offsets: a box would tell where it is while the page still flies in. */
const topOf = (el: Element | null): number => (el instanceof HTMLElement ? el.offsetTop + topOf(el.offsetParent) : 0)

/**
 * The hundred levels on a school ruler, twenty at a time, opened on the player's own. The levels that were taken before this visit are
 * folded into one line; those taken now stay where they are, so nothing moves under the finger.
 */
export function Track({ phone, rewards, pass, fresh, onClaim, onClaimAll, onOpen }: {
  phone: boolean
  rewards: PassReward[]
  pass: PassProgress
  fresh: number | null
  onClaim: (r: PassReward, from: Element) => void
  onClaimAll: (waiting: PassReward[], from: Element) => void
  onOpen: (level: number) => void
}) {
  const [group, setGroup] = useState(() => Math.floor((pass.level - 1) / GROUP))
  const [unfolded, setUnfolded] = useState(false)
  const [before] = useState(() => new Set(rewards.filter((r) => r.claimed).map((r) => r.level)))
  const track = useRef<HTMLDivElement>(null)
  const opened = useRef(pass.level)

  // The current level is in view when the page opens.
  useLayoutEffect(() => {
    const page = document.getElementById('tresc')
    const row = track.current?.querySelector<HTMLElement>(`[data-level="${opened.current}"]`)
    if (page && row) page.scrollTop = topOf(row) - topOf(page) + row.offsetHeight + ROOM - page.clientHeight
  }, [])

  // The line that was pressed is gone after this: the focus goes to the first level it held.
  const unfold = () => {
    flushSync(() => setUnfolded(true))
    track.current?.querySelector<HTMLElement>('.rw')?.focus({ preventScroll: true })
  }

  const waiting = rewards.filter((r) => !r.claimed && r.level <= pass.level)
  const byLevel = new Map(rewards.map((r) => [r.level, r]))
  const first = group * GROUP + 1
  const last = Math.min(SEASON_TRACK_LENGTH, first + GROUP - 1)
  let foldTo = first - 1
  while (foldTo < last && before.has(foldTo + 1)) foldTo++
  const folded = !unfolded && foldTo - first + 1 >= FOLD
  const levels = Array.from({ length: last - (folded ? foldTo : first - 1) }, (_, k) => (folded ? foldTo + 1 : first) + k)

  return (
    <section aria-label="Tor nagród">
      <div className="sec" style={{ alignItems: 'center' }}>
        <span className="stks"><h2 className="tp">Tor nagród</h2></span>
        {waiting.length > 0
          ? <Btn tone="y" small onClick={(e) => onClaimAll(waiting, e.currentTarget)}>Odbierz wszystko<span className="wp5-n">{waiting.length}</span></Btn>
          : <small>{rewards.filter((r) => r.claimed).length} z {rewards.length} odebranych{phone ? '' : ' · każdy XP z gry to też punkt karnetu'}</small>}
      </div>
      <span className="jumpw">
        <span className="jump" role="group" aria-label="Skocz do poziomów">
          {Array.from({ length: Math.ceil(SEASON_TRACK_LENGTH / GROUP) }, (_, k) => {
            const from = k * GROUP + 1
            const to = Math.min(SEASON_TRACK_LENGTH, from + GROUP - 1)
            const hot = waiting.filter((r) => r.level >= from && r.level <= to).length
            return (
              <button key={k} type="button" data-sfx="tab" className={k === group ? 'on' : ''} aria-pressed={k === group} onClick={() => setGroup(k)}>
                {from}-{to}{hot > 0 && k !== group && <i className="wp5-dot" role="img" aria-label={`do odebrania: ${hot}`} />}
              </button>
            )
          })}
        </span>
      </span>
      <div ref={track} className="track">
        {folded && (
          <div className="lv in fold">
            <span className="num">{foldTo}</span>
            <div className="rww">
              <button type="button" className="rw" data-sfx="map" onClick={unfold}>
                <span aria-hidden className="ic ic-check" style={{ width: 24, height: 24 }} />
                <span className="gg-grow"><b>Poziomy {first} do {foldTo}</b><small>Odebrane · pokaż</small></span>
              </button>
            </div>
          </div>
        )}
        {levels.map((level) => (
          <LevelRow
            key={level}
            level={level}
            reward={byLevel.get(level) ?? null}
            reached={level <= pass.level}
            here={level === pass.level}
            fresh={fresh !== null && byLevel.get(level)?.id === fresh}
            lack={Math.max(0, passXpToReach(level) - pass.seasonXp)}
            onClaim={onClaim}
            onOpen={onOpen}
          />
        ))}
      </div>
    </section>
  )
}
