import type { ReactNode } from 'react'
import type { Mark } from './pages'

/*
 * What the pages to read are made of. No client code here: every answer and every rule is in the HTML the server sends, folded or not.
 */

/** A torn sheet of paper. The wrapper carries the shadow, because clip-path would cut it off the paper itself. */
export function Paper({ id, cls = '', labelledBy, children }: { id?: string; cls?: string; labelledBy?: string; children: ReactNode }) {
  return <div className="gwr"><section id={id} className={`gsh ${cls}`} aria-labelledby={labelledBy}>{children}</section></div>
}

/** One part of a page with rules. */
export interface Part extends Mark {
  /** what the last revision did to it */
  fresh?: 'nowe' | 'zmiana'
  /** ids it had before, so old links still land */
  was?: readonly string[]
  content: ReactNode
}

export function DocPart({ id, n, name, fresh, was, content }: Part & { n: number }) {
  return (
    <Paper id={id} cls="gdoc" labelledBy={`${id}-h`}>
      {was?.map((old) => <span key={old} id={old} className="wp12-was" />)}
      <h2 id={`${id}-h`}><i aria-hidden>{n}</i>{name}{fresh && <span className="gnew">{fresh}</span>}</h2>
      {content}
    </Paper>
  )
}

/** A heading on a strip of tape, straight on the wall. */
export function TapeTitle({ id, children }: { id?: string; children: ReactNode }) {
  return <span className="stks gtt"><h2 id={id} className="tp">{children}</h2></span>
}

/**
 * A question or a long list that folds. Native, so Ctrl+F opens it and it works without scripts. `h` is the level of its heading, or `b` for one
 * of many small ones that would only be in the way of somebody who jumps from heading to heading.
 */
export function Fold({ id, name, note, mark, h: H = 'h3', open, cls = '', children }: { id?: string; name: ReactNode; note?: ReactNode; mark?: Part['fresh']; h?: 'h2' | 'h3' | 'h4' | 'b'; open?: boolean; cls?: string; children: ReactNode }) {
  return (
    <details id={id} className={`gde ${cls}`} open={open}>
      <summary><span className="gg-grow"><H>{name}</H>{note && <small>{note}</small>}</span>{mark && <span className="gnew">{mark}</span>}</summary>
      {children}
    </details>
  )
}

/** A field of a form with its name above and what is wrong with it below; the control inside points at `<id>-blad` with aria-describedby. */
export function Field({ id, name, wrong, children }: { id: string; name: string; wrong?: string; children: ReactNode }) {
  return (
    <div className={`fl ${wrong ? 'bad' : ''}`}>
      <span><label htmlFor={id}>{name}</label></span>
      <span className="field">{children}</span>
      {wrong && <em id={`${id}-blad`}>{wrong}</em>}
    </div>
  )
}

/** A link to another site, in a new tab and announced as such. */
export function Away({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}<span className="sr-only"> (otwiera się w nowej karcie)</span></a>
}
