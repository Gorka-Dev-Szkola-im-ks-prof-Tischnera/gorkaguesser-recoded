'use client'

import type { CSSProperties, ReactNode } from 'react'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { COOP_LEVELS, COOP_LEVEL_ORDER, MODE_RULES } from '@/lib/versusModes'
import { allowedPowerUps } from '@/lib/versusPowerUps'
import type { Gamemode } from '@/lib/versusTypes'
import { Choice, radio, radioKeys } from '../Choice'
import { POWER_UP_LOOK } from '../match/usePowerUps'
import { MODE_FACES } from '../versusMeta'
import { HP_STOPS, RESTRICTIONS, STRESS_STOPS, TIME_STOPS, hpHint, modeHint, presets, roundStops, roundsHint, roundsText, seatStops, stepFrom, timeText, uses, type RoomDraft, type Stops } from './roomForm'

const MODIFIER_ICONS: Record<ModifierKey, string> = {
  pixelated: 'y-px', grayscale: 'i-moon', fog_of_war: 'i-wind', cropped_view: 'ic-puzzle', zoomed_in: 'i-target', mirror: 'i-glasses', inverted: 'i-sun', tighter_guess: 'ic-pin',
}

const face = (color: string) => ({ '--mc': color }) as CSSProperties

function Group({ name, hint, wide, children }: { name: string; hint?: string; /** both columns of a computer's sheet */ wide?: boolean; children: ReactNode }) {
  return <div className={`setg ${wide ? 'wp7-wide' : ''}`}><small className="optk">{name}{hint && <em>{hint}</em>}</small>{children}</div>
}

/** A value the mode does not let anybody change. */
function Fixed({ name, hint, children }: { name: string; hint: string; children: ReactNode }) {
  return <Group name={name} hint={hint}><div className="segx"><span className="wp7-fixed">{children}</span></div></Group>
}

/** A number with its common values as buttons, and "-" and "+" at the ends for all the others. */
function Range({ name, hint, stops, value, text, onPick }: { name: string; hint?: string; stops: Stops; value: number; text: (n: number) => ReactNode; onPick: (n: number) => void }) {
  const [less, more] = [stepFrom(stops, value, -1), stepFrom(stops, value, 1)]
  const order = (n: number) => (n === 0 ? Infinity : n)
  const shown = stops.quick.includes(value) ? stops.quick : [...stops.quick, value].sort((a, b) => order(a) - order(b))
  const end = (to: number | null, sign: string, label: string) => (
    <button type="button" className="wp7-end" aria-label={`${name}: ${label}`} aria-disabled={to === null} data-sfx={to === null ? 'none' : 'tick'} onClick={() => to !== null && onPick(to)}>{sign}</button>
  )
  return (
    <Group name={name} hint={hint}>
      <div className="wp7-range">
        {end(less, '-', 'mniej')}
        <Choice label={name} options={shown.map((n) => ({ value: n, name: text(n) }))} value={value} onPick={onPick} />
        {end(more, '+', 'więcej')}
      </div>
    </Group>
  )
}

/** Every setting of a room, and only those the chosen mode uses. `role` decides which of them this player may touch. */
export function RoomForm({ draft: s, role, bot = false, put, pickMode, onPowerUps, top }: {
  draft: RoomDraft
  /** `guest`: only what a proposal may carry */
  role: 'host' | 'guest'
  /** a rated match against a bot: two modes, two seats, no power-ups */
  bot?: boolean
  put: (patch: Partial<RoomDraft>) => void
  pickMode: (mode: Gamemode) => void
  /** opens the page about what they do */
  onPowerUps?: () => void
  /** before the rest: name and privacy of a new room */
  top?: ReactNode
}) {
  const rules = MODE_RULES[s.gamemode]
  const host = role === 'host'
  const gems = RESTRICTIONS.find((r) => r.id === s.restriction)?.gems ?? 0
  const toggle = (key: ModifierKey) => put({ modifiers: s.modifiers.includes(key) ? s.modifiers.filter((m) => m !== key) : [...s.modifiers, key] })

  return (
    <>
      {top}
      <Group name="Na szybko" wide>
        <div className="segx" role="group" aria-label="Gotowe zestawy">
          {presets(s.gamemode).map((p) => {
            const on = p.rounds === s.rounds && p.timePerRound === s.timePerRound
            return <button key={p.name} type="button" className={on ? 'on' : ''} aria-pressed={on} data-sfx={on ? 'none' : 'tab'} onClick={() => !on && put({ rounds: p.rounds, timePerRound: p.timePerRound })}>{p.name} · {p.rounds ? `${p.rounds} × ` : ''}{p.timePerRound} s</button>
          })}
        </div>
      </Group>
      <Group name="Tryb" hint={bot ? 'z botem zagrasz w te dwa' : modeHint(s.gamemode)} wide>
        <div className="mgrid" role="radiogroup" aria-label="Tryb" onKeyDown={radioKeys}>
          {MODE_FACES.filter((m) => !bot || MODE_RULES[m.id].botMatch).map((m) => {
            const on = m.id === s.gamemode
            return (
              <button key={m.id} {...radio(on)} className={`mg ${on ? 'on' : ''}`} data-sfx={on ? 'none' : 'tab'} onClick={() => !on && pickMode(m.id)} style={face(m.color)}>
                <span aria-hidden className="mgi"><span className={`ic ${m.icon}`} /></span><span className="gg-grow"><b>{MODE_RULES[m.id].label}</b><small>{MODE_RULES[m.id].short}</small></span>
              </button>
            )
          })}
        </div>
        {rules.teams && <small className="gnote">Klasę bierzemy z GorkaAPI albo z klanu klasowego. Kto jej nie ma, wybiera ją w pokoju.</small>}
      </Group>

      <Range name={rules.roundsAreCap ? 'Limit rund' : 'Rundy'} hint={roundsHint(s)} stops={roundStops(s.gamemode, bot)} value={s.rounds} text={(n) => n || roundsText(0)} onPick={(rounds) => put({ rounds })} />
      {rules.fixedTime
        ? <Fixed name="Czas na rundę" hint={`w Blitzu zawsze ${rules.fixedTime} s`}>{rules.fixedTime} s</Fixed>
        : <Range name="Czas na rundę" stops={TIME_STOPS} value={s.timePerRound} text={timeText} onPick={(timePerRound) => put({ timePerRound })} />}
      {uses(s.gamemode, 'startHp') && <Range name="Start HP" hint={hpHint(s.gamemode)} stops={HP_STOPS} value={s.startHp} text={(n) => n} onPick={(startHp) => put({ startHp })} />}
      {uses(s.gamemode, 'coopLevel') && (
        <Group name="Jak gra Węglarz">
          <Choice label="Jak gra Węglarz" options={COOP_LEVEL_ORDER.map((id) => ({ value: id, name: COOP_LEVELS[id].label }))} value={s.coopLevel} onPick={(coopLevel) => put({ coopLevel })} />
          <small className="gnote">{COOP_LEVELS[s.coopLevel].hint}</small>
        </Group>
      )}
      {host && !bot && (uses(s.gamemode, 'maxPlayers')
        ? <Range name="Miejsca" hint={rules.coop ? 'grają co najmniej dwie osoby, Węglarz siada obok' : undefined} stops={seatStops(s.gamemode)} value={s.maxPlayers} text={(n) => n} onPick={(maxPlayers) => put({ maxPlayers })} />
        : <Fixed name="Miejsca" hint="jeden na jednego">{rules.maxPlayers}</Fixed>)}
      {host && !bot && (
        <Group name="Power-upy" hint="każdy może je wyłączyć u siebie">
          <Choice label="Power-upy" options={[{ value: true, name: 'Włączone' }, { value: false, name: 'Wyłączone' }]} value={s.powerUps} onPick={(powerUps) => put({ powerUps })} />
          {onPowerUps && (
            <button type="button" className="pustr" onClick={onPowerUps} aria-label="Co robią power-upy w tym pokoju?">
              {allowedPowerUps({ ...s, powerUps: true }).map((id) => <span key={id} aria-hidden className={`ic ${POWER_UP_LOOK[id].icon}`} />)}<b>Co robią?</b>
            </button>
          )}
        </Group>
      )}
      {host && (
        <Group name="Utrudnienie" hint={gems ? `+${gems}% diamentów` : undefined}>
          <Choice label="Utrudnienie" options={RESTRICTIONS.map((r) => ({ value: r.id, name: r.name }))} value={s.restriction} onPick={(restriction) => put({ restriction })} />
          <small className="gnote">{RESTRICTIONS.find((r) => r.id === s.restriction)?.hint}</small>
        </Group>
      )}
      {host && uses(s.gamemode, 'guessStress') && (
        <Group name="Guess Stress" hint={s.guessStress ? undefined : 'strzał skraca czas reszcie'}>
          <Choice label="Guess Stress" options={[{ value: true, name: 'Włączony' }, { value: false, name: 'Wyłączony' }]} value={s.guessStress} onPick={(guessStress) => put({ guessStress })} />
        </Group>
      )}
      {host && s.guessStress && <Range name="Strzał zabiera reszcie" stops={STRESS_STOPS} value={s.guessStressPercent} text={(n) => `${n}%`} onPick={(guessStressPercent) => put({ guessStressPercent })} />}
      <Group name="Modyfikatory" hint="więcej XP i monet za rundę" wide>
        <div className="mgrid" role="group" aria-label="Modyfikatory">
          {(Object.keys(MODIFIERS) as ModifierKey[]).map((key) => {
            const [m, on] = [MODIFIERS[key], s.modifiers.includes(key)]
            return (
              <button key={key} type="button" className={`mg ${on ? 'on' : ''}`} aria-pressed={on} data-sfx={on ? 'off' : 'on'} onClick={() => toggle(key)} style={face(on ? '#ffd02e' : '#c9a6ff')}>
                <span aria-hidden className="mgi"><span className={`ic ${MODIFIER_ICONS[key]}`} /></span><span className="gg-grow"><b>{m.label}</b><small>{m.description}, +{Math.round(m.xpBoost * 100)}%</small></span>
              </button>
            )
          })}
        </div>
      </Group>
      {!host && <small className="gnote wp7-wide">Miejsca, power-upy i utrudnienie ustawia tylko host.</small>}
    </>
  )
}
