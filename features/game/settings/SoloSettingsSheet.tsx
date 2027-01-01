'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import { Btn, Sheet } from '@/components/redesign/ui'
import { Choice } from '@/features/versus/Choice'
import { calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime, calcXpBoost, MODIFIERS, type GameSettings, type ModifierKey } from '@/lib/gameSettings'
import { isRemembered, keepSettings, LIMITS, MODIFIER_KEYS, ROUNDS, savedSettings, TIMES } from './soloSettings'

const ICONS: Record<ModifierKey, string> = {
  pixelated: 'y-px', grayscale: 'i-moon', fog_of_war: 'i-wind', cropped_view: 'ic-puzzle', zoomed_in: 'i-target', mirror: 'i-glasses', inverted: 'i-sun', tighter_guess: 'ic-pin',
}

const percent = (share: number) => `+${Math.round(share * 100)}%`

function Group({ name, hint, children }: { name: string; hint?: string; children: ReactNode }) {
  return <div className="setg wp2-wide"><small className="optk">{name}{hint && <em>{hint}</em>}</small>{children}</div>
}

/** What the settings pay on top of the points, in the order they show up at the end of the game. */
function bonusOf(s: GameSettings): string {
  const [coins, xp, gems] = [calcCoinsBoost(s.modifiers), calcXpBoost(s.modifiers), calcGemsBoostFromRestriction(s.gamemode) + calcGemsBoostFromTime(s.timePerRound)]
  const parts = [
    coins > 0 && (coins === xp ? `${percent(coins)} monet i XP` : `${percent(coins)} monet, ${percent(xp)} XP`),
    gems > 0 && `${percent(gems)} gemów`,
  ].filter(Boolean)
  return parts.length ? `Bonus: ${parts.join(', ')}` : 'Utrudnij sobie grę, a zapłaci więcej.'
}

/**
 * Rounds, time and handicaps of a solo game: <SoloSettingsSheet open={open} onClose={close} />, in the `overlay` of any screen.
 * Every change is kept in this browser at once. GRAJ shows the sheet before every game until "Zapamiętaj mój wybór" is ticked; then a
 * game starts with what is kept here, and the sheet waits under the strip of tape. `onPlay` adds the button that starts right away.
 */
export function SoloSettingsSheet({ open, onClose, onPlay }: { open: boolean; onClose: () => void; onPlay?: (settings: GameSettings) => void }) {
  return open && <Settings onClose={onClose} onPlay={onPlay} />
}

function Settings({ onClose, onPlay }: { onClose: () => void; onPlay?: (settings: GameSettings) => void }) {
  const [s, setS] = useState(savedSettings)
  const [remember, setRemember] = useState(isRemembered)
  const put = (patch: Partial<GameSettings>) => {
    const next = { ...s, ...patch }
    setS(next)
    keepSettings(next, remember)
  }
  const gems = calcGemsBoostFromRestriction(s.gamemode)
  const fast = calcGemsBoostFromTime(s.timePerRound)

  return (
    <Sheet
      name="Ustawienia solo"
      note={remember ? 'GRAJ od razu zaczyna z tym wyborem' : 'Ustaw grę po swojemu'}
      onClose={onClose}
      width={660}
      footer={
        <>
          <label className="wp2-keep">
            <input type="checkbox" checked={remember} onChange={(e) => { setRemember(e.target.checked); keepSettings(s, e.target.checked) }} />
            <span><b>Zapamiętaj mój wybór</b><small>Zmienisz go pod napisem SOLO</small></span>
          </label>
          <small role="status">{bonusOf(s)}</small>
          {onPlay ? <Btn data-focus onClick={() => onPlay(s)}>Graj</Btn> : <Btn tone="y" onClick={onClose}>Gotowe</Btn>}
        </>
      }
    >
      <Group name="Rundy">
        <Choice label="Rundy" options={ROUNDS.map((n) => ({ value: n as number, name: n }))} value={s.rounds} onPick={(rounds) => put({ rounds })} />
      </Group>
      <Group name="Czas na rundę" hint={fast ? `${percent(fast)} gemów` : undefined}>
        <Choice label="Czas na rundę" options={TIMES.map((t) => ({ value: t.value as number, name: t.name }))} value={s.timePerRound} onPick={(timePerRound) => put({ timePerRound })} />
      </Group>
      <Group name="Utrudnienie" hint={gems ? `${percent(gems)} gemów` : undefined}>
        <Choice label="Utrudnienie" options={LIMITS} value={s.gamemode} onPick={(gamemode) => put({ gamemode })} />
        <small className="gnote">{LIMITS.find((l) => l.value === s.gamemode)?.hint}</small>
      </Group>
      <Group name="Modyfikatory" hint="więcej monet i XP">
        <div className="mgrid" role="group" aria-label="Modyfikatory">
          {MODIFIER_KEYS.map((key) => {
            const [m, on] = [MODIFIERS[key], s.modifiers.includes(key)]
            return (
              <button key={key} type="button" className={`mg ${on ? 'on' : ''}`} aria-pressed={on} data-sfx={on ? 'off' : 'on'} onClick={() => put({ modifiers: MODIFIER_KEYS.filter((k) => (k === key ? !on : s.modifiers.includes(k))) })} style={{ '--mc': on ? '#ffd02e' : '#c9a6ff' } as CSSProperties}>
                <span aria-hidden className="mgi"><span className={`ic ${ICONS[key]}`} /></span>
                <span className="gg-grow"><b>{m.label}</b><small>{m.description}, {percent(m.xpBoost)}</small></span>
              </button>
            )
          })}
        </div>
      </Group>
    </Sheet>
  )
}
