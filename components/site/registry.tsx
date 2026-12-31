import { Fragment, type ReactNode } from 'react'
import {
  AD_NEVER,
  AD_PLACES,
  AD_REWARDED,
  DATA_CATEGORIES,
  LEGAL_BASES,
  LEGAL_FRESH,
  MECHANISM_LABELS,
  PROCESSORS,
  STORAGE_CATEGORIES,
  STORAGE_CATEGORY_ORDER,
  STORAGE_ENTRIES,
  type LegalBasis,
} from '@/lib/legalRegistry'
import { Away, Fold } from './parts'

/*
 * lib/legalRegistry.ts as text to read: what stays in the browser (/cookies), what the server keeps and who else gets it (/privacy), and where
 * ads are (both). Nothing is copied by hand, so a key added to the registry is on the page with the next build.
 */

const BASIS: Record<LegalBasis, string> = { umowa: 'umowa', interes: 'uzasadniony interes', zgoda: 'zgoda' }

/** What a fold holds: a word for each thing and the thing. Those with nothing to say are left out. */
function Rows({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return <dl>{rows.map(([term, text]) => text && <Fragment key={term}><dt>{term}</dt><dd>{text}</dd></Fragment>)}</dl>
}

/** Every key the game leaves in the browser, by what it is for. */
export function StorageList() {
  return STORAGE_CATEGORY_ORDER.map((category) => (
    <Fragment key={category}>
      <h3 id={`kategoria-${category}`}>{STORAGE_CATEGORIES[category].label}</h3>
      <p>{STORAGE_CATEGORIES[category].summary}</p>
      <div className="gcats">
        {STORAGE_ENTRIES.filter((e) => e.category === category).map(({ names: [name, ...others], ...e }) => (
          <Fold key={name} h="b" name={<code>{name}</code>} note={e.purpose}>
            <Rows
              rows={[
                ['Rodzaj', `${MECHANISM_LABELS[e.mechanism]}${e.httpOnly ? ', niedostępny dla skryptów' : ''}`],
                ['Czyj', e.party === 'first' ? 'nasz' : 'zewnętrzny'],
                ['Ustawia', e.setBy],
                ['Także', others.join(', ')],
                ['Kiedy', e.condition],
                ['Zostaje', e.lifetime],
              ]}
            />
          </Fold>
        ))}
      </div>
    </Fragment>
  ))
}

/** Every kind of personal data the server keeps. */
export function DataList() {
  return (
    <div className="gcats">
      {DATA_CATEGORIES.map((c) => (
        <Fold key={c.id} id={`dane-${c.id}`} h="b" name={c.title} note={c.purpose} mark={LEGAL_FRESH[c.id]}>
          <Rows
            rows={[
              ['Co', c.data],
              ['Podstawa', c.basis.map((b) => `${BASIS[b]} (${LEGAL_BASES[b].article})`).join(', ')],
              ['Jak długo', c.retention],
              ['Kto widzi', c.visibleTo],
            ]}
          />
        </Fold>
      ))}
    </div>
  )
}

/** The legal bases those kinds name, spelled out once. */
export function BasesList() {
  return <ul>{Object.values(LEGAL_BASES).map((b) => <li key={b.article}><b>{b.article}</b>: {b.label}.</li>)}</ul>
}

/** Every company and service that handles a part of the data. */
export function ProcessorList() {
  return (
    <div className="gcats">
      {PROCESSORS.map((p) => (
        <Fold key={p.id} h="b" name={p.name} note={p.role}>
          <Rows rows={[['Dostaje', p.data], ['Kiedy', p.when], ['Ich zasady', p.policy && <Away href={p.policy.href}>{p.policy.label}</Away>]]} />
        </Fold>
      ))}
    </div>
  )
}

/** Where ads can be and where they never are, and that money buys nothing. */
export function AdsNote() {
  return (
    <>
      <p>Reklamy są <b>niespersonalizowane</b>: Google nie dobiera ich na podstawie Twoich wizyt w tej ani innych witrynach. Najwyżej jedna na ekranie, zawsze z etykietą „Reklama”.</p>
      <div className="gyn">
        <div><b>Tu mogą być</b><ul>{Object.values(AD_PLACES).map((place) => <li key={place}>{place}</li>)}</ul></div>
        <div className="n"><b>Tu nigdy</b><ul>{AD_NEVER.map((place) => <li key={place}>{place}</li>)}</ul></div>
      </div>
      <p>{AD_REWARDED}</p>
      <p>
        <b>Nic w grze nie kupisz za prawdziwe pieniądze.</b> Monety i gemy zdobywasz w grze, a w sklepie są tylko kosmetyki, boostery XP i monet oraz
        skrzynki: nic, co pomaga trafić na mapie. Reklama z nagrodą daje walutę, nie przewagę w rundzie. Żadnego „zapłać, żeby wygrać”.
      </p>
    </>
  )
}
