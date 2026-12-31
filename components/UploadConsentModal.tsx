'use client'

import { useState } from 'react'
import { Btn, Sheet } from '@/components/redesign/ui'

const RULES = [
  'Zero treści dla dorosłych, wulgarnych i obraźliwych.',
  'Zero zdjęć innych osób bez ich zgody.',
  'Moderatorzy mogą zdjąć niepasujący obrazek bez ostrzeżenia.',
]

/** Asked once, before the first picture. The caller remembers the answer. */
export default function UploadConsentModal({ onAccepted, onCancel }: { onAccepted: () => void; onCancel: () => void }) {
  const [agreed, setAgreed] = useState(false)
  return (
    <Sheet
      name="Zanim wgrasz obrazek"
      note="Zobaczy go każdy, kto wejdzie na Twój profil"
      width={520}
      onClose={onCancel}
      footer={<><Btn tone="c" small className="wp6-ink" onClick={onCancel}>Anuluj</Btn><Btn tone="y" off={!agreed} onClick={() => agreed && onAccepted()}>Wybierz plik</Btn></>}
    >
      <ul className="setg wp6-rules">{RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      <label className="setg agree wp6-agree">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>Rozumiem i akceptuję zasady</span>
      </label>
    </Sheet>
  )
}
