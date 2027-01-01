'use client'

import AdSlot from '@/components/ads/AdSlot'
import { GorkaButton } from '@/components/redesign/app/GorkaButton'
import { useGuestNick } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import { BtnLink } from '@/components/redesign/ui'
import { coinsFromScore, xpFromCoins } from '@/lib/scoreUtils'
import { useGuestGameStore } from '../useGuestGameStore'
import { EndScreen } from './EndScreen'

/** The end of a guest's game: the same screen, with what an account would have earned. The result itself stays here, and the words must not promise more. */
export function GuestEnd({ onAgain, home }: { onAgain: () => void; home: string }) {
  const { sessionId, totalScore, totalRounds, rounds, resumed } = useGuestGameStore()
  const { shown: nick } = useGuestNick()
  const player = usePlayer()
  const coins = coinsFromScore(totalScore)
  const xp = xpFromCoins(coins)

  return (
    <EndScreen
      id={`guest-${sessionId}`}
      total={totalScore}
      count={totalRounds}
      rounds={rounds}
      fresh={!resumed}
      who={{ nick, tape: 'Gra jako gość', level: null, face: '/gg/r/icons/ghost.png' }}
      link={typeof window === 'undefined' ? '' : `${window.location.origin}/guest-game`}
      loot={(
        <div className="gend">
          <div className="gendl">
            <b>Z kontem wpadłoby Ci</b>
            <span role="img" aria-label={`Monety: ${coins}`}><i className="ic ic-coin" />{coins}</span>
            <span role="img" aria-label={`XP: ${xp}`}><i className="ic a-xp" />{xp}</span>
            <span role="img" aria-label={`Punkty karnetu: ${xp}`}><i className="ic ic-star" />{xp}</span>
            <span role="img" aria-label="I miejsce w rankingu"><i className="ic ic-trophy" />Ranking</span>
          </div>
          {player ? <BtnLink tone="l" href="/game">Zagraj na swoim koncie</BtnLink> : (
            <>
              <BtnLink tone="l" href="/register" wrap={{ display: 'flex' }} style={{ width: '100%' }}>Załóż konto</BtnLink>
              <GorkaButton text="Mam szkolne konto" />
            </>
          )}
        </div>
      )}
      more={<AdSlot placement="gameSummary" hasContent={rounds.length > 0} />}
      onAgain={onAgain}
      home={home}
    />
  )
}
