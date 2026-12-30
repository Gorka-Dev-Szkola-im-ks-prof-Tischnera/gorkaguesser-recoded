'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { ReadPage } from '@/components/site/ReadPage'
import { Sent } from '@/components/site/Sent'
import type { ContactCategory } from './categories'
import { ContactForm, draftFrom } from './ContactForm'
import { NoTalk, TalkList, TalkView } from './Talks'
import type { Desk } from './talks'
import { Ways } from './Ways'

export interface ContactClientProps {
  /** from `?kategoria=`, already checked by the page */
  initialCategory: ContactCategory | null
  /** from `?email=`, already checked by the page */
  initialEmail: string | null
  helpUrl: string | null
  /** a player's conversations, `null` for a guest */
  desk: Desk | null
  /** the address names a conversation */
  asked: boolean
  staff: boolean
  /** what stands under the form for everybody */
  children: ReactNode
}

/** The form for everybody and the conversations of a player. What somebody has typed survives a look into a conversation. */
export function ContactClient({ initialCategory, initialEmail, helpUrl, desk, asked, staff, children }: ContactClientProps) {
  const router = useRouter()
  const { phone } = useLayout()
  const [draft, setDraft] = useState(() => draftFrom(initialCategory, initialEmail))
  /** where the answer goes; `null` for a player, who gets it here */
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  // "Wysłane" has done its job once a conversation is open
  if (sent && asked) setSent(false)

  const onSent = () => {
    setSentTo(desk ? null : draft.email.trim())
    setSent(true)
    setDraft(draftFrom(null, null))
    router.refresh()
  }

  return (
    <ReadPage page="contact" aside={<Ways />} asideName="Inne drogi">
      {phone && <Ways />}
      {desk && asked ? (
        desk.open ? <TalkView key={desk.open.id} talk={desk.open} now={desk.now} /> : <NoTalk />
      ) : (
        <>
          {desk && <TalkList talks={desk.talks} now={desk.now} staff={staff} />}
          {sent ? (
            <Sent actions={<><Btn tone="y" onClick={() => setSent(false)}>Napisz jeszcze jedną</Btn><BtnLink tone="c" href="/faq">Zajrzyj do pytań</BtnLink></>}>
              {sentTo === null ? 'Odpowiedź pojawi się tutaj, w Twoich rozmowach, i w powiadomieniach.' : <>Odpowiedź przyjdzie na <b>{sentTo}</b>, zwykle w 24 do 48 godzin, w weekend czasem później. Zajrzyj też do spamu.</>}
            </Sent>
          ) : (
            <ContactForm draft={draft} change={(part) => setDraft((d) => ({ ...d, ...part }))} guest={!desk} helpUrl={helpUrl} onSent={onSent} />
          )}
        </>
      )}
      {children}
    </ReadPage>
  )
}
