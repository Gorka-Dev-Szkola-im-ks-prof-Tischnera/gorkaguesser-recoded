'use client'

import { useEffect, useRef, useState } from 'react'
import { money } from '@/components/redesign/Island'
import { Btn, Sheet } from '@/components/redesign/ui'
import { BOT_ROSTER, botTier, closestBot } from '@/lib/bots/roster'
import { ELO_START } from '@/lib/bots/elo'
import { ggBotAvatar } from '@/lib/ggAssets'
import { MODE_ORDER, MODE_RULES } from '@/lib/versusModes'
import type { Gamemode } from '@/lib/versusTypes'
import { Choice, radio, radioKeys } from '../Choice'
import { Face } from '../match/Face'
import { chanceText } from '../rating'
import { modeFace } from '../versusMeta'

const MODES = MODE_ORDER.filter((m) => MODE_RULES[m].botMatch).map((m) => ({ value: m, name: MODE_RULES[m].label, icon: modeFace(m).icon }))

/** The ladder of ten bots, each with an honest word about your chances. The match is rated. */
export function BotSheet({ elo, picked, mode: first, busy, onPlay, onClose }: { /** null until it is known */ elo: number | null; /** the one to start on; the nearest to your rating when left out */ picked?: string | null; mode?: Gamemode; busy: boolean; onPlay: (key: string, mode: Gamemode) => void; onClose: () => void }) {
  const mine = elo ?? ELO_START
  const [key, setKey] = useState(picked ?? closestBot(mine).key)
  const [mode, setMode] = useState<Gamemode>(MODES.some((m) => m.value === first) ? first! : 'standard')
  const bot = BOT_ROSTER.find((b) => b.key === key) ?? BOT_ROSTER[0]
  const list = useRef<HTMLDivElement>(null)
  // On a phone the picked one may lie below the edge, on opening and after "Dobierz do mojego ELO".
  useEffect(() => list.current?.querySelector('.mine')?.scrollIntoView({ block: 'nearest' }), [key])

  return (
    <Sheet
      name="Zagraj z botem"
      note={elo === null ? 'Dziesięć szczebli drabinki' : `Dziesięć szczebli drabinki · Twoje ELO: ${money(elo)}`}
      onClose={onClose}
      footer={<><small>Mecz rankingowy: zmienia ELO i daje monety.</small><Btn off={busy} onClick={() => !busy && onPlay(bot.key, mode)}>{busy ? 'Siadamy…' : `Graj z: ${bot.name}`}</Btn></>}
    >
      <div className="setg wp7-wide">
        <small className="optk">Tryb<em>{MODE_RULES[mode].rule}</em></small>
        <Choice cls="seg two" label="Tryb meczu z botem" options={MODES} value={mode} onPick={setMode} />
      </div>
      <div className="setg wp7-wide">
        <div className="optk"><small>Przeciwnik</small><button type="button" className="lnk lt" onClick={() => setKey(closestBot(mine).key)}>Dobierz do mojego ELO</button></div>
        <div ref={list} className="wp7-bots" role="radiogroup" aria-label="Przeciwnik" onKeyDown={radioKeys}>
          {BOT_ROSTER.map((b) => (
            <div key={b.key} className="rww"><button {...radio(b.key === key)} className={`rw ${b.key === key ? 'mine' : ''}`} data-sfx={b.key === key ? 'none' : 'tab'} onClick={() => setKey(b.key)}>
              <Face p={{ username: b.key, avatarUrl: ggBotAvatar(b.avatar) }} size={44} />
              <span className="gg-grow"><b>{b.name}</b><small>{b.key === key ? b.premise : `${botTier(b.elo)}, ${chanceText(mine, b.elo)}`}</small></span>
              <span className="when">{money(b.elo)}</span>
            </button></div>
          ))}
        </div>
        <small className="gnote">Do statystyk pojedynków z graczami się nie liczy.</small>
      </div>
    </Sheet>
  )
}
