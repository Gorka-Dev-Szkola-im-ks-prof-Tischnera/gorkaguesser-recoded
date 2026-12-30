'use client'

import { useEffect, useState } from 'react'
import { money } from '@/components/redesign/Island'
import { Btn, Section } from '@/components/redesign/ui'
import { usePlayer } from '@/components/redesign/app/player'
import { ggBotAvatar } from '@/lib/ggAssets'
import { getBot } from '@/lib/bots/roster'
import { plural } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { Choice, type Option } from '../Choice'
import { Face } from '../match/Face'
import { onLadder } from '../rating'

const QUEUES: readonly (Option<QuickMatchMode> & { rule: string })[] = [
  { value: 'standard', name: 'Klasyk 1v1', icon: 'ic-trophy', rule: '5 rund · suma punktów' },
  { value: 'blitz', name: 'Blitz 1v1', icon: 'ic-bolt', rule: '5 rund po 20 s · liczy się tempo' },
]

/** "Nobody yet" for this long and the server offers a bot (QUICK_MATCH_TIMEOUT_MS in lib/socket/roomState.ts). */
const OFFER_AFTER_S = 25

export interface QuickMatch {
  mode: QuickMatchMode
  waiting: boolean
  /** how many wait in this queue, you included */
  inQueue: number
  /** the bot on offer: from the server after a while with nobody, or asked for */
  offer: string | null
  botBusy: boolean
  pick: (mode: QuickMatchMode) => void
  search: (mode: QuickMatchMode) => void
  cancel: () => void
  /** stops waiting and puts the bot nearest to your rating on the card */
  askForBot: () => void
  playBot: (key: string) => void
  /** back to waiting for a person */
  keepWaiting: () => void
}

/** Your rating and the queue: choosing one, waiting in it, and the bot that steps in when nobody comes. A found player is already the lobby. */
export function QuickMatchCard({ elo, quick, onBots }: { /** null until it is known */ elo: number | null; quick: QuickMatch; onBots: () => void }) {
  const { mode, waiting, offer } = quick
  const queue = QUEUES.find((q) => q.value === mode) ?? QUEUES[0]
  const other = QUEUES.find((q) => q.value !== mode) ?? QUEUES[1]

  return (
    <section aria-label="Szybki mecz">
      <Section name="Szybki mecz" note={waiting ? 'Szukam rywala' : 'Rywal albo bot na Twoim poziomie'} />
      <div className="rww wp7-row"><div className={`qhero ${offer ? 'hit' : waiting ? 'wait' : ''}`}>
        <Rating elo={elo} />
        {offer ? <Offer elo={elo} quick={quick} botKey={offer} onBots={onBots} /> : waiting ? (
          <>
            <Waiting key={mode} name={String(queue.name)} inQueue={quick.inQueue} />
            <div className="cta">
              <Btn tone="k" small data-sfx="close" onClick={quick.cancel}>Anuluj</Btn>
              <Btn tone="c" small onClick={quick.askForBot}>Nie czekam, dawaj bota</Btn>
              <button type="button" className="lnk" onClick={() => quick.search(other.value)}>Przejdź do: {other.name}</button>
            </div>
          </>
        ) : (
          <>
            <Choice cls="seg two" label="Kolejka" options={QUEUES} value={mode} onPick={quick.pick} />
            <div className="cta"><Btn onClick={() => quick.search(mode)}>Szukaj meczu</Btn><small>{queue.rule}</small></div>
            <p className="qfine">Gdy przez {OFFER_AFTER_S} sekund nikt się nie zgłosi, dostajesz bota ze swojego poziomu. ELO rośnie i spada w meczach z botami.</p>
          </>
        )}
      </div></div>
    </section>
  )
}

function Rating({ elo }: { elo: number | null }) {
  const at = onLadder(elo ?? 0)
  const about = elo === null ? 'Sprawdzam…' : at.next ? `${at.title} · do „${at.next}” brakuje ${at.left}` : at.title
  return (
    <div className="qelo" role="img" aria-label={elo === null ? 'Twoje ELO: sprawdzam' : `Twoje ELO: ${elo}, ${about}`}>
      <span className="elov">{Array.from({ length: at.chevrons }, (_, k) => <i key={k} />)}</span>
      <div className="gg-grow"><b>{elo === null ? '…' : money(elo)}<i>ELO</i></b><small>{about}</small><span className="pbar" style={{ marginTop: 6 }}><i style={{ width: `${elo === null ? 0 : Math.round(at.share * 100)}%` }} /></span></div>
    </div>
  )
}

/** Mounted when the waiting begins, so its clock starts at zero. The search pings like a sonar. */
function Waiting({ name, inQueue }: { name: string; inQueue: number }) {
  const [secs, setSecs] = useState(0)
  useEffect(() => {
    const clock = setInterval(() => setSecs((s) => s + 1), 1000)
    const sonar = setInterval(() => sfx.play('ping'), 1250)
    return () => {
      clearInterval(clock)
      clearInterval(sonar)
    }
  }, [])
  const others = Math.max(0, inQueue - 1)
  return (
    <div className="qscan">
      <span aria-hidden className="qradar"><i /><i /></span>
      <div className="gg-grow" role="status"><b>Szukam gracza</b><small>{name} · {others ? `w kolejce oprócz Ciebie: ${others} ${plural(others, 'osoba', 'osoby', 'osób')}` : 'na razie jesteś w kolejce sam'}</small></div>
      <em aria-label="Czekasz">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</em>
    </div>
  )
}

function Offer({ elo, quick, botKey, onBots }: { elo: number | null; quick: QuickMatch; botKey: string; onBots: () => void }) {
  const me = usePlayer()
  const bot = getBot(botKey)
  if (!bot) return null
  return (
    <>
      <div className="qvs" role="status" aria-label={`Bot dla Ciebie: ${bot.name}, ${bot.elo} ELO`}>
        <div className="qside"><Face p={{ username: me?.username ?? '', avatarUrl: me?.avatarUrl }} size={58} /><b>Ty</b><small>{elo === null ? '…' : money(elo)}</small></div>
        <span aria-hidden className="qx">VS</span>
        <div className="qside"><Face p={{ username: bot.key, avatarUrl: ggBotAvatar(bot.avatar) }} size={58} /><b>{bot.name}</b><small>bot · {money(bot.elo)}</small></div>
      </div>
      <p className="qfine wp7-mid">{quick.waiting ? 'Nikt się jeszcze nie zgłosił, więc może ten bot? ' : ''}To mecz rankingowy, bot jest blisko Twojego ELO.</p>
      <div className="cta wp7-mid">
        <Btn tone="l" off={quick.botBusy} onClick={() => !quick.botBusy && quick.playBot(bot.key)}>Gram z botem</Btn>
        <button type="button" className="lnk" onClick={onBots}>Inny bot</button>
        <button type="button" className="lnk" onClick={quick.keepWaiting}>Czekaj dalej na gracza</button>
      </div>
    </>
  )
}
