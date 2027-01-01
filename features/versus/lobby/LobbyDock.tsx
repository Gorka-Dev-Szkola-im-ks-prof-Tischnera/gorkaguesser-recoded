import type { ReactNode } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import { modeRules } from '@/lib/versusModes'
import type { RoomState } from '@/lib/versusTypes'
import { modeFace } from '../versusMeta'
import { roundsText } from './roomForm'

interface Props {
  phone: boolean
  room: RoomState
  /** this player's account name */
  me: string
  ready: boolean
  /** seats nobody has taken yet */
  free: number
  /** lines nobody here has seen yet (phone: the chat is a sheet there) */
  unread: number
  /** the code has just been copied */
  copied: boolean
  onReady: () => void
  onLeave: () => void
  onInvite: () => void
  onCopy: () => void
  onChat: () => void
  onBots: () => void
  onSettings: () => void
}

/**
 * In a room the dock is about the room: GRAJ becomes GOTOWY, and the four places around it leave, invite, talk and bring in a bot. In a match
 * that a queue or a bot made there is nobody to invite and nothing to set up, so those places say why instead of opening.
 */
export function LobbyDock(p: Props) {
  return p.phone ? <PhoneDock {...p} /> : <DeskDock {...p} />
}

function Ready({ phone, ready, onReady }: Pick<Props, 'phone' | 'ready' | 'onReady'>) {
  return (
    <button type="button" className={`go ${ready ? 'rdyd' : ''}`} data-sfx="none" aria-pressed={ready} aria-keyshortcuts={phone ? undefined : 'Space'} aria-label={ready ? 'Jesteś gotowy. Kliknij, żeby cofnąć' : 'Zgłoś gotowość'} onClick={onReady} style={phone ? { left: 111, top: 12, width: 144, height: 86 } : { left: 290, top: 13, width: 180, height: 92 }}>
      <span className="bg d" /><span className="bg f" />
      <span className="lab" style={{ top: 20 }}>
        <WordArt text="GOTOWY" max={phone ? 30 : 38} enter="" className="sm" tones={['c1', 'c0', 'c0', 'c0', 'c0', 'c0']} tilts={[-12, -6, -2, 2, 6, 12]} lifts={[14, 5, 0, 0, 5, 14]} />
        <small className="wp7-gosub">{ready ? 'CZEKAM' : 'KLIKNIJ'}</small>
      </span>
    </button>
  )
}

function PhoneDock({ room, ready, free, unread, onReady, onLeave, onInvite, onChat, onBots, onSettings }: Props) {
  const own = room.kind === 'custom'
  const tab = (name: string, icon: string, width: number, go: () => void, more?: { sfx?: string; label?: string; locked?: boolean; badge?: ReactNode }) => (
    <button type="button" className={`tab ${more?.locked ? 'lk' : ''}`} style={{ height: 56 }} data-sfx={more?.sfx} aria-label={more?.label} onClick={go}><span className={`ic ${icon}`} style={{ width, height: 30 }} />{name}{more?.badge}</button>
  )
  return (
    <nav aria-label="Pokój" className="pdock" style={{ position: 'absolute', left: '50%', width: 366, marginLeft: -183, height: 114, zIndex: 45 }}>
      <span aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: -60, height: 120, overflow: 'hidden', pointerEvents: 'none' }}><span className="gostar" style={{ left: 98, top: 20, width: 170, height: 170 }} /></span>
      <svg aria-hidden className="stk" width="366" height="114" viewBox="0 0 366 114" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}><polygon points="2,48 20,41 98,45 124,18 183,4 242,18 268,45 346,40 364,48 361,112 5,108" fill="#141118" /></svg>
      <div style={{ position: 'absolute', left: 8, top: 50, width: 100, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {tab('Wyjdź', 'i-flag', 28, onLeave, { sfx: 'tap', label: 'Wyjdź z pokoju' })}
        {tab('Zaproś', 'ic-peace', 24, onInvite, { sfx: own && free ? 'open' : undefined, locked: !own || !free, label: !own ? 'Zaproś, tylko do własnego pokoju' : free ? 'Zaproś do pokoju' : 'Zaproś, pokój jest pełny' })}
      </div>
      <div style={{ position: 'absolute', right: 8, top: 50, width: 100, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {tab('Czat', 'i-chat', 30, onChat, { sfx: 'open', label: unread ? `Czat, nowe wiadomości: ${unread}` : 'Czat', badge: unread > 0 && <span aria-hidden className="nb" style={{ right: 4, top: -2 }}>{unread > 9 ? '9+' : unread}</span> })}
        {room.kind === 'bot' ? tab('Zmień', 'i-gear', 30, onSettings, { sfx: 'open', label: 'Zmień ustawienia meczu' }) : tab('Bot', 'i-robot', 30, onBots, { sfx: own ? 'open' : undefined, locked: !own, label: own ? 'Zagraj z botem' : 'Bot, nie w szybkim meczu' })}
      </div>
      <Ready phone ready={ready} onReady={onReady} />
    </nav>
  )
}

function DeskDock({ room, me, ready, free, copied, onReady, onLeave, onCopy, onBots, onSettings }: Props) {
  const { settings } = room
  const { label } = modeRules(settings.gamemode)
  const mode = modeFace(settings.gamemode)
  const scrap = (small: string, big: string, icon: ReactNode, turn: number, go?: () => void, sound = 'open', name?: string) => (
    <div className="scrw" style={{ rotate: `${turn}deg`, animation: 'none' }}>
      {go
        ? <button type="button" className="scr" data-sfx={sound} aria-label={name} style={{ height: 52 }} onClick={go}>{icon}<span><small>{small}</small><b className="wp7-cut">{big}</b></span></button>
        : <div className="scr" style={{ height: 52 }}>{icon}<span><small>{small}</small><b className="wp7-cut">{big}</b></span></div>}
    </div>
  )
  const icon = (cls: string, width: number) => <span aria-hidden className={`ic ${cls}`} style={{ width, height: 26 }} />
  const own = room.kind === 'custom'
  const canJoin = own && free > 0
  return (
    <nav className="dk2" aria-label="Pokój" style={{ position: 'absolute', left: '50%', bottom: 16, width: 760, height: 116, marginLeft: -380, zIndex: 40 }}>
      <span aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: -60, height: 122, overflow: 'hidden', pointerEvents: 'none' }}><span className="gostar" style={{ left: 292, top: 26, width: 176, height: 176 }} /></span>
      <svg aria-hidden className="stk" width="760" height="116" viewBox="0 0 760 116" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}><polygon points="3,54 34,46 276,50 312,19 380,4 448,19 484,50 726,45 757,54 754,113 6,109" fill="#141118" /></svg>
      <div style={{ position: 'absolute', left: 20, top: 54, width: 252, display: 'flex', gap: 8 }}>
        {scrap('Pokój', 'Wyjdź', icon('i-flag', 22), -2, onLeave, 'tap')}
        {scrap(canJoin ? 'Kopiuj link' : own ? 'Pokój pełny' : 'Kod pokoju', copied ? 'Gotowe!' : room.code, icon('ic-peace', 20), 1.5, canJoin ? onCopy : undefined, 'none')}
      </div>
      <div style={{ position: 'absolute', right: 20, top: 54, width: 252, display: 'flex', gap: 8 }}>
        {scrap(mode.short ?? label, roundsText(settings.rounds), icon(mode.icon, 22), -1.5, room.kind === 'quick' ? undefined : onSettings, 'open', `${label}, ${roundsText(settings.rounds)}. ${room.hostUsername === me ? 'Zmień ustawienia' : 'Zaproponuj zmianę'}`)}
        {own
          ? scrap(`Wolne: ${free}`, '+ Bot', icon('i-robot', 26), 2, onBots)
          : scrap('Gotowi', `${room.players.filter((x) => x.ready).length} z ${room.players.length}`, icon('i-thumb', 24), 2)}
      </div>
      <Ready phone={false} ready={ready} onReady={onReady} />
      <span aria-hidden className="kc" style={{ position: 'absolute', left: '50%', top: 100, width: 96, marginLeft: -48, rotate: '-2deg' }}>SPACJA</span>
    </nav>
  )
}
