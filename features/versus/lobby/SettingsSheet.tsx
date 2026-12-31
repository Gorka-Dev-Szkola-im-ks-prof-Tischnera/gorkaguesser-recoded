'use client'

import { useEffect, useRef, useState } from 'react'
import { Btn, Sheet } from '@/components/redesign/ui'
import { modeRule } from '@/lib/versusModes'
import type { Gamemode, RoomSettings } from '@/lib/versusTypes'
import { RoomForm } from './RoomForm'
import { SUGGESTED, changeOf, changedKeys, draftOf, inMode, settingName, type RoomDraft } from './roomForm'

/** Rounds are remembered per mode while the sheet is open, so a look at another mode does not lose them. */
export function useRounds(start: Pick<RoomSettings, 'gamemode' | 'rounds'>) {
  const [rounds, setRounds] = useState<Partial<Record<Gamemode, number>>>({ [start.gamemode]: start.rounds })
  return {
    remember: (s: RoomDraft) => setRounds((was) => ({ ...was, [s.gamemode]: s.rounds })),
    enter: (s: RoomDraft, next: Gamemode) => inMode(s, next, rounds[next]),
  }
}

interface Props {
  settings: RoomSettings
  onClose: () => void
  onPowerUps: () => void
}

/** The host changes the room as he taps: every tap is one `change_settings`, and everybody sees it at once. */
export function HostSettings({ settings, bot, onChange, onClose, onPowerUps }: Props & { bot: boolean; onChange: (change: Partial<RoomSettings>) => void }) {
  const [draft, setDraft] = useState(() => draftOf(settings))
  const { remember, enter } = useRounds(settings)

  // The room has the last word, but not in the middle of a row of quick taps: its answer to the first one would take back the second.
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    settle.current = setTimeout(() => setDraft(draftOf(settings)), 500)
    return () => clearTimeout(settle.current)
  }, [settings])

  const apply = (next: RoomDraft) => {
    clearTimeout(settle.current)
    const change = changeOf(draft, next)
    setDraft(next)
    remember(next)
    if (Object.keys(change).length) onChange(change)
  }

  return (
    <Sheet name="Ustawienia pokoju" note="Zmieniasz na żywo, wszyscy widzą to od razu" onClose={onClose} footer={<><small>{modeRule(draft.gamemode, draft)}</small><Btn tone="y" data-sfx="close" onClick={onClose}>Gotowe</Btn></>}>
      <RoomForm draft={draft} role="host" bot={bot} put={(patch) => apply({ ...draft, ...patch })} pickMode={(mode) => apply(enter(draft, mode))} onPowerUps={onPowerUps} />
    </Sheet>
  )
}

const mayAsk = (key: string) => (SUGGESTED as readonly string[]).includes(key)

/** Everybody else puts a proposal together and sends it in one go. */
export function GuestProposal({ settings, bot, onSend, onClose, onPowerUps }: Props & { bot: boolean; onSend: (wish: Partial<RoomSettings>) => void }) {
  const [draft, setDraft] = useState(() => draftOf(settings))
  const { remember, enter } = useRounds(settings)
  const apply = (next: RoomDraft) => {
    setDraft(next)
    remember(next)
  }
  const changed = changedKeys(settings, draft).filter(mayAsk)
  const send = () => {
    if (!changed.length) return
    onSend(Object.fromEntries(Object.entries(changeOf(settings, draft)).filter(([k]) => mayAsk(k))))
    onClose()
  }

  return (
    <Sheet
      name="Zaproponuj hostowi"
      note="Wybierz, co byś zmienił. Host przyjmie albo odrzuci."
      onClose={onClose}
      footer={<><small role="status">{changed.length ? `Zmieniasz: ${changed.map((k) => settingName(k, draft.gamemode).toLowerCase()).join(', ')}` : 'Na razie nic nie zmieniłeś'}</small><Btn off={!changed.length} data-sfx={changed.length ? 'sent' : 'none'} onClick={send}>Wyślij hostowi</Btn></>}
    >
      <RoomForm draft={draft} role="guest" bot={bot} put={(patch) => apply({ ...draft, ...patch })} pickMode={(mode) => apply(enter(draft, mode))} onPowerUps={onPowerUps} />
    </Sheet>
  )
}
