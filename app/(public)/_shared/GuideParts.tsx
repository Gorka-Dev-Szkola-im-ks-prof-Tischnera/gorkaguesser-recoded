import { cn } from '@/lib/utils'

/*
 * Small pieces the guide pages (/jak-grac, /tryby, /faq, /o-nas) share on top
 * of LegalShell: a sub-heading, numbered steps, a question that folds open and
 * the row of links at the bottom. Server components only, so every answer and
 * every step is in the HTML a crawler and a reader without JavaScript get.
 */

/** Body links, the same dashed underline the legal pages use. */
export const GUIDE_LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

/** A link inside the yellow LegalWarning bar: dark ink on yellow in both themes. */
export const WARNING_LINK = 'text-[#141118] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink-deep)]'

/** A heading inside a section card, one level under the card's own h2. */
export function GuideH3({ children }: { children: React.ReactNode }) {
  return <h3 className="m-0 mt-1 font-display text-[16px] uppercase tracking-[1px] text-[var(--gg-ink)]">{children}</h3>
}

/** A link to another site, opened in a new tab and announced as such. */
export function ExternalLink({
  href,
  children,
  className = GUIDE_LINK,
}: {
  href: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only"> (otwiera się w nowej karcie)</span>
    </a>
  )
}

/** Numbered steps. The number is drawn; the <ol> already tells a screen reader. */
export function GuideSteps({ children }: { children: React.ReactNode }) {
  return <ol className="m-0 flex list-none flex-col gap-2.5 p-0">{children}</ol>
}

export function GuideStep({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex h-[26px] w-[26px] flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-[14px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]',
          n % 2 ? '-rotate-[3deg]' : 'rotate-[3deg]',
        )}
      >
        {n}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  )
}

/**
 * One question and its answer, as a native <details>: readable without
 * JavaScript, and the whole answer is in the HTML even while it is folded.
 * The summary row is the 44 px target.
 */
export function FaqItem({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="group border-[3px] border-dashed border-[var(--gg-sketch)] open:border-solid open:border-[var(--gg-edge)]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-3.5 py-2 font-ui text-[15px] font-bold leading-snug text-[var(--gg-ink)] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{q}</span>
        <span
          aria-hidden
          className="flex h-7 w-7 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-mono text-[14px] font-bold text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] group-open:rotate-180 group-open:bg-[var(--gg-lime)]"
        >
          ▾
        </span>
      </summary>
      <div className="flex flex-col gap-2.5 border-t-2 border-dashed border-[var(--gg-rule)] px-3.5 pb-3.5 pt-3">{children}</div>
    </details>
  )
}

/**
 * A small two or three column table with a caption, in the hotkey table's
 * frame. Scrolls sideways on a narrow phone; the box takes focus so a
 * keyboard user can scroll it too.
 */
export function GuideTable({
  caption,
  head,
  rows,
}: {
  caption: string
  head: readonly string[]
  rows: readonly (readonly React.ReactNode[])[]
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="my-1 overflow-x-auto border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
    >
      <table className="w-full border-collapse text-left">
        <caption className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2 text-left font-mono text-[11px] font-bold uppercase tracking-[2px] text-white">
          {caption}
        </caption>
        <thead>
          <tr className="border-b-2 border-[var(--gg-edge)]">
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t-2 border-dashed border-[var(--gg-rule)]">
              {row.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="whitespace-nowrap px-3 py-2 align-top font-ui text-[14px] font-bold text-[var(--gg-ink)]">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="px-3 py-2 align-top font-ui text-[14px] text-[var(--gg-ink)]">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A number the way a Polish reader writes it: 1,2 and 12 500. */
export function plNumber(n: number, digits = 1): string {
  return n.toLocaleString('pl-PL', { maximumFractionDigits: digits })
}

/** A 0.25 boost as "25". */
export function pct(share: number): number {
  return Math.round(share * 100)
}

/** The four guides, in reading order. */
export const GUIDE_PAGES = [
  { href: '/jak-grac', label: 'Jak grać' },
  { href: '/tryby', label: 'Tryby gry' },
  { href: '/faq', label: 'Najczęstsze pytania' },
  { href: '/o-nas', label: 'O projekcie' },
] as const

/** Where a guide's bottom row points besides the other guides. */
const SITE_PAGES = [
  { href: '/changelog', label: 'Nowości' },
  { href: '/contact', label: 'Kontakt' },
  { href: '/regulamin', label: 'Regulamin' },
  { href: '/privacy', label: 'Prywatność' },
  { href: '/cookies', label: 'Cookies' },
]

/** The bottom row of a guide: the other three guides, then the site pages. */
export function guideFooterLinks(current: (typeof GUIDE_PAGES)[number]['href']): { href: string; label: string }[] {
  return [...GUIDE_PAGES.filter((g) => g.href !== current), ...SITE_PAGES]
}
