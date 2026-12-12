/**
 * What a contact ticket is about. Stored in `ContactThread.category` as the
 * slug; the label is what the chips on /contact show.
 *
 * Pure data, no imports: the contact page (client), its server wrapper and
 * POST /api/contact all read this one list, so a chip can never send a value
 * the API refuses.
 *
 * `?kategoria=` on /contact is matched against the slug and a few spellings a
 * person (or another app) might type, so `?kategoria=błąd` works as well as
 * `?kategoria=blad`. The GorkaAPI /pomoc wizard sends `?kategoria=konto`.
 */

export const CONTACT_CATEGORIES = [
  {
    slug: 'konto',
    label: 'Konto',
    hint: 'Logowanie, szkolny mail, GorkaAPI, hasło',
    subject: 'Problem z kontem',
  },
  {
    slug: 'blad',
    label: 'Błąd',
    hint: 'Coś nie działa albo działa dziwnie',
    subject: 'Zgłoszenie błędu',
  },
  {
    slug: 'pomysl',
    label: 'Pomysł',
    hint: 'Nowy tryb, lokacja, nagroda',
    subject: 'Pomysł',
  },
  {
    slug: 'gracz',
    label: 'Zgłoszenie gracza',
    hint: 'Oszukiwanie, obraźliwy nick, spam na czacie',
    subject: 'Zgłoszenie gracza',
  },
  {
    slug: 'inne',
    label: 'Inne',
    hint: 'Wszystko, co nie pasuje wyżej',
    subject: 'Inne',
  },
] as const

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number]['slug']

export const CONTACT_CATEGORY_SLUGS = CONTACT_CATEGORIES.map((c) => c.slug) as [
  ContactCategory,
  ...ContactCategory[],
]

export const DEFAULT_CONTACT_CATEGORY: ContactCategory = 'inne'

/** Spellings `?kategoria=` accepts on top of the slugs themselves. */
const ALIASES: Record<string, ContactCategory> = {
  'błąd': 'blad',
  bug: 'blad',
  'pomysł': 'pomysl',
  sugestia: 'pomysl',
  zgloszenie: 'gracz',
  'zgłoszenie': 'gracz',
  'zgloszenie-gracza': 'gracz',
  'zgłoszenie-gracza': 'gracz',
  report: 'gracz',
  account: 'konto',
}

/** The category a query value names, or null for anything unrecognised. */
export function parseContactCategory(raw: unknown): ContactCategory | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase().slice(0, 40)
  if (!value) return null
  if ((CONTACT_CATEGORY_SLUGS as readonly string[]).includes(value)) return value as ContactCategory
  return ALIASES[value] ?? null
}

export function contactCategoryMeta(slug: ContactCategory) {
  return CONTACT_CATEGORIES.find((c) => c.slug === slug) ?? CONTACT_CATEGORIES[CONTACT_CATEGORIES.length - 1]
}

/**
 * The same check the API applies to a guest address, plus a length cap, for
 * `?email=` prefill. Anything else is dropped rather than shown, so a crafted
 * link cannot put arbitrary text into the form.
 */
export function parseContactEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!value || value.length > 254) return null
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(value)) return null
  return value
}
