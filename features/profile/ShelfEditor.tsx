'use client'

import { useState, type ReactNode } from 'react'
import { BadgeArt } from '@/components/badges'
import { ThingArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { Btn, Sheet } from '@/components/redesign/ui'
import { BADGES, SHOWCASE_MAX, type ShowcaseEntry } from '@/lib/badges'
import type { OwnProfileAnswer, ShowcaseView } from '@/lib/profileSocialTypes'
import { sfx } from '@/lib/redesign/sfx'
import { call } from './api'

/** Things with a look. Boosts, chests and unlocks are not for showing off. */
const SHOWN = new Set(['avatar_frame', 'profile_theme', 'title', 'guess_pin', 'font', 'name_style', 'sticker', 'cosmetic'])
const keyOf = (e: ShowcaseEntry) => `${e.kind}:${e.id}`
const entryOf = (e: ShowcaseView): ShowcaseEntry => (e.kind === 'badge' ? { kind: 'badge', id: e.id } : { kind: 'item', id: e.id })

const save = (entries: ShowcaseView[]) => call('PUT', '/api/profile/showcase', { entries: entries.map(entryOf) })

/** Picks what stands in the "Gablota": tap to put it there, tap again to take it away, in the order of tapping. */
export function ShelfEditor({ me, onSaved, onClose }: { me: OwnProfileAnswer; onSaved: (next: ShowcaseView[]) => void; onClose: () => void }) {
  const player = usePlayer()
  const [picked, setPicked] = useState<ShowcaseView[]>(me.social.showcase)
  const [busy, setBusy] = useState(false)
  const things = me.inventory.filter((row) => SHOWN.has(row.item.category))

  const toggle = (entry: ShowcaseView) => {
    if (picked.some((p) => keyOf(p) === keyOf(entry))) return setPicked(picked.filter((p) => keyOf(p) !== keyOf(entry)))
    if (picked.length >= SHOWCASE_MAX) return say(`W gablocie mieszczą się ${SHOWCASE_MAX} rzeczy. Kliknij którąś, żeby ją wyjąć.`, { bad: true, id: 'shelf' })
    setPicked([...picked, entry])
  }

  const done = async () => {
    setBusy(true)
    const before = me.social.showcase
    const answer = await save(picked)
    setBusy(false)
    if (!answer.ok) return say(answer.error, { bad: true })
    onSaved(picked)
    onClose()
    say(picked.length ? 'Gablota zapisana' : 'Gablota wyczyszczona', {
      sound: 'copy',
      undo: () => {
        onSaved(before)
        void save(before).then((back) => back.ok || say(back.error, { bad: true }))
      },
    })
  }

  const tile = (entry: ShowcaseView, name: string, art: ReactNode) => {
    const at = picked.findIndex((p) => keyOf(p) === keyOf(entry))
    return (
      <button key={keyOf(entry)} type="button" className={`ti wp6-tile ${at >= 0 ? 'on' : ''}`} aria-pressed={at >= 0} aria-label={at >= 0 ? `${name}, miejsce ${at + 1}. Wyjmij z gabloty` : `${name}. Włóż do gabloty`} onClick={() => { sfx.play(at >= 0 ? 'close' : 'stick'); toggle(entry) }}>
        <span className="peek">{art}</span>
        <span className="tn">{name}</span>
        {at >= 0 && <i aria-hidden className="wp6-no">{at + 1}</i>}
      </button>
    )
  }

  return (
    <Sheet
      name="Gablota"
      note={`Wybierz do ${SHOWCASE_MAX} rzeczy. Pierwsza stoi z lewej`}
      onClose={onClose}
      footer={<><small aria-live="polite">{picked.length} / {SHOWCASE_MAX} na półce</small><Btn tone="y" off={busy} onClick={() => !busy && void done()}>{busy ? 'Zapisuję…' : 'Zapisz'}</Btn></>}
    >
      <div className="setg">
        <small className="optk">Odznaki</small>
        {me.social.badges.length > 0
          ? <div className="wp6-tiles">{me.social.badges.map((b) => tile({ kind: 'badge', id: b.id }, BADGES[b.id].name, <BadgeArt id={b.id} size={58} />))}</div>
          : <p className="wp6-none">Jeszcze bez odznak. Pierwsza jest za 7 dni gry pod rząd.</p>}
      </div>
      <div className="setg">
        <small className="optk">Przedmioty</small>
        {things.length > 0
          ? <div className="wp6-tiles">{things.map(({ item }) => tile({ kind: 'item', id: item.id, item }, item.name, <ThingArt item={item} me={player} />))}</div>
          : <p className="wp6-none">Plecak jest pusty. Ramki, tytuły i motywy znajdziesz w sklepie.</p>}
      </div>
    </Sheet>
  )
}
