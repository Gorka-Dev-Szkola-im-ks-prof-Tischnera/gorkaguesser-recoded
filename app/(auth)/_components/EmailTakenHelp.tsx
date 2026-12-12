'use client'

import Link from 'next/link'
import { ggArt } from '@/lib/ggAssets'

/**
 * What to do when GorkaAPI answers `email_taken`.
 *
 * That code means the school address the player just proved they own is
 * already the e-mail of a GórkaGuesser account made the old way, with a
 * password. The flow never merges the two on its own (lib/gorkaapi/accounts.ts
 * explains why), so this card spells out the way through instead of a single
 * error line: sign in to the old account, then link it from the profile.
 *
 * The password reset goes to that same school mailbox, which the player has
 * just shown they can read, so "Nie pamiętam hasła" is a real way out too.
 */
export function EmailTakenHelp({ onUsePassword }: { onUsePassword?: () => void }) {
  const primary =
    'flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#141118] px-4 font-display text-[16px] uppercase tracking-[1px] text-white no-underline shadow-[3px_4px_0_rgb(0_0_0_/_0.35)] transition-[translate] duration-150 hover:-translate-y-0.5'
  return (
    <div
      role="alert"
      className="flex -rotate-[0.5deg] flex-col gap-3 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-3.5 text-[#141118] shadow-[4px_5px_0_var(--gg-shadow)]"
    >
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggArt('blobNervous')}
          alt=""
          aria-hidden
          draggable={false}
          className="w-12 flex-none select-none"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <strong className="font-display text-[17px] uppercase leading-tight tracking-[0.5px]">
            Ten szkolny mail ma już konto
          </strong>
          <span className="font-ui text-[14px] leading-snug">
            Ktoś, pewnie Ty, założył kiedyś konto GórkaGuesser hasłem na ten adres. Nie zakładamy
            drugiego, tylko łączymy je ze szkolnym kontem.
          </span>
        </div>
      </div>

      <ol className="m-0 flex list-none flex-col gap-2 p-0 font-ui text-[14px] leading-snug">
        <li className="flex gap-2">
          <span aria-hidden className="font-num text-[18px] leading-none">1</span>
          <span>
            <span className="sr-only">Krok 1: </span>Zaloguj się na stare konto nazwą i hasłem.
          </span>
        </li>
        <li className="flex gap-2">
          <span aria-hidden className="font-num text-[18px] leading-none">2</span>
          <span>
            <span className="sr-only">Krok 2: </span>W Profilu kliknij <b>Połącz z GorkaAPI</b>. Od
            tej pory wchodzisz szkolnym kontem, a postępy zostają.
          </span>
        </li>
      </ol>

      {/* On /login this opens the password form in place; anywhere else it
          goes to /login with the form already open. */}
      {onUsePassword ? (
        <button type="button" onClick={onUsePassword} className={primary}>
          Zaloguj się hasłem
        </button>
      ) : (
        <Link href="/login?haslo=1" className={primary}>
          Zaloguj się hasłem
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-3 font-ui text-[13px] font-bold">
        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 items-center text-[#141118] underline decoration-wavy underline-offset-4"
        >
          Nie pamiętam hasła
        </Link>
        <Link
          href="/contact?kategoria=konto"
          className="inline-flex min-h-11 items-center text-[#141118] underline decoration-wavy underline-offset-4"
        >
          To nie moje konto
        </Link>
      </div>
    </div>
  )
}
