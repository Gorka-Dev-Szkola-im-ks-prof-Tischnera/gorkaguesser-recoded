'use client'

import { useState, type ReactNode } from 'react'
import { Ask, Field, Note, Segs } from '@/features/admin/parts'
import { send } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { clock, day } from '@/features/admin/when'
import { CHAT_MUTE_OPTIONS } from '@/lib/chatMute'

/** Three warnings and the account closes itself (POST /api/moderate/users/[id]/warn). */
export const WARNINGS = 3

export interface Target {
  id: number
  username: string
  isAdmin: boolean
  isModerator: boolean
  isBanned: boolean
  banReason: string | null
  warnCount: number
  mutedUntil: string | null
  hasAvatar: boolean
  hasBanner: boolean
}

type Act = 'ban' | 'unban' | 'warn' | 'mute' | 'unmute' | 'remove-avatar' | 'remove-banner'

/**
 * What staff may do to a player. Each of these reaches the player at once, with the reason, so each one asks first and names them.
 * `why` fills the reason in, `start` opens one question at once, `more` puts other buttons into the same row, and `onDone` hears what was
 * done.
 */
export function PlayerActions({ player, byAdmin, now, why = '', start, more, onDone }: { player: Target; /** the one who looks is an admin */ byAdmin: boolean; now: string; why?: string; start?: Act; more?: ReactNode; /** hears what is different about them now */ onDone?: (change: Partial<Target>, what: Act) => void }) {
  const { busy, note, setNote, run } = useDo<Act>()
  const [asking, setAsking] = useState<Act | null>(start ?? null)
  const [reason, setReason] = useState(why)
  const [minutes, setMinutes] = useState<number>(CHAT_MUTE_OPTIONS[1].minutes)
  const nick = player.username

  const ask = (what: Act) => {
    setNote(null)
    setReason(why)
    setAsking(asking === what ? null : what)
  }
  const button = (what: Act, name: string) => <button type="button" className="b g" aria-expanded={asking === what} disabled={busy !== null} onClick={() => ask(what)}>{name}</button>

  const act = async (what: Act, done: string) => {
    const path = what === 'unmute' ? 'mute' : what
    const body = what === 'mute' ? { minutes, reason: reason.trim() } : what === 'unmute' ? { minutes: 0 } : what === 'ban' || what === 'warn' ? { reason: reason.trim() } : undefined
    const answer = await run(what, () => send<{ warnCount?: number; isBanned?: boolean; mutedUntil?: string | null }>(`/api/moderate/users/${player.id}/${path}`, 'POST', body), (data) =>
      what === 'warn' && data.isBanned ? `To trzecie ostrzeżenie, więc konto ${nick} jest zablokowane.` : done)
    if (!answer) return
    setAsking(null)
    onDone?.({
      ban: { isBanned: true, banReason: reason.trim() },
      unban: { isBanned: false, banReason: null },
      warn: { warnCount: answer.warnCount ?? player.warnCount + 1, isBanned: answer.isBanned ?? false },
      mute: { mutedUntil: answer.mutedUntil ?? null },
      unmute: { mutedUntil: null },
      'remove-avatar': { hasAvatar: false },
      'remove-banner': { hasBanner: false },
    }[what], what)
  }

  const reasonField = <Field name="Powód, gracz go zobaczy" wide><input className="inp" type="text" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="np. obrażanie innych na czacie" /></Field>
  const common = { busy: busy !== null, onNo: () => setAsking(null) }

  // The server refuses the same (canModerateTarget in lib/adminAuth.ts).
  if (player.isAdmin) return <p>To konto admina, więc nie działa na nie żadna kara.</p>
  if (player.isModerator && !byAdmin) return <p>To konto moderatora. Karę może dać tylko admin.</p>
  return (
    <>
      <div className="row2">
        {player.isBanned ? button('unban', 'Odbanuj') : button('ban', 'Zbanuj')}
        {more}
        {!player.isBanned && button('warn', 'Ostrzeżenie')}
        {player.mutedUntil ? button('unmute', 'Oddaj głos na czacie') : button('mute', 'Wycisz czat')}
        {player.hasAvatar && button('remove-avatar', 'Usuń avatar')}
        {player.hasBanner && button('remove-banner', 'Usuń baner')}
      </div>
      {asking === 'ban' && <Ask {...common} text={`Zbanować ${nick}? Wyleci z gry i zobaczy stronę z powodem.`} yes="Tak, zbanuj" off={!reason.trim()} onYes={() => act('ban', `${nick} zbanowany. Zobaczy stronę z powodem bana.`)}>{reasonField}</Ask>}
      {asking === 'unban' && <Ask {...common} text={`Odbanować ${nick}?${player.banReason ? ` Powód bana: ${player.banReason}` : ''}`} yes="Tak, odbanuj" onYes={() => act('unban', `${nick} odbanowany.`)} />}
      {asking === 'warn' && <Ask {...common} text={`Dać ostrzeżenie graczowi ${nick}? To będzie ${player.warnCount + 1}. z ${WARNINGS}, po trzecim konto blokuje się samo.`} yes="Tak, ostrzeż" off={!reason.trim()} onYes={() => act('warn', `${nick} ma ${player.warnCount + 1}. ostrzeżenie.`)}>{reasonField}</Ask>}
      {asking === 'mute' && (
        <Ask {...common} text={`Wyciszyć ${nick}? Gra dalej, ale nic nie napisze na czacie.`} yes="Tak, wycisz" off={!reason.trim()} onYes={() => act('mute', `${nick} nie napisze nic na czacie przez ${CHAT_MUTE_OPTIONS.find((o) => o.minutes === minutes)?.label}`)}>
          <Segs name="Na jak długo" value={minutes} items={CHAT_MUTE_OPTIONS.map((o) => ({ id: o.minutes as number, name: o.label }))} onPick={setMinutes} />
          {reasonField}
        </Ask>
      )}
      {asking === 'unmute' && <Ask {...common} text={`Oddać ${nick} głos na czacie?${player.mutedUntil ? ` Blokada trwa do ${day(player.mutedUntil, now)}, ${clock(player.mutedUntil)}.` : ''}`} yes="Tak, oddaj" onYes={() => act('unmute', `${nick} znowu może pisać na czacie.`)} />}
      {asking === 'remove-avatar' && <Ask {...common} text={`Usunąć avatar gracza ${nick}? Wróci domyślny.`} yes="Tak, usuń" onYes={() => act('remove-avatar', `Avatar gracza ${nick} usunięty.`)} />}
      {asking === 'remove-banner' && <Ask {...common} text={`Usunąć baner z profilu gracza ${nick}?`} yes="Tak, usuń" onYes={() => act('remove-banner', `Baner gracza ${nick} usunięty.`)} />}
      <Note note={note} />
    </>
  )
}
