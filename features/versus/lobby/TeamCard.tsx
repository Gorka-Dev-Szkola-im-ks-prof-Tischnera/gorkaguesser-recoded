import { useState, type FormEvent } from 'react'
import { Btn, Section } from '@/components/redesign/ui'
import { TEAM_MAX_CHARS, normalizeTeam } from '@/lib/versusModes'
import type { VersusPlayer } from '@/lib/versusTypes'

/** "Klasa na klasę": the class you play for. One that comes with the account is only shown (the server refuses a change), everybody else types theirs or joins one that is here already. */
export function TeamCard({ me, players, onTeam }: { me: VersusPlayer; players: readonly VersusPlayer[]; onTeam: (team: string) => void }) {
  const mine = me.team ?? null
  const others = [...new Set(players.flatMap((p) => (p.team && p.team !== mine ? [p.team] : [])))].sort((a, b) => a.localeCompare(b, 'pl'))
  return (
    <section aria-label="Twoja klasa">
      <Section name="Twoja klasa" note={mine ? `Grasz za ${mine}` : 'Jeszcze nie wybrana'} />
      <div className="rww wp7-row"><div className="card2">
        {me.teamLocked ? <p>Grasz za <b>{mine}</b>. Ta klasa jest przypisana do konta, więc w lobby jej nie zmienisz.</p> : (
          <>
            {/* the server's answer starts the field again */}
            <TeamForm key={mine ?? '-'} mine={mine} onTeam={onTeam} />
            {others.length > 0 && <div className="wp7-join"><small className="optk">Albo dołącz do</small>{others.map((t) => <Btn key={t} tone="cy" small onClick={() => onTeam(t)}>{t}</Btn>)}</div>}
          </>
        )}
      </div></div>
    </section>
  )
}

function TeamForm({ mine, onTeam }: { mine: string | null; onTeam: (team: string) => void }) {
  const [draft, setDraft] = useState(mine ?? '')
  const [wrong, setWrong] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const team = normalizeTeam(draft)
    setWrong(!team)
    if (team && team !== mine) onTeam(team)
  }
  return (
    <form className="wp7-team" onSubmit={submit}>
      <label className="field"><input value={draft} onChange={(e) => { setDraft(e.target.value); setWrong(false) }} maxLength={TEAM_MAX_CHARS + 2} placeholder="Klasa, np. 2B" aria-label="Twoja klasa" autoCapitalize="characters" autoComplete="off" aria-invalid={wrong} aria-describedby={wrong ? 'wp7-team-wrong' : undefined} /></label>
      <Btn type="submit" tone="y">{mine ? 'Zmień klasę' : 'Gram za nią'}</Btn>
      {wrong && <p id="wp7-team-wrong" role="alert">Podaj klasę, np. 2B albo 1TL.</p>}
    </form>
  )
}
