import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { GGIcon } from '@/components/gg'
import type { ProfileSocial } from '@/lib/profileSocialTypes'
import './profileSocial.css'

/** Polish weekday initials, Sunday first (Date.getUTCDay()). */
const WEEKDAY = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb']

/** "1 dzień", "3 dni". */
const days = (n: number) => (n === 1 ? 'dzień' : 'dni')

/**
 * The daily streak on a profile: the live count beside a flame that burns
 * while it is alive, the longest one ever, and the last seven days as a row
 * of ticked squares (today last). The flame flickers in CSS only, so reduced
 * motion stops it. No hooks: renders anywhere.
 */
export function StreakCard({
  streak,
  style,
  className,
}: {
  streak: ProfileSocial['streak']
  style?: CSSProperties
  className?: string
}) {
  const alive = streak.current > 0
  const now = new Date()
  const labels = streak.week.map((_, i) => {
    const d = new Date(now.getTime() - (streak.week.length - 1 - i) * 24 * 60 * 60_000)
    return WEEKDAY[d.getUTCDay()]
  })

  return (
    <section
      aria-label="Seria dzienna"
      style={style}
      className={cn(
        'relative border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 pt-5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] -rotate-[0.4deg]',
        className,
      )}
    >
      <span className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-orange)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
        Seria
      </span>

      <div className="flex items-center gap-3.5">
        <span aria-hidden className={cn('flex-none', alive ? 'gg-prof-flame' : 'opacity-35 grayscale')}>
          <GGIcon group="nature" name="fire" size={52} />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="flex items-baseline gap-1.5">
            <span
              className={cn('font-num text-[34px] leading-none', alive ? 'text-[var(--gg-ink)]' : 'text-[var(--gg-muted)]')}
              style={alive ? { textShadow: '2px 2px 0 var(--gg-orange)' } : undefined}
            >
              {streak.current}
            </span>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
              {days(streak.current)} z rzędu
            </span>
          </span>
          <span className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Rekord: <span className="font-num text-[13px] text-[var(--gg-ink)]">{streak.best}</span> {days(streak.best)}
          </span>
        </div>
      </div>

      <ol className="m-0 mt-3.5 grid list-none grid-cols-7 gap-1.5 p-0" aria-label="Ostatnie 7 dni">
        {streak.week.map((on, i) => {
          const today = i === streak.week.length - 1
          return (
            <li key={i} className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  'flex aspect-square w-full max-w-[38px] items-center justify-center border-2',
                  on
                    ? 'border-[var(--gg-edge)] bg-[var(--gg-orange)] shadow-[2px_2px_0_var(--gg-shadow)]'
                    : 'border-dashed border-[var(--gg-sketch)] bg-transparent',
                  today && on && 'gg-prof-stamp',
                  i % 2 ? 'rotate-[1.5deg]' : '-rotate-[1.5deg]',
                )}
              >
                {on && <GGIcon group="fun" name="checkmark" size={16} />}
                <span className="sr-only">{`${labels[i]}${today ? ' (dziś)' : ''}: ${on ? 'grał(a)' : 'bez gry'}`}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  'font-mono text-[11px] font-bold uppercase leading-none',
                  today ? 'text-[var(--gg-pink-text)]' : 'text-[var(--gg-meta)]',
                )}
              >
                {today ? 'Dziś' : labels[i]}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
