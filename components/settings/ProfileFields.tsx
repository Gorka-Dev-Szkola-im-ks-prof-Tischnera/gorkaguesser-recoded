'use client'

import { say } from '@/components/redesign/app/say'
import type { OwnProfileAnswer, ProfileChange } from '@/lib/profileSocialTypes'
import { Row } from './parts'
import { SelfSaving } from './SelfSaving'

/** PATCH /api/profile takes no more than this. */
const NAME_MAX = 32
const CONTACT_MAX = 50

/** What others see besides the pictures and the description: the name, and where to write. `onSave` resolves with the reason it was refused, or null. */
export function ProfileFields({ me, onSave }: { me: OwnProfileAnswer; onSave: (part: ProfileChange) => Promise<string | null> }) {
  const save = (key: 'displayName' | 'discord' | 'instagram', done: string) => async (text: string) => {
    const before = me[key]
    const refused = await onSave({ [key]: text })
    if (!refused) say(text ? done : done.replace(/zapisany$/, 'usunięty'), { sound: 'copy', undo: before || key !== 'displayName' ? () => void onSave({ [key]: before }).then((why) => why && say(why, { bad: true })) : undefined })
    return refused
  }
  return (
    <>
      <Row icon="j-smile" title="Nazwa" hint={`Tak widzą Cię inni. Logujesz się dalej jako @${me.username}.`}>
        <div className="twof wp6-one">
          <SelfSaving key={me.displayName} name="Wyświetlana nazwa" value={me.displayName} max={NAME_MAX} placeholder={me.username} onSave={save('displayName', 'Nazwa zmieniona')} />
        </div>
      </Row>
      <Row icon="i-chat" title="Discord i Instagram" hint="Widać je na Twoim profilu. Po nich znajdziemy Cię też w szkole z GorkaCoinem.">
        <div className="twof">
          <SelfSaving key={`d${me.discord}`} name="Discord" value={me.discord} max={CONTACT_MAX} placeholder="nick na Discordzie" onSave={save('discord', 'Discord zapisany')} />
          <SelfSaving key={`i${me.instagram}`} name="Instagram" at value={me.instagram} max={CONTACT_MAX} placeholder="nick" onSave={save('instagram', 'Instagram zapisany')} />
        </div>
      </Row>
    </>
  )
}
