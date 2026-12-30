'use client'

import type { CSSProperties } from 'react'
import { Btn, Section } from '@/components/redesign/ui'
import { COOP_LEVELS, COOP_LEVEL_ORDER, MODE_RULES, modeRule } from '@/lib/versusModes'
import type { CoopLevel, Gamemode } from '@/lib/versusTypes'
import { Choice, radio, radioKeys } from '../Choice'
import { roundsText } from '../lobby/roomForm'
import { MODE_FACES, modeFace } from '../versusMeta'

const colour = (color: string) => ({ '--mc': color }) as CSSProperties

/** The eight modes as big tiles. */
export function ModePicker({ value, onPick }: { value: Gamemode; onPick: (mode: Gamemode) => void }) {
  return (
    <>
      <Section name="Własny pokój" note="Najpierw wybierz tryb" />
      <div className="modes" role="radiogroup" aria-label="Tryb gry" onKeyDown={radioKeys}>
        {MODE_FACES.map((m) => (
          <div key={m.id} className={`mdw ${m.id === value ? 'on' : ''}`}>
            <button {...radio(m.id === value)} className="md" data-sfx={m.id === value ? 'none' : 'tab'} onClick={() => m.id !== value && onPick(m.id)}>
              <span aria-hidden className="mdi" style={colour(m.color)}><span className={`ic ${m.icon}`} /></span><b>{MODE_RULES[m.id].label}</b><small>{MODE_RULES[m.id].short}</small>
            </button>
          </div>
        ))}
      </div>
    </>
  )
}

/** What a room of this mode starts with, as short facts. The reward goes last: that chip is the yellow one. */
function facts(mode: Gamemode): string[] {
  const { defaults, maxPlayers, hp, roundsAreCap, gemBonus, gemBonusWinnersOnly } = MODE_RULES[mode]
  return [
    maxPlayers === 2 ? '2 graczy' : `Do ${Math.min(10, maxPlayers)} graczy`,
    hp ? `${defaults.startHp} HP` : null,
    roundsAreCap ? (defaults.rounds > 0 ? `Limit ${defaults.rounds} rund` : 'Do ostatniego') : roundsText(defaults.rounds),
    `${defaults.timePerRound} s na rundę`,
    gemBonus ? `+${gemBonus}% diamentów${gemBonusWinnersOnly ? ' dla wygranych' : ''}` : null,
  ].filter((f) => f !== null)
}

export interface ModeDetailsProps {
  mode: Gamemode
  level: CoopLevel
  busy: boolean
  onLevel: (level: CoopLevel) => void
  /** a room with the mode's own settings, at once */
  onCreate: () => void
  /** everything set beforehand, the name and the lock included */
  onSetUp: () => void
  onBots: () => void
}

/** The rules of the picked mode and the way into a room of it. */
export function ModeDetails({ mode, level, busy, onLevel, onCreate, onSetUp, onBots }: ModeDetailsProps) {
  const rules = MODE_RULES[mode]
  return (
    <div className="card2 mdet">
      <span className="rtape" style={{ margin: 0, alignSelf: 'flex-start', background: modeFace(mode).color }}>{rules.short}</span>
      <h2>{rules.label}</h2>
      <p>{modeRule(mode, rules.defaults)}</p>
      <div className="drops" role="group" aria-label="Ustawienia startowe">{facts(mode).map((f) => <span key={f}>{f}</span>)}</div>
      {rules.coop && (
        <>
          <Choice cls="seg wp7-flat" label="Jak gra Węglarz" options={COOP_LEVEL_ORDER.map((v) => ({ value: v, name: COOP_LEVELS[v].label }))} value={level} onPick={onLevel} />
          <small className="gnote">{COOP_LEVELS[level].hint}</small>
        </>
      )}
      <div className="cta">
        <Btn off={busy} onClick={() => !busy && onCreate()}>{busy ? 'Tworzę…' : 'Stwórz pokój'}</Btn>
        {rules.botMatch && <button type="button" className="lnk" onClick={onBots}><span aria-hidden className="ic i-robot" />Zagraj z botem</button>}
        <button type="button" className="lnk" onClick={onSetUp}><span aria-hidden className="ic i-gear" />Ustaw wszystko od razu</button>
      </div>
      <small className="gnote">Rundy, czas i modyfikatory ustawisz też w pokoju.</small>
    </div>
  )
}
