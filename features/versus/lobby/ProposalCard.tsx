import { Btn } from '@/components/redesign/ui'
import type { SettingsSuggestion, RoomSettings, VersusPlayer } from '@/lib/versusTypes'
import { Face } from '../match/Face'
import { nameOf } from './people'
import { changedKeys, draftOf, settingName, settingText } from './roomForm'

/** Somebody would play it differently. Only the host sees this; what is not different any more is not listed, and with nothing left there is no card. */
export function ProposalCard({ wish, settings, players, onAccept, onReject }: { wish: SettingsSuggestion; settings: RoomSettings; players: readonly VersusPlayer[]; onAccept: () => void; onReject: () => void }) {
  const from = players.find((p) => p.username === wish.fromUsername)
  const was = draftOf(settings)
  const now = draftOf({ ...settings, ...wish.settings })
  const keys = changedKeys(settings, now)
  if (!keys.length) return null
  return (
    <div className="rww wp7-wish"><div className="prop" role="status">
      <Face p={from ?? { username: wish.fromUsername }} size={44} />
      <div className="gg-grow">
        <b>{from ? nameOf(from) : wish.fromUsername} proponuje zmianę</b>
        <div className="propd">{keys.map((key) => <span key={key}><small>{settingName(key, now.gamemode)}</small><s>{settingText(key, was)}</s><i aria-hidden>›</i><b>{settingText(key, now)}</b></span>)}</div>
      </div>
      <div className="propb"><Btn tone="l" small data-sfx="none" onClick={onAccept}>Przyjmij</Btn><button type="button" className="lnk" data-sfx="none" onClick={onReject}>Odrzuć</button></div>
    </div></div>
  )
}
