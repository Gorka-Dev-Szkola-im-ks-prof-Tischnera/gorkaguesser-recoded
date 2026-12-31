import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Btn } from '@/components/redesign/ui'
import { modeRule, modeRules } from '@/lib/versusModes'
import type { RoomSettings } from '@/lib/versusTypes'
import { POWER_UP_ORDER } from '@/lib/versusPowerUps'
import { POWER_UP_LOOK } from '../match/usePowerUps'
import { modeFace } from '../versusMeta'
import { footnote } from './people'
import { changedKeys, draftOf, settingName, settingText, uses, type RoomDraft, type SettingKey } from './roomForm'

/** How long a changed setting stands out. */
const NEW_MS = 1600

interface Props {
  settings: RoomSettings
  /** what the button does for this player; null where the settings are fixed */
  edit: { text: string; note: string; go: () => void } | null
  onPowerUps: () => void
}

/** What this room plays: the mode with its rule, and every setting that changes how a round goes. A setting that has just changed pops. */
export function SettingsCard({ settings, edit, onPowerUps }: Props) {
  const s = draftOf(settings)
  const fresh = useFresh(settings)
  const face = modeFace(s.gamemode)
  const more = footnote(settings)
  return (
    <div className="rww wp7-row"><div className="setcard">
      <div className="sethead">
        <span aria-hidden className="mdi" style={{ '--mc': face.color } as CSSProperties}><span className={`ic ${face.icon}`} /></span>
        <div className="gg-grow"><b>{modeRules(s.gamemode).label}</b><p>{modeRule(s.gamemode, settings)}</p>{more && <p className="wp7-more">{more}</p>}</div>
      </div>
      <div className="setfacts">{facts(s).map((key) => <span key={key} className={fresh.includes(key) ? 'chg' : ''}><small>{settingName(key, s.gamemode)}</small><b>{settingText(key, s)}</b></span>)}</div>
      {s.powerUps && <button type="button" className="pustr" data-sfx="open" aria-label="Co robią power-upy?" onClick={onPowerUps}>{POWER_UP_ORDER.map((key) => <span key={key} aria-hidden className={`ic ${POWER_UP_LOOK[key].icon}`} />)}<b>Co robią?</b></button>}
      {edit ? <div className="cta"><Btn tone="y" data-sfx="open" onClick={edit.go}>{edit.text}</Btn><small>{edit.note}</small></div> : <div className="cta"><small>Szybki mecz ma stałe ustawienia: te same dla wszystkich w kolejce.</small></div>}
    </div></div>
  )
}

/** The settings worth a card in this mode. What is switched off is left out, but no modifiers is worth saying. */
const facts = (s: RoomDraft): SettingKey[] =>
  (['rounds', 'timePerRound', 'startHp', 'coopLevel', 'powerUps', 'modifiers', 'restriction', 'guessStress'] as const).filter((key) => uses(s.gamemode, key) && (key !== 'restriction' || s.restriction !== 'none') && (key !== 'guessStress' || s.guessStress))

/** What changed a moment ago. */
function useFresh(settings: RoomSettings): SettingKey[] {
  const before = useRef(settings)
  const [fresh, setFresh] = useState<SettingKey[]>([])
  useEffect(() => {
    const keys = changedKeys(before.current, settings)
    before.current = settings
    if (!keys.length) return
    const on = setTimeout(() => setFresh(keys), 0)
    const off = setTimeout(() => setFresh([]), NEW_MS)
    return () => {
      clearTimeout(on)
      clearTimeout(off)
    }
  }, [settings])
  return fresh
}
