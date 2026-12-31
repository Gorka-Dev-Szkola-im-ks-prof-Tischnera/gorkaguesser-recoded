import Link from 'next/link'
import type { ReactNode } from 'react'
import { LEGAL_PREVIOUS, LEGAL_UPDATED } from '@/lib/legalRegistry'
import { plural } from '@/lib/mapCoverage'
import { DocPart, Fold, type Part } from './parts'
import { ReadPage } from './ReadPage'

/** A page with rules: since when it holds, what the last revision changed, and its numbered parts. */
export function LegalPage({ page, changes, parts, children }: { page: 'terms' | 'privacy' | 'cookies' | 'access'; changes: readonly string[]; parts: readonly Part[]; /** stands before the first part */ children?: ReactNode }) {
  return (
    <ReadPage
      page={page}
      contents={{ name: 'Spis treści', marks: parts.map(({ id, name }) => ({ id, name })), fold: true }}
      lead={<div className="gmeta"><span>Obowiązuje od <time className="gfill" dateTime={LEGAL_UPDATED.iso}>{LEGAL_UPDATED.label}</time></span><Link className="lnk lt" href="/contact">Pytanie? Napisz</Link></div>}
    >
      <div className="gwr">
        <Fold h="h2" name="Co się zmieniło z nowym wyglądem" note={`${changes.length} ${plural(changes.length, 'zmiana', 'zmiany', 'zmian')} względem wersji z ${LEGAL_PREVIOUS}`}>
          <ul>{changes.map((c) => <li key={c}>{c}</li>)}</ul>
        </Fold>
      </div>
      {children}
      {parts.map((part, k) => <DocPart key={part.id} {...part} n={k + 1} />)}
    </ReadPage>
  )
}
