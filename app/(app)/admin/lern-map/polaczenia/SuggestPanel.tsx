'use client'

import { useEffect, useRef, useState } from 'react'
import { Ask, Check } from '@/features/admin/parts'
import { count, many } from '@/features/admin/words'
import { LINK_KIND_LABELS, type LinkSuggestionDTO, type LinkSuggestionReport } from '@/lib/panoramaLinkTypes'
import { suggestionKey, type Scope } from './linksApi'

export interface SuggestState {
  scope: Scope
  report: LinkSuggestionReport
  pending: LinkSuggestionDTO[]
  /** links stored from this run, so "już połączonych" counts them without another one */
  accepted: number
}

/** How the tool names things: panoramas, floors and distances. */
export interface Names {
  name: (id: number) => string
  floorOf: (id: number) => number
  floorName: (floor: number) => string
  metres: (px: number) => string
}

/** Propozycje: what the generator would link, for a person to take or turn down. Nothing is stored by itself. */
export function SuggestPanel({ suggest, here, rejectedHere, floorTitle, names, picked, busy, suggesting, showRejected, onShowRejected, onRun, onAccept, onReject, onPick, onCentre }: {
  suggest: SuggestState | null
  /** those with an end on the floor that is open */
  here: LinkSuggestionDTO[]
  rejectedHere: number
  floorTitle: string
  names: Names
  picked: LinkSuggestionDTO | null
  busy: boolean
  suggesting: boolean
  showRejected: boolean
  onShowRejected: (on: boolean) => void
  onRun: () => void
  onAccept: (items: LinkSuggestionDTO[]) => void
  onReject: (keys: string[]) => void
  onPick: (key: string) => void
  onCentre: (id: number) => void
}) {
  const [asking, setAsking] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  // One picked on the plan is shown in the list too.
  useEffect(() => {
    list.current?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' })
  }, [picked])
  const run = <button type="button" className="b g" disabled={suggesting} onClick={onRun}>{suggesting ? 'Liczę…' : suggest ? 'Policz jeszcze raz' : 'Zaproponuj połączenia'}</button>
  if (!suggest) {
    return (
      <div className="wp13-stack">
        <p>
          Generator łączy każdą panoramę z najbliższymi sąsiadami na tym samym piętrze (najwyżej 4, linia nie może przechodzić przez ścianę)
          i dodaje schody między piętrami przy klatkach schodowych. Nic nie zapisuje się samo.
        </p>
        <div>{run}</div>
      </div>
    )
  }

  const { stats, warnings } = suggest.report
  const stairs = suggest.pending.filter((x) => x.source === 'stairs').length
  return (
    <div className="wp13-stack">
      <p>
        {many(stats.panoramas, 'panorama', 'panoramy', 'panoram')} ({suggest.scope === 'explore' ? 'widoczne w Eksploruj' : 'wszystkie'}).
        Do decyzji: przejścia {count(suggest.pending.length - stairs)}, schody {count(stairs)}. Odrzucone przez ściany: {count(stats.rejectedWall)}.
        Już połączone: {count(stats.skippedExisting + suggest.accepted)}. Ze starych automatycznych strzałek przez ścianę szło {count(stats.oldArrowsThroughWalls)} z {count(stats.oldArrows)}.
      </p>
      {warnings.unplaced.length > 0 && <p>Bez miejsca na planie: {count(warnings.unplaced.length)}.</p>}
      {warnings.inWall.length > 0 && (
        <p>
          Stoją w ścianie, przesuń je:{' '}
          {warnings.inWall.map((id, k) => <span key={id}>{k > 0 && ', '}<button type="button" className="wp13-textlink" onClick={() => onCentre(id)}>{names.name(id)}</button></span>)}
        </p>
      )}
      <Check name={`Pokaż odrzucone przez ściany (${rejectedHere} na ${floorTitle})`} on={showRejected} onFlip={onShowRejected} />
      <div>
        <div className="row2">
          <button type="button" className="b" disabled={busy || !here.length} onClick={() => onAccept(here)}>Dodaj z {floorTitle} ({here.length})</button>
          <button type="button" className="b g" disabled={busy || !here.length} onClick={() => onReject(here.map(suggestionKey))}>Odrzuć z {floorTitle}</button>
          <button type="button" className="b g" aria-expanded={asking} disabled={busy || !suggest.pending.length} onClick={() => setAsking(!asking)}>Dodaj wszystkie ({suggest.pending.length})</button>
        </div>
        {asking && (
          <Ask
            text={`Dodać ${many(suggest.pending.length, 'propozycję', 'propozycje', 'propozycji')} ze wszystkich pięter?`}
            yes="Dodaj wszystkie"
            busy={busy}
            onYes={() => {
              setAsking(false)
              onAccept(suggest.pending)
            }}
            onNo={() => setAsking(false)}
          />
        )}
      </div>
      {!here.length && <p>Brak propozycji na {floorTitle}.</p>}
      <ul ref={list} className="wp13-props">
        {here.map((s) => {
          const key = suggestionKey(s)
          const both = `${names.name(s.fromId)} i ${names.name(s.toId)}`
          return (
            <li key={key} className={picked === s ? 'sel' : ''}>
              <button type="button" aria-pressed={picked === s} onClick={() => onPick(key)}>
                <b>{both}</b>
                <small>
                  {LINK_KIND_LABELS[s.kind]}, „{s.label}” i „{s.labelBack}”, {s.source === 'stairs' ? `z ${names.floorName(names.floorOf(s.fromId))} na ${names.floorName(names.floorOf(s.toId))}` : names.metres(s.distance)}
                </small>
              </button>
              <button type="button" className="b g s" aria-label={`Dodaj: ${both}`} disabled={busy} onClick={() => onAccept([s])}>Dodaj</button>
              <button type="button" className="b g s" aria-label={`Odrzuć: ${both}`} onClick={() => onReject([key])}>Odrzuć</button>
            </li>
          )
        })}
      </ul>
      <div>{run}</div>
    </div>
  )
}
