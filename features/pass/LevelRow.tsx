import { ThingArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { money } from '@/components/redesign/Island'
import { faceOf } from '@/lib/redesign/faces'
import type { PassReward } from './types'
import { kindOf, nameOf } from './words'

/** What a level gives, on a scrap of paper in the colour of its rarity. */
export function RewardWell({ reward: r }: { reward: PassReward | null }) {
  const me = usePlayer()
  const art = r?.item ? <ThingArt item={r.item} me={me} /> : <span className={`ic thing ${r?.type === 'coins' ? 'ic-coin' : r?.type === 'gems' ? 'ic-gem' : 'a-gift'}`} />
  return <span aria-hidden className="well">{art}</span>
}

/** The rarity colours the row; coins, gems and a reward that is not there yet have none. */
export const rarityOf = (r: PassReward | null) => (r?.item ? `r-${r.item.rarity}` : 'wp5-cash')

/**
 * One level hanging off the ruler. What waits is taken with a press; any other row opens what is on it. It stays the same button when its
 * reward is taken, so a keyboard does not lose its place.
 */
export function LevelRow({ level, reward: r, reached, here, fresh, lack, onClaim, onOpen }: {
  level: number
  /** null while the season has nothing for this level yet */
  reward: PassReward | null
  /** the pass has come this far */
  reached: boolean
  /** the player stands on this level */
  here: boolean
  /** taken a moment ago */
  fresh: boolean
  /** points still missing to this level */
  lack: number
  onClaim: (r: PassReward, from: Element) => void
  onOpen: (level: number) => void
}) {
  const me = usePlayer()
  const got = !!r?.claimed
  const hot = !!r && reached && !got
  const name = r ? nameOf(r) : 'Nagroda w drodze'
  const kind = r?.type === 'item' ? kindOf(r) : ''
  const missing = reached ? '' : `jeszcze ${money(lack)} pkt`
  const state = got ? 'Odebrane' : 'Wkrótce'
  // What can be read on the row, in the same order: a voice command finds it by its words.
  const said = hot ? 'Odbierz' : `${[kind, missing].filter(Boolean).join(' · ') || state}. ${got && kind ? 'Odebrane. ' : ''}Pokaż`
  return (
    <div className={`lv ${rarityOf(r)} ${got ? 'got' : hot ? 'hot' : 'lock'} ${reached ? 'in' : ''} ${fresh ? 'fresh' : ''}`} data-level={level}>
      <span className="num">{level}</span>
      {here && me && <span className="me" role="img" aria-label="Tu jesteś" style={{ backgroundImage: `url("${faceOf(me.avatarUrl, me.username)}")` }} />}
      <div className="rww">
        <button
          type="button"
          className="rw"
          data-sfx={hot ? 'none' : undefined}
          aria-label={`Poziom ${level}: ${name}. ${said}`}
          onClick={(e) => (hot ? onClaim(r, e.currentTarget) : onOpen(level))}
        >
          <RewardWell reward={r} />
          <span className="gg-grow"><b>{name}</b>{' '}{hot ? <span className="claimtag">Odbierz</span> : <small>{kind}{kind && missing && ' · '}{missing && <span className="wp5-nw">{missing}</span>}{!kind && !missing && state}</small>}</span>
          {got && <span className="ic ic-check" style={{ width: 26, height: 26 }} />}
          {!got && !hot && <span className="ic a-lock" style={{ width: 22, height: 28 }} />}
        </button>
      </div>
    </div>
  )
}
