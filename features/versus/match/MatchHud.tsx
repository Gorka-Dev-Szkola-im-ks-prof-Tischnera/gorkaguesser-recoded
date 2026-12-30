import { WordArt } from '@/components/redesign/WordArt'
import { plural } from '@/lib/mapCoverage'
import { clock, points } from './seats'

/** The top of a round: the way out, which round it is and what decides it, the clock, and what you have. */
export function MatchHud({ phone, round, total, rule, value, unit, left, low, onLeave }: {
  phone: boolean
  round: number
  /** null in a match without a round cap */
  total: number | null
  rule: string
  value: number
  unit: 'HP' | 'pkt'
  /** seconds, null in a room without a time limit */
  left: number | null
  low: boolean
  /** left out under the result of a round, where the way out has nothing to do */
  onLeave?: () => void
}) {
  // Under the result it is only a picture: the heading there is the result's own.
  const Title = onLeave ? 'h1' : 'div'
  return (
    <>
      <button type="button" className="hx" aria-label="Opuść mecz" onClick={onLeave}><span aria-hidden className="ic i-cross" /></button>
      <div className="hudr">
        <Title aria-label={total === null ? `Runda ${round}` : `Runda ${round} z ${total}`}><WordArt text={total === null ? `RUNDA ${round}` : `RUNDA ${round}/${total}`} cut max={phone ? 17 : 22} width={phone ? 190 : 260} enter="" className="sm" /></Title>
        {rule && <span className="vthr">{rule}</span>}
      </div>
      <div className="stks wp2-score">
        <div className="huds" role="img" aria-label={unit === 'HP' ? `Twoje HP: ${value}` : `Twoja suma: ${value} ${plural(value, 'punkt', 'punkty', 'punktów')}`}><b>{points(value)}</b><small>{unit}</small></div>
      </div>
      {left !== null && <div className={`hudt stks ${low ? 'low' : ''}`} role="timer" aria-label={`Pozostały czas: ${clock(left)}`}><b>{clock(left)}</b></div>}
    </>
  )
}
