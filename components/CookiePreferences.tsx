'use client'

import { CONSENT_LABELS, decideConsent, useConsent, type Consent } from '@/components/CookieConsent'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'

const NOW: Record<Consent, string> = {
  rejected: 'Tylko niezbędne. Google nie zapisuje u Ciebie żadnych plików.',
  accepted: 'Akceptujesz pliki reklamowe Google. Reklamy i tak nie są dobierane pod Ciebie.',
}
const UNDECIDED = 'Czekamy na odpowiedź. Do tego czasu działają tylko niezbędne.'
/** What the server's HTML says: it cannot see the answer in the browser, and a guess might flip a moment later. */
const UNKNOWN = 'Sprawdzam, co jest zapisane w tej przeglądarce.'

const SAVED: Record<Consent, string> = {
  rejected: 'Zapisane: tylko niezbędne.',
  accepted: 'Zapisane: akceptujesz pliki reklamowe.',
}

/**
 * The consent panel on /cookies and /privacy: the banner's two answers in the banner's words, recorded through the same `decideConsent`, so the
 * two cannot disagree about what a click means, and a choice made here closes an open banner at once.
 */
export default function CookiePreferences() {
  const consent = useConsent()
  return (
    <div className="gcon" role="group" aria-label="Twoja zgoda na pliki reklamowe">
      <b>Twój wybór</b>
      <p>{consent ? NOW[consent] : consent === null ? UNDECIDED : UNKNOWN}</p>
      <div className="gconb">
        {(['rejected', 'accepted'] as const).map((answer) => (
          <Btn
            key={answer}
            small
            tone={consent === answer ? 'y' : 'c'}
            aria-pressed={consent === answer}
            onClick={() => {
              decideConsent(answer)
              say(SAVED[answer], { id: 'consent' })
            }}
          >
            {CONSENT_LABELS[answer]}
          </Btn>
        ))}
      </div>
    </div>
  )
}
