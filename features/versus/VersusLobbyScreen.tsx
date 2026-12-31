'use client'

import { useState } from 'react'
import { AppIsland } from '@/components/redesign/app/AppIsland'
import { say } from '@/components/redesign/app/say'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Screen } from '@/components/redesign/Screen'
import { Btn, Section, Tape } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { modeRules } from '@/lib/versusModes'
import type { Gamemode, RoomKind, RoomSettings, RoomState, SettingsSuggestion } from '@/lib/versusTypes'
import { BotSheet } from './browser/BotSheet'
import { ChatPanel } from './ChatPanel'
import { ChatSheet } from './chat/ChatSheet'
import { keyOf, newSince } from './chat/lines'
import { copyText } from './copyText'
import { BotsSheet } from './lobby/BotsSheet'
import { COUNT_FROM, Countdown } from './lobby/Countdown'
import { InviteSheet } from './lobby/InviteSheet'
import { LobbyDock } from './lobby/LobbyDock'
import { PowerUpsSheet } from './lobby/PowerUpsSheet'
import { ProposalCard } from './lobby/ProposalCard'
import { BanSheet, SeatSheet } from './lobby/SeatSheet'
import { Seats } from './lobby/Seats'
import { SettingsCard } from './lobby/SettingsCard'
import { GuestProposal, HostSettings } from './lobby/SettingsSheet'
import { StatusBar } from './lobby/StatusBar'
import { TeamCard } from './lobby/TeamCard'
import { TipBar } from './lobby/TipBar'
import { lobbyState, nameOf } from './lobby/people'
import { changeOf, draftOf, inMode } from './lobby/roomForm'
import { useLobbySounds } from './lobby/useLobbySounds'
import { useSecondsTo } from './lobby/useSecondsTo'
import { ReconnectOverlay } from './ReconnectOverlay'
import type { ChatMsg } from './versusTypes'
import { WaitScreen } from './WaitScreen'

export interface LobbyProps {
  /** null for the blink between the server's yes and the first picture of the room */
  room: RoomState | null
  username: string
  /** an admin or a moderator may block an account from here */
  isStaff: boolean
  /** the connection is gone; the server keeps the seat */
  offline: boolean
  chat: ChatMsg[]
  chatOpen: boolean
  setChatOpen: (open: boolean) => void
  /** players this device does not listen to */
  localMutes: ReadonlySet<string>
  /** the host switched this player's lines off */
  mutedByHost: boolean
  /** somebody would play it differently (only the host is told) */
  suggestion: SettingsSuggestion | null
  /** on this device's clock */
  countdownEndsAt: number | null
  elo: number | null
  botBusy: boolean
  onReady: (ready: boolean) => void
  onLeave: () => void
  onKick: (username: string) => void
  onMute: (username: string) => void
  onLocalMute: (username: string) => void
  /** resolves to true once it is done */
  onBan: (username: string, reason: string) => Promise<boolean>
  onChange: (change: Partial<RoomSettings>) => void
  onSuggest: (wish: Partial<RoomSettings>) => void
  onAccept: () => void
  onReject: () => void
  onChat: (text: string) => void
  onTeam: (team: string) => void
  onBot: (key: string, mode: Gamemode) => void
  /** back into the queue: a quick match whose opponent is gone gets no other */
  onSearchAgain: () => void
}

type Open = { on: 'settings' | 'invite' | 'bots' | 'ladder' | 'power' } | { on: 'seat' | 'ban'; /** the seat's socket: somebody who left and came back is a new one */ seat: string }

const KIND: Record<RoomKind, string> = { custom: 'Pokój', quick: 'Szybki mecz', bot: 'Mecz z botem' }

/** The room before the match: who is here and ready, what is being played, the chat, and everything a host or a guest of the room may do about it. */
export function VersusLobbyScreen({ room, ...rest }: LobbyProps) {
  return room ? <Lobby key={room.code} room={room} {...rest} /> : <WaitScreen text="Siadam w pokoju…" out={{ text: 'Wróć do listy pokoi', go: rest.onLeave }} />
}

function Lobby({ room, username, isStaff, offline, chat, chatOpen, setChatOpen, localMutes, mutedByHost, suggestion, countdownEndsAt, elo, botBusy, onReady, onLeave, onKick, onMute, onLocalMute, onBan, onChange, onSuggest, onAccept, onReject, onChat, onTeam, onBot, onSearchAgain }: LobbyProps & { room: RoomState }) {
  const { phone, safe } = useLayout()
  const [open, setOpen] = useState<Open | null>(null)
  /** the power-ups lie over the settings when they were opened from there */
  const [power, setPower] = useState(false)
  const [copied, setCopied] = useState(false)
  const [lastSeen, setLastSeen] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  useLobbySounds(room, chat, username, localMutes)

  const { settings, kind = 'custom' } = room
  const me = room.players.find((p) => p.username === username)
  const host = room.players.find((p) => p.username === room.hostUsername)
  const isHost = room.hostUsername === username
  const ready = me?.ready === true
  const state = lobbyState(room)
  const secs = useSecondsTo(countdownEndsAt)
  const { coop, teams } = modeRules(settings.gamemode)
  const people = room.players.filter((p) => !(coop && p.isBot)).length
  const free = Math.max(0, settings.maxPlayers - people)
  const link = `${window.location.origin}/versus/${room.code}`

  const close = () => setOpen(null)
  const toggle = () => onReady(!ready)
  const copy = async () => {
    if (!(await copyText(link, 'Link do pokoju skopiowany'))) return
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  const invite = () => {
    if (kind !== 'custom') say('Znajomych zaprosisz tylko do własnego pokoju.', { sound: null })
    else if (!free) say('Pokój jest pełny. Zaprosisz kogoś, gdy zwolni się miejsce.', { sound: null })
    else setOpen({ on: 'invite' })
  }
  const bots = () => (kind === 'custom' ? setOpen({ on: 'bots' }) : say('Szybki mecz gra się we dwoje, bez botów.', { sound: null }))
  const showChat = (next: boolean) => {
    const last = chat.at(-1)
    setLastSeen(last ? keyOf(last) : null)
    setChatOpen(next)
  }
  useKeys({ ' ': toggle }, !phone)

  const seat = open && 'seat' in open ? room.players.find((p) => p.socketId === open.seat) : undefined
  const edit = kind === 'quick' ? null
    : isHost ? { text: 'Zmień ustawienia', note: 'Każdą zmianę wszyscy widzą od razu', go: () => setOpen({ on: 'settings' }) }
    : { text: 'Zaproponuj zmianę', note: 'Host dostanie Twoją propozycję', go: () => setOpen({ on: 'settings' }) }

  const title = <WordArt text="VERSUS" max={phone ? 66 : 96} width={phone ? 262 : 360} delay={60} />
  const tape = `${kind === 'custom' ? `${room.isPrivate ? 'Prywatny' : 'Publiczny'} ${room.code}` : KIND[kind]} · ${people} z ${settings.maxPlayers}`
  const talk = <ChatPanel messages={chat} hiddenUsers={localMutes} username={username} onSend={onChat} canChat={!mutedByHost} why="Host Cię wyciszył. W tym pokoju nikt już nie zobaczy Twoich wiadomości." />

  const page = (
    <>
      <div className={phone ? 'stick wp7-stick' : undefined}><StatusBar room={room} state={state} secs={secs} meReady={ready} /></div>
      <section aria-label="Skład">
        <Section name="Skład" note={`${state.ready} z ${state.seated} gotowych`} />
        <Seats room={room} username={username} phone={phone} muted={localMutes} onOpen={(who) => { const p = room.players.find((x) => x.username === who); if (p) setOpen({ on: 'seat', seat: p.socketId }) }} empty={kind === 'quick' ? { text: 'Rywal wyszedł', button: 'Szukaj dalej', go: onSearchAgain } : { text: 'Czekamy na gracza', button: 'Zaproś', go: invite }} />
      </section>
      {teams && me && <TeamCard me={me} players={room.players} onTeam={onTeam} />}
      <section aria-label="Ustawienia pokoju">
        <Section name="Gramy w" note={kind === 'quick' ? 'Stałe ustawienia' : isHost ? 'Jesteś hostem' : `Ustawia host: ${host ? nameOf(host) : room.hostUsername}`} />
        {isHost && suggestion && <ProposalCard wish={suggestion} settings={settings} players={room.players} onAccept={onAccept} onReject={onReject} />}
        <SettingsCard settings={settings} edit={edit} onPowerUps={() => setOpen({ on: 'power' })} />
        <TipBar key={settings.gamemode} gamemode={settings.gamemode} isHost={isHost} powerUps={settings.powerUps === true} />
      </section>
      {phone && kind === 'custom' && free > 0 && (
        <section aria-label="Zaproś">
          <Section name="Zaproś" note={`Kod ${room.code}`} />
          <div className="rww wp7-row"><div className="linkbox"><span>{link}</span><Btn tone="y" small className="wp7-copy" data-sfx="none" onClick={() => void copy()}>{copied ? 'Skopiowano!' : 'Kopiuj link'}</Btn></div></div>
        </section>
      )}
    </>
  )

  const dock = <LobbyDock phone={phone} room={room} me={username} ready={ready} free={free} unread={chatOpen ? 0 : newSince(chat, lastSeen, username, localMutes)} copied={copied} onReady={toggle} onLeave={onLeave} onInvite={invite} onCopy={() => void copy()} onChat={() => showChat(true)} onBots={bots} onSettings={() => setOpen({ on: 'settings' })} />

  const overlay = (
    <>
      {phone && chatOpen && <ChatSheet onClose={() => showChat(false)}>{talk}</ChatSheet>}
      {open?.on === 'settings' && (isHost
        ? <HostSettings settings={settings} bot={kind === 'bot'} onChange={onChange} onPowerUps={() => setPower(true)} onClose={close} />
        : <GuestProposal settings={settings} bot={kind === 'bot'} onSend={onSuggest} onPowerUps={() => setPower(true)} onClose={close} />)}
      {open?.on === 'invite' && <InviteSheet code={room.code} link={link} free={free} isPrivate={room.isPrivate === true} copied={copied} onCopy={() => void copy()} onClose={close} />}
      {open?.on === 'bots' && <BotsSheet settings={settings} isHost={isHost} onTeamUp={() => (isHost ? onChange : onSuggest)(changeOf(settings, inMode(draftOf(settings), 'coop')))} onLadder={() => setOpen({ on: 'ladder' })} onClose={close} />}
      {open?.on === 'ladder' && <BotSheet elo={elo} busy={botBusy} onPlay={onBot} onClose={close} />}
      {open?.on === 'seat' && seat && <SeatSheet p={seat} muted={localMutes.has(seat.username)} isHost={isHost} isStaff={isStaff} onLocalMute={() => onLocalMute(seat.username)} onMute={() => onMute(seat.username)} onKick={() => onKick(seat.username)} onBan={() => setOpen({ on: 'ban', seat: seat.socketId })} onClose={close} />}
      {open?.on === 'ban' && seat && <BanSheet p={seat} onBan={(reason) => onBan(seat.username, reason)} onClose={close} />}
      {(open?.on === 'power' || power) && <PowerUpsSheet settings={settings} kind={kind} onToggle={isHost ? (on) => onChange({ powerUps: on }) : undefined} onClose={() => (power ? setPower(false) : close())} />}
      {secs !== null && secs <= COUNT_FROM && <Countdown secs={secs} all={state.all} phone={phone} onCancel={ready ? toggle : undefined} />}
      {offline && <ReconnectOverlay onGiveUp={onLeave} />}
    </>
  )

  return (
    <Screen cls="p-lobby" tint="lobby" label="Lobby versus" overlay={overlay}>
      {phone ? (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 84, height: 124 }}>
            <div aria-hidden className="hero hin-a" style={{ position: 'absolute', left: 12, top: 16, width: 92, height: 84 }}><span className="ic ic-fist" /></div>
            <h1 aria-label="Lobby versus" style={{ position: 'absolute', left: 106, top: 10, rotate: '-5deg' }}>{title}</h1>
            <div style={{ position: 'absolute', left: 112, top: 84, rotate: '2deg' }}><Tape style={{ fontSize: 13, padding: '6px 12px 3px' }}>{tape}</Tape></div>
          </div>
          <main id="tresc" tabIndex={-1} className="scroller" style={{ top: -safe.top, bottom: -safe.bottom }} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 150)}>
            <div style={{ height: safe.top + 200 }} />
            <div className="pane"><i className="pe" /><i className="pd" /><div className="pin" style={{ marginBottom: safe.bottom }}>{page}</div></div>
          </main>
          {scrolled && <div aria-hidden className="curtain" style={{ top: -safe.top, height: safe.top + 72 }} />}
          <AppIsland />
          {dock}
        </>
      ) : (
        <>
          <AppIsland />
          <div style={{ position: 'absolute', left: 'max(34px, calc(50% - 640px))', right: 'max(34px, calc(50% - 640px))', top: 98, bottom: 20 }}>
            <div aria-hidden className="hero hin-a" style={{ position: 'absolute', left: 6, top: 0, width: 104, height: 94, zIndex: 3 }}><span className="ic ic-fist" /></div>
            <h1 aria-label="Lobby versus" style={{ position: 'absolute', left: 118, top: -4, rotate: '-4deg', zIndex: 3 }}>{title}</h1>
            <div style={{ position: 'absolute', left: 500, top: 34, rotate: '2deg', zIndex: 3 }}><Tape style={{ fontSize: 15, padding: '7px 14px 4px' }}>{tape}</Tape></div>
            <div className="pane" style={{ position: 'absolute', left: 0, right: 0, top: 72, bottom: 0 }}><i className="pe" /><i className="pd" />
              <div className="pin" style={{ position: 'absolute', inset: '44px 0 0 0', display: 'flex', gap: 4 }}>
                <main id="tresc" tabIndex={-1} className="dscroll" style={{ flex: 1, minWidth: 0, padding: '0 0 150px' }}>{page}</main>
                <aside className="aside wp7-talk" aria-label="Czat">
                  <span aria-hidden className="stks wp7-asidet"><span className="tp">Czat</span></span>
                  <div className="card2">{talk}</div>
                </aside>
              </div>
            </div>
          </div>
          {dock}
        </>
      )}
    </Screen>
  )
}
