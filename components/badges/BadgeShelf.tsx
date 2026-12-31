import {
  BADGES,
  BADGE_IDS,
  BADGE_TIER_LABELS,
  LEVEL_BADGE_LEVELS,
  STREAK_BADGE_DAYS,
  VERSUS_BADGE_WINS,
  type BadgeId,
} from '@/lib/badges'
import { BadgeArt } from './BadgeArt'

/** One earned badge as the API sends it (lib/badgesServer.ts BadgeView). */
export interface BadgeShelfItem {
  id: BadgeId
  grantedAt?: string | null
  reason?: string | null
}

/** What the badges still ahead are measured against (your own profile). */
export interface BadgeProgress {
  streakBest: number
  level: number
  versusWins: number
}

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Warsaw' })

/** How far along a badge of a ladder is: [what one has, what it takes, what is counted]. Null for a badge that is given, not collected. */
function progressOf(id: BadgeId, p: BadgeProgress): [number, number, string] | null {
  if (id in STREAK_BADGE_DAYS) return [p.streakBest, STREAK_BADGE_DAYS[id as keyof typeof STREAK_BADGE_DAYS], 'dni']
  if (id in LEVEL_BADGE_LEVELS) return [p.level, LEVEL_BADGE_LEVELS[id as keyof typeof LEVEL_BADGE_LEVELS], 'poziom']
  if (id in VERSUS_BADGE_WINS) return [p.versusWins, VERSUS_BADGE_WINS[id as keyof typeof VERSUS_BADGE_WINS], 'wygranych']
  return null
}

/** The next step of every ladder. BADGE_IDS lists each of them from low to high. */
function aheadOf(earned: Set<BadgeId>, progress: BadgeProgress): { id: BadgeId; have: number; need: number; what: string }[] {
  const families = new Set<string>()
  return BADGE_IDS.flatMap((id) => {
    const steps = progressOf(id, progress)
    if (!steps || earned.has(id) || families.has(BADGES[id].family)) return []
    families.add(BADGES[id].family)
    const [have, need, what] = steps
    return [{ id, have: Math.min(have, need), need, what }]
  })
}

/**
 * The badges of a profile. A tap on one opens how it is earned and, when somebody gave it, when and what for. With `progress` the next
 * badge of every ladder follows, with how far it still is. <details> does the opening, so it needs no script and works in the first HTML.
 */
export function BadgeShelf({ badges, progress }: { badges: readonly BadgeShelfItem[]; progress?: BadgeProgress | null }) {
  const ahead = progress ? aheadOf(new Set(badges.map((b) => b.id)), progress) : []
  if (badges.length === 0 && ahead.length === 0) return <p className="wp6-none wp6-in">Jeszcze bez odznak.</p>

  return (
    <ul className="wp6-badges">
      {badges.map((b) => {
        const { name, how, tier } = BADGES[b.id]
        return (
          <li key={b.id}>
            <details className="wp6-badge">
              <summary>
                <BadgeArt id={b.id} size={48} />
                <span><b>{name}</b><small className={`t-${tier}`}>{BADGE_TIER_LABELS[tier]}</small></span>
              </summary>
              <p>{how}</p>
              {b.reason && <p>„{b.reason}”</p>}
              {b.grantedAt && <p><small>Przyznana {dateLabel(b.grantedAt)}</small></p>}
            </details>
          </li>
        )
      })}
      {ahead.map(({ id, have, need, what }) => (
        <li key={id}>
          <div className="wp6-badge ahead">
            <BadgeArt id={id} size={48} />
            <span>
              <b>{BADGES[id].name}</b>
              <small>{what === 'poziom' ? `poziom ${have} / ${need}` : `${have} / ${need} ${what}`}</small>
              <i aria-hidden className="pbar"><i style={{ width: `${(have / need) * 100}%` }} /></i>
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}
