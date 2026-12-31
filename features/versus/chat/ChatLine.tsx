import { useState, type CSSProperties, type ReactNode } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { WordArt } from '@/components/redesign/WordArt'
import { PlayerName } from '@/components/player/PlayerName'
import { PlayerTag } from '@/components/player/PlayerTag'
import { chatStickerSrc, getChatSticker } from '@/lib/chatStickers'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { CHAT_REACTIONS, CHAT_REACTION_KEYS, type ChatReactionKey } from '@/lib/versusChat'
import type { ChatReactions } from '@/lib/versusTypes'
import { Face } from '../match/Face'
import { getVersusSocket } from '../versusSocket'
import type { ChatMsg } from '../versusTypes'
import { hhmm, keyOf, tiltOf } from './lines'
import { REACTION_ART } from './reactions'

const REPORT_TIMEOUT_MS = 8000

interface Props {
  m: ChatMsg
  me: string
  /** the first line of a group carries the face, the name and the time */
  first: boolean
  /** came while the chat was open: it lands instead of just being there */
  fresh: boolean
  reactions: ChatReactions
  open: boolean
  /** opens the reactions and the report under the line; left out where nothing can be done with it */
  onToggle?: () => void
}

/** One line of the chat: typed words, a shout or a sticker, with what people think of it. */
export function ChatLine({ m, me, first, fresh, reactions, open, onToggle }: Props) {
  if (m.isSystem) return <p className="wp7-sys">{m.text}</p>
  const mine = m.username === me
  const react = (reaction: ChatReactionKey) => { if (m.id) getVersusSocket().emit('chat_react', { id: m.id, reaction }) }
  return (
    <div className={`msg ${mine ? 'mine' : ''} ${fresh ? '' : 'wp7-old'}`}>
      {first ? <Face p={m} size={32} /> : <span aria-hidden className="wp7-gap" />}
      <div className="wp7-said">
        <div className="wp7-bubw">
          <Bubble m={m} fresh={fresh}>{first && <Who m={m} mine={mine} />}</Bubble>
          {onToggle && <button type="button" className="wp7-hit" aria-expanded={open} aria-label={`Reakcje: ${m.text}`} onClick={onToggle} />}
        </div>
        <Counts reactions={reactions} me={me} onReact={onToggle && react} />
        {open && <Actions m={m} mine={mine} mineIn={(k) => !!reactions[k]?.includes(me)} onReact={react} onDone={onToggle} />}
      </div>
    </div>
  )
}

function Who({ m, mine }: { m: ChatMsg; mine: boolean }) {
  return (
    <small className="wp7-who">
      {mine ? 'Ty' : <><PlayerName name={m.displayName || m.username} nameEffect={m.nameEffect} fontName={m.fontName} /><PlayerTag title={cosmeticsFromSeat(m).title} /></>}
      <time dateTime={new Date(m.timestamp).toISOString()}>{hhmm(m.timestamp)}</time>
    </small>
  )
}

function Bubble({ m, fresh, children }: { m: ChatMsg; fresh: boolean; children: ReactNode }) {
  const sticker = getChatSticker(m.sticker)
  const src = sticker && chatStickerSrc(sticker.id)
  if (sticker && src)
    return (
      <div className="bub stk">
        {children}
        {/* eslint-disable-next-line @next/next/no-img-element -- a small sticker from /public or a data: SVG */}
        <img className={`wp7-slap stk ${fresh ? 'now' : ''}`} style={{ '--tilt': `${tiltOf(keyOf(m))}deg` } as CSSProperties} src={src} alt={`Naklejka: ${sticker.label}`} width={88} height={88} draggable={false} />
      </div>
    )
  if (m.quick)
    return (
      <div className="bub stk">
        {children}
        <span className="sr-only">{m.text}</span>
        <span aria-hidden className="wp7-shout stk"><WordArt text={m.text.toUpperCase()} max={25} width={210} enter={fresh ? 'in-a' : ''} step={25} className="sm" /></span>
      </div>
    )
  return <div className="bub">{children}{m.text}</div>
}

function Picture({ of }: { of: ChatReactionKey }) {
  const art = REACTION_ART[of]
  return <span aria-hidden className={`ic ${'icon' in art ? art.icon : ''}`} style={'src' in art ? { backgroundImage: `url("${art.src}")` } : undefined} />
}

/** How many people reacted, and how. A tap joins them or steps back. */
function Counts({ reactions, me, onReact }: { reactions: ChatReactions; me: string; onReact?: (key: ChatReactionKey) => void }) {
  const shown = CHAT_REACTION_KEYS.filter((k) => reactions[k]?.length)
  if (!shown.length) return null
  return (
    <div className="wp7-counts">
      {shown.map((k) => {
        const who = reactions[k] ?? []
        return <button key={k} type="button" className="wp7-tally" aria-pressed={who.includes(me)} aria-disabled={!onReact || undefined} aria-label={`${CHAT_REACTIONS[k].label}: ${who.length}`} title={who.join(', ')} data-sfx="tap" onClick={() => onReact?.(k)}><span className="wp7-num"><Picture of={k} />{who.length}</span></button>
      })}
    </div>
  )
}

function Actions({ m, mine, mineIn, onReact, onDone }: { m: ChatMsg; mine: boolean; mineIn: (key: ChatReactionKey) => boolean; onReact: (key: ChatReactionKey) => void; onDone?: () => void }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const report = () => {
    if (busy || !m.id) return
    setBusy(true)
    getVersusSocket().timeout(REPORT_TIMEOUT_MS).emit('chat_report', { id: m.id }, (err, res) => {
      setBusy(false)
      if (err || !res) return say('Nie udało się wysłać zgłoszenia', { bad: true })
      if (!res.ok) return say(res.error, { bad: true })
      say(res.already ? 'Zgłoszenie na tego gracza już czeka' : 'Zgłoszone. Moderator to sprawdzi.')
      onDone?.()
    })
  }
  if (asking)
    return (
      <div className="wp7-report" role="group" aria-label="Zgłoszenie">
        <b>Zgłosić tę wiadomość moderatorom?</b>
        <div><Btn tone="k" small off={busy} onClick={report}>{busy ? 'Wysyłam…' : 'Zgłoś'}</Btn><button type="button" className="lnk" onClick={() => setAsking(false)}>Jednak nie</button></div>
      </div>
    )
  return (
    <div className="wp7-acts" role="group" aria-label="Reakcje">
      {CHAT_REACTION_KEYS.map((k) => <button key={k} type="button" className="wp7-react" aria-pressed={mineIn(k)} aria-label={CHAT_REACTIONS[k].label} title={CHAT_REACTIONS[k].label} onClick={() => onReact(k)}><Picture of={k} /></button>)}
      {!mine && <button type="button" className="lnk" onClick={() => setAsking(true)}>Zgłoś</button>}
    </div>
  )
}
