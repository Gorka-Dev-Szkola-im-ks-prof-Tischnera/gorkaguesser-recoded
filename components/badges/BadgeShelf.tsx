import {
  BADGES,
  BADGE_IDS,
  BADGE_TIER_LABELS,
  LEVEL_BADGE_LEVELS,
  STREAK_BADGE_DAYS,
  VERSUS_BADGE_WINS,
  type BadgeId,
  type BadgeTier,
} from '@/lib/badges'
import { BadgeArt } from './BadgeArt'

/** One earned badge as the API sends it (lib/badgesServer.ts BadgeView). */
export interface BadgeShelfItem {
  id: BadgeId
  grantedAt?: string | null
  reason?: string | null
}

/** What the "do zdobycia" cards measure progress against (own profile). */
export interface BadgeProgress {
  streakBest: number
  level: number
  versusWins: number
}

const TIER_TAPE: Record<BadgeTier, string> = {
  bronze: 'bg-[#c9783a] text-[#141118]',
  silver: 'bg-[#c9c2d6] text-[#141118]',
  gold: 'bg-[var(--gg-yellow)] text-[#141118]',
  special: 'bg-[var(--gg-pink)] text-[#141118]',
}

const TILTS = ['-rotate-1', 'rotate-[0.8deg]', '-rotate-[0.5deg]', 'rotate-1']

function dateLabel(iso: string) {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

/**
 * "12 / 30 dni" for a ladder badge the player has not reached yet. The count
 * pair is joined with no-break spaces so a narrow card never leaves "/ 25"
 * alone on the next line; "poziom" may still wrap above it.
 */
function progressLabel(id: BadgeId, p: BadgeProgress): string | null {
  if (id in STREAK_BADGE_DAYS) return `${Math.min(p.streakBest, STREAK_BADGE_DAYS[id as keyof typeof STREAK_BADGE_DAYS])}\u00a0/\u00a0${STREAK_BADGE_DAYS[id as keyof typeof STREAK_BADGE_DAYS]} dni`
  if (id in LEVEL_BADGE_LEVELS) return `poziom ${p.level}\u00a0/\u00a0${LEVEL_BADGE_LEVELS[id as keyof typeof LEVEL_BADGE_LEVELS]}`
  if (id in VERSUS_BADGE_WINS) return `${Math.min(p.versusWins, VERSUS_BADGE_WINS[id as keyof typeof VERSUS_BADGE_WINS])}\u00a0/\u00a0${VERSUS_BADGE_WINS[id as keyof typeof VERSUS_BADGE_WINS]} wygranych`
  return null
}

/**
 * The profile's badge shelf: every earned badge as a die-cut card (art, name,
 * tier tape); a tap opens how it is earned and, for a granted one, when.
 * With `progress` (the owner's own profile) the ladder badges still ahead
 * follow, faded, with how far along the player is.
 *
 * <details> does the opening, so there is no client JS and nothing to
 * animate. No hooks: renders on the server too.
 */
export function BadgeShelf({
  badges,
  progress,
  className,
}: {
  badges: readonly BadgeShelfItem[]
  progress?: BadgeProgress | null
  className?: string
}) {
  const earned = new Set(badges.map((b) => b.id))
  // The next step of each ladder only (BADGE_IDS lists each ladder low to high).
  const ahead: BadgeId[] = []
  if (progress) {
    const families = new Set<string>()
    for (const id of BADGE_IDS) {
      const fam = BADGES[id].family
      if (earned.has(id) || families.has(fam) || progressLabel(id, progress) === null) continue
      families.add(fam)
      ahead.push(id)
    }
  }

  if (badges.length === 0 && ahead.length === 0) {
    return (
      <p className={`m-0 font-hand text-[20px] text-[var(--gg-muted)] ${className ?? ''}`}>
        jeszcze bez odznak
      </p>
    )
  }

  return (
    <ul className={`m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 ${className ?? ''}`}>
      {badges.map((b, i) => {
        const def = BADGES[b.id]
        return (
          <li key={b.id} className={TILTS[i % TILTS.length]}>
            <details className="group h-full border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 px-2.5 py-2 [&::-webkit-details-marker]:hidden">
                <BadgeArt id={b.id} size={44} className="flex-none" />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-ui text-[13px] font-bold leading-tight text-[var(--gg-ink)]">{def.name}</span>
                  <span className={`w-fit border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px] ${TIER_TAPE[def.tier]}`}>
                    {BADGE_TIER_LABELS[def.tier]}
                  </span>
                </span>
              </summary>
              <div className="border-t-2 border-dashed border-[var(--gg-rule)] px-2.5 pb-2.5 pt-2">
                <p className="m-0 font-ui text-[12px] leading-snug text-[var(--gg-muted)]">{def.how}</p>
                {b.reason && <p className="m-0 mt-1 font-hand text-[16px] leading-tight text-[var(--gg-ink)]">„{b.reason}”</p>}
                {b.grantedAt && (
                  <p className="m-0 mt-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                    Przyznana {dateLabel(b.grantedAt)}
                  </p>
                )}
              </div>
            </details>
          </li>
        )
      })}
      {ahead.map((id, i) => {
        const def = BADGES[id]
        return (
          <li key={id} className={TILTS[(badges.length + i) % TILTS.length]}>
            <div className="flex h-full min-h-11 items-center gap-2.5 border-[3px] border-dashed border-[var(--gg-sketch)] px-2.5 py-2">
              <BadgeArt id={id} size={44} className="flex-none opacity-35 grayscale" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-ui text-[13px] font-bold leading-tight text-[var(--gg-muted)]">{def.name}</span>
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  {progressLabel(id, progress!)}
                </span>
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
