'use client'

import { useLowTimeFx, writeLowTimeFx } from '@/components/settings/lowTimeFx'

/**
 * "Efekt kończącego się czasu" on /dostepnosc: the same switch the Ustawienia
 * sheet has, writing the same localStorage key, so a player who reads about
 * the red rim can turn it off right here. The two stay in step through the
 * store in components/settings/lowTimeFx.ts.
 *
 * The server render answers "on" (the default); a player who turned it off
 * sees the switch settle on the first client render.
 */
export default function LowTimeFxSwitch() {
  const on = useLowTimeFx()
  return (
    <div className="mt-2 border-[3px] border-dashed border-[var(--gg-sketch)] p-4">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => writeLowTimeFx(!on)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent p-0 text-left"
      >
        <span className="min-w-0">
          <span className="block font-ui text-[14px] font-bold text-[var(--gg-ink)]">Efekt kończącego się czasu</span>
          <span className="mt-0.5 block font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]">
            Czerwona winieta na brzegach ekranu i lekkie drżenie w ostatnich sekundach rundy. Przy ograniczonym ruchu
            zostaje sama czerwona ramka.
          </span>
        </span>
        <span
          aria-hidden
          className={`flex h-[26px] w-[48px] flex-none items-center border-[3px] border-[var(--gg-edge)] px-[3px] shadow-[2px_2px_0_var(--gg-shadow)] ${
            on ? 'justify-end bg-[var(--gg-lime)]' : 'justify-start bg-[var(--gg-track)]'
          }`}
        >
          <span className="h-[14px] w-[14px] bg-[var(--gg-edge)]" />
        </span>
      </button>
    </div>
  )
}
