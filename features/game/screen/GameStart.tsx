'use client'

import { Screen } from '@/components/redesign/Screen'
import { RoundCover } from './RoundCover'

/** While the server picks the photos. The same cover as over a round, so the first photo comes up from under it without a jump. */
export function GameStart({ round = 1, back = false, still = true }: { round?: number; /** a game that was going on */ back?: boolean; still?: boolean }) {
  return (
    <Screen cls="gm m-solo wp2-round" wall={false} still overlay={<RoundCover round={round} note={back ? 'Wracasz do gry' : 'Losuję miejsce'} still={still} />}>
      <main id="tresc" tabIndex={-1}><h1 className="sr-only">Gra solo</h1></main>
    </Screen>
  )
}
