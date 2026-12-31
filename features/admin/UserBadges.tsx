'use client'

import { useState } from 'react'
import { BadgeArt } from '@/components/badges'
import { BADGES, GRANTABLE_BADGE_IDS, type BadgeId, type GrantableBadgeId } from '@/lib/badges'
import { Ask, Failed, Field, Loading, Note } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { useGet } from './useGet'

interface Answer {
  badges: { id: BadgeId; grantedAt: string | null; reason: string | null }[]
}

const byHand = (id: BadgeId) => (GRANTABLE_BADGE_IDS as readonly BadgeId[]).includes(id)

/** The badges an admin gives and takes by hand, with the reason the player reads, and below them the ones the game gave. */
export function UserBadges({ userId }: { userId: number }) {
  const { data, error, reload, put } = useGet<Answer>(`/api/admin/badges?userId=${userId}`)
  const { busy, note, setNote, run } = useDo<GrantableBadgeId>()
  const [asking, setAsking] = useState<GrantableBadgeId | null>(null)
  const [reason, setReason] = useState('')

  if (error) return <Failed text={error} onRetry={reload} />
  if (!data) return <Loading />

  const has = new Map(data.badges.map((b) => [b.id, b]))
  const earned = data.badges.filter((b) => !byHand(b.id))

  const change = async (id: GrantableBadgeId, give: boolean) => {
    const answer = await run(id, () => send<Answer>('/api/admin/badges', give ? 'POST' : 'DELETE', { userId, badgeId: id, ...(give && { reason: reason.trim() }) }), `${give ? 'Dana' : 'Zabrana'}: ${BADGES[id].name}.`)
    if (!answer) return
    put(answer)
    setAsking(null)
  }

  return (
    <>
      {GRANTABLE_BADGE_IDS.map((id) => {
        const badge = has.get(id)
        const { name } = BADGES[id]
        return (
          <div key={id}>
            <div className="line2">
              <span className="wp13-badge"><BadgeArt id={id} size={28} /><span>{name}{badge && <small>{badge.grantedAt ? `Za: ${badge.reason ?? 'nie podano'}` : 'Ma ją z roli'}</small>}</span></span>
              {badge?.grantedAt
                ? <button type="button" className="b g s" disabled={busy !== null} aria-label={`Zabierz odznakę: ${name}`} onClick={() => change(id, false)}>Zabierz</button>
                : <button type="button" className="b g s" aria-expanded={asking === id} aria-label={`Daj odznakę: ${name}`} disabled={busy !== null} onClick={() => { setNote(null); setReason(''); setAsking(asking === id ? null : id) }}>Daj</button>}
            </div>
            {asking === id && (
              <Ask text={`Za co „${name}”? Gracz to przeczyta.`} yes="Daj odznakę" busy={busy !== null} off={reason.trim().length < 3} onYes={() => change(id, true)} onNo={() => setAsking(null)}>
                <Field name="Powód" wide><input className="inp" type="text" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="np. pomógł poprawić mapę" /></Field>
              </Ask>
            )}
          </div>
        )
      })}
      <p className="wp13-gap">{earned.length ? `Zdobyte w grze: ${earned.map((b) => BADGES[b.id].name).join(', ')}.` : 'W grze nie ma jeszcze żadnej.'}</p>
      <Note note={note} />
    </>
  )
}
