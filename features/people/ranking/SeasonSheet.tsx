'use client'

import { BtnLink, Sheet } from '@/components/redesign/ui'
import { day, lastDay } from '../words'

/** A season with a board of its own: the running one first, then the finished ones, newest first. */
export interface SeasonChoice {
  id: number
  name: string
  label: string
  startsAt: string
  endsAt: string | null
  live: boolean
}

export function SeasonSheet({ seasons, value, onPick, onClose }: { seasons: SeasonChoice[]; /** id of a finished one, or null for the running one */ value: number | null; onPick: (season: SeasonChoice) => void; onClose: () => void }) {
  return (
    <Sheet name="Który sezon?" note="Skończony zostaje na zawsze" onClose={onClose} width={560} footer={<><small>Co było w każdym sezonie i co z niego masz.</small><BtnLink tone="c" small href="/sezony">Wszystkie sezony</BtnLink></>}>
      <div className="wp9-lil" role="group" aria-label="Sezony">
        {seasons.map((s) => {
          const on = s.live ? value === null : value === s.id
          return (
            <div key={s.id} className="rww">
              <button type="button" className={`rw ${on ? 'mine' : ''}`} aria-pressed={on} onClick={() => onPick(s)}>
                <span aria-hidden className={`ic ${s.live ? 'ic-star' : 'ic-trophy'}`} />
                <span className="gg-grow"><b>{s.name}</b><small>{day(s.startsAt)}{s.endsAt ? ` do ${lastDay(s.endsAt)}` : ''}</small></span>
                {s.live && <span className="tg tg-plain">Teraz</span>}
              </button>
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}
