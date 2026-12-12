import {
  AD_NEVER,
  AD_PLACES,
  AD_REWARDED,
  DATA_CATEGORIES,
  LEGAL_BASES,
  MECHANISM_LABELS,
  PROCESSORS,
  STORAGE_CATEGORIES,
  STORAGE_CATEGORY_ORDER,
  STORAGE_ENTRIES,
  type StorageCategory,
  type StorageEntry,
} from '@/lib/legalRegistry'
import { cn } from '@/lib/utils'
import { LegalItem, LegalList, LegalP } from './LegalShell'

/*
 * The legal registry (lib/legalRegistry.ts) drawn as page content: the
 * storage tables on /cookies, the data categories and processors on
 * /privacy, and the ad placement list both pages share.
 *
 * Server components only. Everything lands in the HTML, so the lists are
 * readable without JavaScript and by a crawler, and nothing here is
 * hand-copied: a key added to the registry shows up on the next build.
 */

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

/** A small hard-edged label: storage kind, first or third party, httpOnly. */
export function LegalChip({
  tone = 'plain',
  children,
}: {
  tone?: 'plain' | 'third' | 'consent' | 'lock'
  children: React.ReactNode
}) {
  const TONE = {
    plain: 'bg-[var(--gg-track)] text-[var(--gg-ink)]',
    third: 'bg-[var(--gg-orange)] text-[#141118]',
    consent: 'bg-[var(--gg-yellow)] text-[#141118]',
    lock: 'bg-[var(--gg-cyan)] text-[#141118]',
  } as const
  return (
    <span
      className={cn(
        'inline-block border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold uppercase leading-[1.5] tracking-[0.5px]',
        TONE[tone],
      )}
    >
      {children}
    </span>
  )
}

/** Mobile label for a cell, so a stacked row still says which column it is. */
function CellLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-0.5 block font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)] md:hidden">
      {children}
    </span>
  )
}

/**
 * One category's keys as a table. From `md` up it is a real three-column
 * table; on a phone each row stacks into a dashed card with a label on every
 * cell, because a table this wide would otherwise scroll sideways at 360 px.
 */
function StorageTable({ entries, caption }: { entries: readonly StorageEntry[]; caption: string }) {
  return (
    <table className="block w-full border-collapse text-left md:table">
      <caption className="sr-only">{caption}</caption>
      <thead className="hidden md:table-header-group">
        <tr className="border-b-[3px] border-[var(--gg-edge)]">
          <th scope="col" className="w-[34%] px-2 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Nazwa
          </th>
          <th scope="col" className="px-2 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Po co
          </th>
          <th scope="col" className="w-[22%] px-2 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Jak długo
          </th>
        </tr>
      </thead>
      <tbody className="flex flex-col gap-2.5 md:table-row-group">
        {entries.map((e) => (
          <tr
            key={e.names.join('|')}
            className="block border-[3px] border-dashed border-[var(--gg-sketch)] p-3 md:table-row md:border-0 md:border-t-2 md:p-0 md:first:border-t-0"
          >
            <th scope="row" className="block p-0 align-top font-normal md:table-cell md:px-2 md:py-2.5">
              <span className="flex flex-col gap-0.5">
                {e.names.map((n) => (
                  <code key={n} className="break-all font-mono text-[12px] font-bold text-[var(--gg-ink)]">
                    {n}
                  </code>
                ))}
              </span>
              <span className="mt-1.5 flex flex-wrap gap-1">
                <LegalChip>{MECHANISM_LABELS[e.mechanism]}</LegalChip>
                {e.party === 'third' ? <LegalChip tone="third">zewnętrzny</LegalChip> : <LegalChip>nasz</LegalChip>}
                {e.httpOnly && <LegalChip tone="lock">niedostępny dla skryptów</LegalChip>}
              </span>
            </th>
            <td className="mt-2.5 block p-0 align-top md:mt-0 md:table-cell md:px-2 md:py-2.5">
              <CellLabel>Po co</CellLabel>
              <span className="block font-ui text-[13px] leading-[1.5] text-[var(--gg-muted)]">{e.purpose}</span>
              <span className="mt-1 block font-mono text-[11px] uppercase tracking-[0.5px] text-[var(--gg-meta)]">
                Ustawia: {e.setBy}
              </span>
              {e.condition && (
                <span className="mt-1 block font-ui text-[12px] font-bold leading-[1.5] text-[var(--gg-ink)]">{e.condition}</span>
              )}
            </td>
            <td className="mt-2.5 block p-0 align-top md:mt-0 md:table-cell md:px-2 md:py-2.5">
              <CellLabel>Jak długo</CellLabel>
              <span className="block font-ui text-[13px] leading-[1.5] text-[var(--gg-ink)]">{e.lifetime}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Every storage key, grouped by category, each group with its one-line rule. */
export function StorageByCategory() {
  return (
    <div className="flex flex-col gap-6">
      {STORAGE_CATEGORY_ORDER.map((cat: StorageCategory) => {
        const entries = STORAGE_ENTRIES.filter((e) => e.category === cat)
        if (entries.length === 0) return null
        const meta = STORAGE_CATEGORIES[cat]
        return (
          <section key={cat} aria-labelledby={`kategoria-${cat}`} className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id={`kategoria-${cat}`}
                className="m-0 font-display text-[16px] uppercase tracking-[1px] text-[var(--gg-ink)]"
              >
                {meta.label}
              </h3>
              <LegalChip tone={meta.consent ? 'consent' : 'plain'}>
                {meta.consent ? 'tylko za zgodą' : 'bez zgody'}
              </LegalChip>
              <span className="font-mono text-[11px] uppercase tracking-[1px] text-[var(--gg-meta)]">
                {entries.length} {entries.length === 1 ? 'wpis' : entries.length < 5 ? 'wpisy' : 'wpisów'}
              </span>
            </div>
            <LegalP>{meta.summary}</LegalP>
            <StorageTable entries={entries} caption={`${meta.label}: nazwa, cel i czas przechowywania`} />
          </section>
        )
      })}
    </div>
  )
}

/** A label and its value in a data card. */
function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-3">
      <dt className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)] sm:pt-0.5">{term}</dt>
      <dd className="m-0 font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">{children}</dd>
    </div>
  )
}

/** Every category of personal data, as one dashed card each. */
export function DataCategoryList() {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {DATA_CATEGORIES.map((c) => (
        <li key={c.id} id={`dane-${c.id}`} className="scroll-mt-24 border-[3px] border-dashed border-[var(--gg-sketch)] p-3.5">
          <h3 className="m-0 mb-2 font-display text-[15px] uppercase tracking-[0.5px] text-[var(--gg-ink)]">{c.title}</h3>
          <dl className="m-0 flex flex-col gap-2">
            <Row term="Co">{c.data}</Row>
            <Row term="Po co">{c.purpose}</Row>
            <Row term="Podstawa">
              {c.basis.map((b, i) => (
                <span key={b}>
                  {i > 0 && '; '}
                  <span className="font-bold text-[var(--gg-ink)]">{LEGAL_BASES[b].article}</span>
                </span>
              ))}
            </Row>
            <Row term="Jak długo">{c.retention}</Row>
            <Row term="Kto widzi">{c.visibleTo}</Row>
          </dl>
        </li>
      ))}
    </ul>
  )
}

/** The legal bases the categories cite, spelled out once. */
export function LegalBasesList() {
  return (
    <LegalList>
      {(Object.keys(LEGAL_BASES) as (keyof typeof LEGAL_BASES)[]).map((b) => (
        <LegalItem key={b}>
          <strong className="font-bold text-[var(--gg-ink)]">{LEGAL_BASES[b].article}</strong>: {LEGAL_BASES[b].label}.
        </LegalItem>
      ))}
    </LegalList>
  )
}

/** Every processor and third party, one card each, with its own policy link. */
export function ProcessorList() {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {PROCESSORS.map((p) => (
        <li key={p.id} className="border-[3px] border-dashed border-[var(--gg-sketch)] p-3.5">
          <h3 className="m-0 mb-2 font-display text-[15px] uppercase tracking-[0.5px] text-[var(--gg-ink)]">{p.name}</h3>
          <dl className="m-0 flex flex-col gap-2">
            <Row term="Robi">{p.role}</Row>
            <Row term="Dostaje">{p.data}</Row>
            <Row term="Kiedy">{p.when}</Row>
          </dl>
          {p.policy && (
            <p className="m-0 mt-2 font-ui text-[13px]">
              <a href={p.policy.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                {p.policy.label}
              </a>
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * Where ads may and may not appear, and that money buys nothing. The places
 * come from AD_PLACES, which the checker holds to AdSlot's placements.
 */
export function AdsNote() {
  return (
    <>
      <LegalP>
        Reklamy są <strong className="font-bold text-[var(--gg-ink)]">niespersonalizowane</strong>: Google nie dobiera ich
        na podstawie Twoich wizyt w tej ani innych witrynach. Pojawiają się tylko tutaj, najwyżej jedna na ekranie, z
        widoczną etykietą „Reklama”:
      </LegalP>
      <LegalList>
        {Object.values(AD_PLACES).map((place) => (
          <LegalItem key={place}>{place}</LegalItem>
        ))}
      </LegalList>
      <LegalP>
        Nigdy {AD_NEVER.join(', ').replace(/, ([^,]*)$/, ' ani $1')}. {AD_REWARDED}
      </LegalP>
      <LegalP>
        <strong className="font-bold text-[var(--gg-ink)]">Nic w grze nie kupisz za prawdziwe pieniądze.</strong> Monety
        i gemy zdobywasz w grze, a w sklepie są tylko kosmetyki, boostery XP i monet oraz skrzynki: nic, co pomaga
        trafić na mapie. Reklama z nagrodą daje walutę, nie przewagę w rundzie. Żadnego „zapłać, żeby wygrać”.
      </LegalP>
    </>
  )
}
