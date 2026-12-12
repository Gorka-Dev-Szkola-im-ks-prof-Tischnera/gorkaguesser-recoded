import type { GorkaApiErrorCode } from '@/lib/gorkaapi/types'

/**
 * Polish copy for every way the GorkaAPI flow can end badly.
 *
 * The server side never sends text, only the machine code from
 * `lib/gorkaapi/types.ts`, so this table is the single place the wording lives
 * and it can be reworded without touching a route handler. Codes that would
 * only confuse a player (`token_exchange_failed`, `userinfo_failed`,
 * `missing_claims`, `ticket_invalid`) deliberately have no entry: they fall
 * through to the generic line, which is all a player can act on anyway.
 */
const MESSAGES: Partial<Record<GorkaApiErrorCode, string>> = {
  access_denied: 'Logowanie przez GorkaAPI zostało anulowane.',
  email_taken:
    'Ten szkolny mail jest już przypisany do innego konta GórkaGuesser, założonego kiedyś hasłem. Zaloguj się na nie nazwą i hasłem („Mam stare konto GórkaGuesser”), a potem w Profilu kliknij „Połącz z GorkaAPI”.',
  sub_taken: 'To konto GorkaAPI jest już połączone z innym kontem.',
  already_linked: 'Twoje konto jest już połączone z innym kontem GorkaAPI.',
  provider_down: 'GorkaAPI nie odpowiada. Spróbuj ponownie za chwilę.',
  no_flow: 'Sesja logowania wygasła. Spróbuj ponownie.',
  expired: 'Sesja logowania wygasła. Spróbuj ponownie.',
  state_mismatch: 'Sesja logowania wygasła. Spróbuj ponownie.',
  popup_blocked:
    'Przeglądarka zablokowała okienko logowania. Zezwól na wyskakujące okienka i spróbuj ponownie.',
  timeout: 'Logowanie przez GorkaAPI trwało zbyt długo. Spróbuj ponownie.',
  banned: 'To konto jest zablokowane.',
  disabled: 'Logowanie przez GorkaAPI jest teraz niedostępne.',
  rate_limited: 'Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.',
  session_mismatch: 'Sesja wygasła w trakcie łączenia. Zaloguj się i spróbuj ponownie.',
}

const FALLBACK = 'Nie udało się połączyć z GorkaAPI. Spróbuj ponownie.'

/**
 * The code arrives from a query string or from a popup message, so it is typed
 * loosely on purpose: anything unrecognised gets the generic line rather than
 * an empty banner.
 */
export function gorkaApiErrorMessage(code: GorkaApiErrorCode | string | null | undefined): string {
  if (!code) return FALLBACK
  return MESSAGES[code as GorkaApiErrorCode] ?? FALLBACK
}
