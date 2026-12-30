import { onLadder } from '@/features/versus/rating'
import type { BotSettlement } from '@/features/versus/versusTypes'
import { points } from './seats'

/** What a match against a bot did to the rating. It may come a moment after the podium. */
export function Rating({ match }: { match: BotSettlement | null }) {
  if (!match) return <div className="velo" role="status"><div className="gg-grow"><b>Liczę ranking</b><small>Mecz jest zapisany, wynik zaraz tu będzie.</small></div></div>
  const now = onLadder(match.eloAfter)
  return (
    <div className="velo" role="status">
      <span className="elov" aria-hidden>{Array.from({ length: Math.max(1, now.chevrons) }, (_, k) => <i key={k} />)}</span>
      <div className="gg-grow">
        <b>Ranking {points(match.eloBefore)} → {points(match.eloAfter)}</b>
        <span className="pbar" aria-hidden><i style={{ width: `${now.share * 100}%` }} /></span>
        <small>{match.paid ? `${now.title}${now.next ? ` · do „${now.next}” brakuje ${points(now.left)}` : ''}` : 'Dzienny limit nagród wyczerpany, ranking dalej się liczy.'}</small>
      </div>
      <em className={match.eloDelta < 0 ? 'dn' : ''}>{match.eloDelta > 0 ? '+' : ''}{match.eloDelta}</em>
    </div>
  )
}
