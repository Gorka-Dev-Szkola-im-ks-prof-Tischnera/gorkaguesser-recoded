import { Section } from '@/components/redesign/ui'
import { ELO_START, eloChevron, eloTitle } from '@/lib/bots/elo'
import { botTier, closestBot } from '@/lib/bots/roster'
import { ggBotAvatar } from '@/lib/ggAssets'
import type { ProfileBase } from '@/lib/profileSocialTypes'

/**
 * The rating against bots. A number of its own: the matches in "Statystyki" are won against people. Nothing for somebody who has never
 * played one.
 */
export function BotRating({ who }: { who: Pick<ProfileBase, 'botElo' | 'botPeakElo' | 'botMatchesPlayed' | 'botMatchesWon'> }) {
  const { botElo, botPeakElo, botMatchesPlayed: played, botMatchesWon: won } = who
  if (played === 0 && botElo === ELO_START) return null
  const near = closestBot(botElo)
  const stars = eloChevron(botElo)
  return (
    <section aria-label="Drabinka botów">
      <Section name="Drabinka botów" note={played > 0 ? `${won} z ${played} wygranych (${Math.round((won / played) * 100)}%)` : undefined} />
      <div className="wp6-bot">
        <div className="rww">
          <div className="rw">
            <span aria-hidden className="rav" style={{ backgroundImage: `url(${JSON.stringify(ggBotAvatar(near.avatar))})` }} />
            <div className="gg-grow">
              <b>{eloTitle(botElo)}</b>
              <small>Równy bot: {botTier(near.elo)}</small>
            </div>
            <div className="wp6-elo">
              <b>{botElo}</b>
              {stars > 0 && <span aria-hidden className="wp6-stars">{Array.from({ length: stars }, (_, i) => <i key={i} className="ic ic-star" />)}</span>}
              <small>rekord {botPeakElo}</small>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
