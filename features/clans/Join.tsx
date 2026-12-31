'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { money } from '@/components/redesign/Island'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { post } from '@/features/pass/post'
import { count, day } from '@/features/people/words'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'
import type { Classes } from './useClasses'

const days = (n: number) => count(n, 'dzień', 'dni', 'dni')

/**
 * The foot of a class: joining it, moving to it, or why that has to wait. The rules and the promise not to use bots come before the last
 * button, and the server takes nobody in without that promise.
 */
export function Join({ target, archived, classes, onBack, onJoined }: { target: { id: number; name: string }; archived: boolean; classes: Classes; /** closes the look; left out on a page of its own */ onBack?: () => void; onJoined: () => Promise<void> }) {
  const { mine, rules, wait, grace } = classes
  const [asking, setAsking] = useState(false)
  const [promised, setPromised] = useState(false)
  const [busy, setBusy] = useState(false)
  const about = useId()
  const foot = useRef<HTMLDivElement>(null)
  // on a phone the rules push the button under the edge of the screen
  useEffect(() => {
    if (asking) foot.current?.scrollIntoView({ block: 'end', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [asking])

  if (mine?.clanId === target.id) {
    const when = wait ? `Zmiana klasy możliwa za ${days(wait)}.` : grace ? 'Pomyłka? Klasę możesz jeszcze zmienić.' : 'Klasę możesz zmienić, kiedy chcesz.'
    return (
      <div className="kpvf"><div className="cta">
        {onBack ? <Btn tone="c" className="wp9-ink" onClick={onBack}>Wracam do klasy</Btn> : <BtnLink tone="c" className="wp9-ink" href="/klasy">Wracam do klasy</BtnLink>}<small>{when}</small>
      </div></div>
    )
  }
  if (archived) return <div className="kpvf"><p className="wp9-note">Klasa zarchiwizowana: nikt już do niej nie dołączy, a jej punkty zostają na pamiątkę.</p></div>
  if (wait && mine)
    return (
      <div className="kpvf"><div className="cta">
        <Btn off>Zmiana za {days(wait)}</Btn><small>Klasę zmieniasz raz na {days(rules.switchCooldownDays)}. W {mine.name} jesteś od {day(mine.joinedAt)}.</small>
      </div></div>
    )

  const join = async () => {
    if (!asking) return setAsking(true)
    if (!promised || busy) return
    setBusy(true)
    const answer = await post('/api/clans/join', { clanId: target.id, pledge: true })
    if (!answer.ok) {
      say(answer.error, { bad: true })
      setBusy(false)
      return
    }
    sfx.play('great')
    // a mistake corrected on the first day does not start the 24 hours again
    say(grace ? `Jesteś w ${target.name}.` : `Jesteś w ${target.name}. Pomyłka? Masz 24 h.`, { sound: null })
    await onJoined()
  }
  return (
    <div ref={foot} className="kpvf">
      {asking && (
        <>
          <ul className="klrules" id={about}>
            <li>Twoje gry zaczną się liczyć od razu, do {money(rules.dailyCap)} pkt dziennie.</li>
            <li>Klasę zmienisz raz na {days(rules.switchCooldownDays)}. Pomyłkę możesz poprawić w ciągu 24 h.</li>
            <li>Punkty, które dałeś, zostają w klasie, nawet jeśli ją zmienisz.</li>
            <li>Boty, skrypty, autoclickery i makra są zakazane. Kara to ban na wszystkie Twoje konta, a klasa traci te punkty.</li>
          </ul>
          <div className="agree">
            <button type="button" className={`tog ${promised ? 'on' : ''}`} role="switch" aria-checked={promised} aria-label="Gram sam, bez botów i cudzych kont" aria-describedby={about} autoFocus onClick={() => setPromised(!promised)}><i /></button>
            <span aria-hidden>Gram sam, bez botów i cudzych kont</span>
          </div>
        </>
      )}
      <div className="cta">
        <Btn tone={asking ? 'l' : undefined} off={asking && !promised} data-sfx={asking && promised ? 'none' : undefined} aria-busy={busy} onClick={() => void join()}>{asking ? 'Dołączam do' : mine ? 'Przejdź do' : 'Dołącz do'} {target.name}</Btn>
        <small>{!asking ? 'Podglądać możesz każdą klasę.' : promised ? '' : 'Najpierw potwierdź, że grasz sam.'}</small>
      </div>
    </div>
  )
}
