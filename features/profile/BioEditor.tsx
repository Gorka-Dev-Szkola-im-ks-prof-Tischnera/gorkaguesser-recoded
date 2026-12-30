'use client'

import { useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn, Sheet } from '@/components/redesign/ui'
import { BIO_MAX, BIO_STYLES, type BioFacts, type BioStyle } from '@/lib/apiTypes'
import { BIO_ROWS } from '@/lib/bio'
import type { OwnProfileAnswer, ProfileChange } from '@/lib/profileSocialTypes'
import { Choice } from '@/features/versus/Choice'
import { Bio } from './Bio'

const NAMES: Record<BioStyle, string> = { say: 'Dymek', note: 'Zeszyt', tape: 'Taśma', neon: 'Neon' }
const LOOKS = BIO_STYLES.map((value) => ({ value, name: NAMES[value] }))

/** The description: a text, one of four looks and three small facts, with a preview of what others will see. */
export function BioEditor({ me, onSave, onClose }: { me: OwnProfileAnswer; /** resolves with the reason it was refused, or null */ onSave: (part: ProfileChange) => Promise<string | null>; onClose: () => void }) {
  const [text, setText] = useState(me.bio)
  const [look, setLook] = useState<BioStyle>(me.bioStyle)
  const [facts, setFacts] = useState<BioFacts>(me.bioFacts)
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState<string | null>(null)

  const save = async () => {
    if (busy) return
    setBusy(true)
    const before: ProfileChange = { bio: me.bio, bioStyle: me.bioStyle, bioFacts: me.bioFacts }
    const refused = await onSave({ bio: text.trim(), bioStyle: look, bioFacts: facts })
    setBusy(false)
    if (refused) return setNo(refused)
    onClose()
    say('Opis zapisany', { sound: 'copy', undo: () => void onSave(before).then((why) => why && say(why, { bad: true })) })
  }

  return (
    <Sheet
      name="Twój opis"
      note="Podgląd poniżej: tak zobaczą go inni"
      onClose={onClose}
      footer={<><small>Opis widać na profilu i po najechaniu na Twój nick.</small><Btn tone="y" off={busy} onClick={() => void save()}>{busy ? 'Zapisuję…' : 'Zapisz'}</Btn></>}
    >
      <div className="setg biopv"><Bio text={text.trim()} look={look} facts={facts} empty="Tu pojawi się Twój opis." /></div>
      <div className="setg">
        <small className="optk">Opis<em>{text.length} / {BIO_MAX}</em></small>
        <span className="field area">
          <textarea value={text} rows={3} maxLength={BIO_MAX} placeholder="Napisz coś o sobie…" aria-label={`Opis, do ${BIO_MAX} znaków`} aria-invalid={no !== null} aria-describedby={no ? 'wp6-bio-no' : undefined} onChange={(e) => { setText(e.target.value); setNo(null) }} />
        </span>
        {no && <p id="wp6-bio-no" role="alert" className="wp6-no-text">{no}</p>}
      </div>
      <div className="setg">
        <small className="optk">Wygląd</small>
        <Choice label="Wygląd opisu" options={LOOKS} value={look} onPick={setLook} />
      </div>
      {BIO_ROWS.map(({ key, name, options }) => (
        <div key={key} className="setg">
          <small className="optk">{name}<em>{facts[key] ? 'kliknij jeszcze raz, żeby zdjąć' : 'opcjonalne'}</em></small>
          <div className="segx" role="group" aria-label={name}>
            {options.map((o) => (
              <button key={o.id} type="button" aria-pressed={facts[key] === o.id} className={facts[key] === o.id ? 'on' : ''} onClick={() => setFacts({ ...facts, [key]: facts[key] === o.id ? undefined : o.id })}>{o.label}</button>
            ))}
          </div>
        </div>
      ))}
    </Sheet>
  )
}
