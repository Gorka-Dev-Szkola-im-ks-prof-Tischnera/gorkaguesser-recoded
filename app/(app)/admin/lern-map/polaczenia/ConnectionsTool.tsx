'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import FloorPlanCanvas, { type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { Ask, Check, Failed, Loading, Note, Segs, type NoteText } from '@/features/admin/parts'
import { count, many } from '@/features/admin/words'
import { FLOORS, floorLabel, type Building, type Floor } from '@/lib/constants'
import { VECTOR_PLAN_BUILDING } from '@/lib/floorPlanMeta'
import { isStairs, linkArrowsFrom, linkCoverage, reverseKind, type LinkEnd, type LinkKind, type LinkPanoramaDTO, type LinkSuggestionDTO, type PanoramaLinkDTO } from '@/lib/panoramaLinkTypes'
import HotspotEditor from './HotspotEditor'
import { LinkForm, type LinkValues } from './LinkForm'
import LinkPlanOverlay, { type Selection } from './LinkPlanOverlay'
import { LinkApiError, applySuggestions, createLink, deleteLink, fetchLinks, fetchPreview, fetchSuggestions, suggestionKey, updateLink, type LinkPreview, type LinksData, type Scope } from './linksApi'
import { ListPanel } from './ListPanel'
import { SuggestPanel, type Names, type SuggestState } from './SuggestPanel'

/**
 * "Połączenia": the walk graph of Eksploruj, edited on the floor plan.
 *
 *   tap a panorama, then another   a new link, prefilled from the plan
 *   tap a line                     change its label, kind, direction, or delete it
 *   Propozycje                     ghost lines from the generator: take all, take one, turn down
 *   Lista                          every panorama on the floor with its links, and how many have none yet
 *   Strzałki                       the arrow editor inside one panorama
 *
 * On a phone the plan is on top and the panel under it.
 */

type Tab = 'edit' | 'suggest' | 'list'

/** Two panoramas that are about to be linked. */
interface NewLink {
  fromId: number
  toId: number
  preview: LinkPreview
  values: LinkValues
}

const LEGEND = [['walk', 'Przejście'], ['door', 'Drzwi'], ['stairs', 'Schody'], ['wall', 'Przez ścianę']] as const

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Nie udało się. Spróbuj jeszcze raz.')
const metres = (px: number) => `${Math.max(1, Math.round(px / 25))} m`
const floorName = (floor: number) => floorLabel(VECTOR_PLAN_BUILDING as Building, floor as Floor)
const valuesOf = (l: PanoramaLinkDTO): LinkValues => ({ kind: l.kind, label: l.label, labelBack: l.labelBack, direction: l.bidirectional ? 'both' : 'forward', forceReason: l.forceReason ?? '' })
const endOf = (p: LinkPanoramaDTO): LinkEnd => ({ id: p.id, name: p.name, floor: p.floor, x: p.x, y: p.y, northYaw: p.northYaw, imageUrl: p.imageUrl })

export default function ConnectionsTool() {
  const [data, setData] = useState<LinksData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [scopeChoice, setScopeChoice] = useState<Scope | null>(null)
  const [floor, setFloor] = useState<Floor>(1)
  const [sel, setSel] = useState<Selection>({ t: 'none' })
  const [tab, setTab] = useState<Tab>('edit')
  const [fresh, setFresh] = useState<NewLink | null>(null)
  const [form, setForm] = useState<{ id: number; values: LinkValues } | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<NoteText>(null)
  const [suggest, setSuggest] = useState<SuggestState | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const [showRejected, setShowRejected] = useState(false)
  const [arrowsFor, setArrowsFor] = useState<number | null>(null)
  const [viewCommand, setViewCommand] = useState<ViewCommand | null>(null)
  const panel = useRef<HTMLElement>(null)

  const load = useCallback(async () => {
    try {
      const next = await fetchLinks('all')
      setData(next)
      setLoadError(null)
    } catch (e) {
      setLoadError(errorText(e))
    }
  }, [])

  useEffect(() => {
    let on = true
    fetchLinks('all').then(
      (next) => { if (on) setData(next) },
      (e: unknown) => { if (on) setLoadError(errorText(e)) },
    )
    return () => { on = false }
  }, [])

  const panoramas = useMemo(() => data?.panoramas ?? [], [data])
  const links = useMemo(() => data?.links ?? [], [data])
  const byId = useMemo(() => new Map(panoramas.map((p) => [p.id, p])), [panoramas])

  /* Eksploruj shows only active panoramas. When none is active yet (a fresh database), "all" is the useful default; a choice somebody made wins. */
  const scope: Scope = scopeChoice ?? (panoramas.some((p) => p.placed && p.isActive && p.showInExplore) ? 'explore' : 'all')
  const scoped = useMemo(() => panoramas.filter((p) => p.placed && (scope === 'all' || (p.isActive && p.showInExplore))), [panoramas, scope])
  const coverage = useMemo(() => linkCoverage(scoped, links), [scoped, links])
  const unplaced = useMemo(() => panoramas.filter((p) => !p.placed), [panoramas])
  const nodes = useMemo(() => scoped.filter((p) => p.floor === floor), [scoped, floor])
  const linkCount = useMemo(() => {
    const counts = new Map<number, number>()
    for (const id of links.flatMap((l) => [l.fromId, l.toId])) counts.set(id, (counts.get(id) ?? 0) + 1)
    return counts
  }, [links])

  const isHere = useCallback((x: { fromId: number; toId: number }) => byId.get(x.fromId)?.floor === floor || byId.get(x.toId)?.floor === floor, [byId, floor])
  const linksHere = useMemo(() => links.filter(isHere), [links, isHere])
  const ghosts = useMemo(() => suggest?.pending.filter(isHere) ?? [], [suggest, isHere])
  const rejectedHere = useMemo(() => suggest?.report.rejected.filter(isHere) ?? [], [suggest, isHere])

  const names: Names = { name: (id) => byId.get(id)?.name ?? `#${id}`, floorOf: (id) => byId.get(id)?.floor ?? 0, floorName, metres }
  const say = (text: string, bad = false) => setNote({ text, bad })
  /** "P1, 12 m" or "P1 i P2, 4 m" */
  const where = (x: { fromId: number; toId: number }, distance: number) => `${[...new Set([x.fromId, x.toId].map((id) => floorName(names.floorOf(id))))].join(' i ')}, ${metres(distance)}`

  /* ---------------------------------------------------------------- what is picked */

  /** What was picked starts at the top of the panel, and on a phone the panel is under the plan. */
  const reveal = () => {
    panel.current?.scrollTo(0, 0)
    panel.current?.scrollIntoView({ block: 'nearest' })
  }

  const clear = () => {
    setSel({ t: 'none' })
    setFresh(null)
    setForm(null)
    setAsking(false)
  }

  const open = (link: PanoramaLinkDTO) => {
    clear()
    setSel({ t: 'link', id: link.id })
    setForm({ id: link.id, values: valuesOf(link) })
    setTab('edit')
    reveal()
  }
  const openLink = (id: number) => {
    const link = links.find((l) => l.id === id)
    if (!link) return
    setNote(null)
    open(link)
  }

  /** One thing at a time: everything that writes waits for the server and says what it answered when it refuses. */
  async function run(work: () => Promise<void>) {
    setBusy(true)
    setNote(null)
    try {
      await work()
    } catch (e) {
      if (e instanceof LinkApiError && e.linkId !== null) openLink(e.linkId)
      say(errorText(e), true)
    } finally {
      setBusy(false)
    }
  }

  const tapNode = (id: number) => {
    if (sel.t === 'node' && sel.id === id) return clear()
    if (sel.t !== 'node') {
      clear()
      setNote(null)
      setSel({ t: 'node', id })
      setTab('edit')
      return
    }
    const fromId = sel.id
    void run(async () => {
      const preview = await fetchPreview(fromId, id)
      if (preview.existingId !== null) {
        openLink(preview.existingId)
        say('Te panoramy są już połączone.')
        return
      }
      setSel({ t: 'draft', fromId, toId: id })
      setFresh({ fromId, toId: id, preview, values: { kind: preview.kind, label: preview.label, labelBack: preview.labelBack, direction: 'both', forceReason: '' } })
      setTab('edit')
      reveal()
    })
  }

  const centreOn = (id: number) => {
    const p = byId.get(id)
    if (!p?.placed) return
    setFloor(p.floor as Floor)
    setViewCommand((c) => ({ seq: (c?.seq ?? 0) + 1, type: 'centre', x: p.x, y: p.y, minZoom: 1.6, onlyIfOutside: 0.15 }))
  }

  /* ---------------------------------------------------------------- what is stored */

  /** Another kind has other words to suggest. What somebody typed stays. */
  async function changeKind(kind: LinkKind) {
    if (!fresh) return
    const { fromId, toId } = fresh
    setFresh({ ...fresh, values: { ...fresh.values, kind } })
    try {
      const preview = await fetchPreview(fromId, toId, kind)
      setFresh((d) => {
        if (!d || d.fromId !== fromId || d.toId !== toId) return d
        const { label, labelBack } = d.values
        return {
          ...d,
          preview,
          values: { ...d.values, label: label === d.preview.label ? preview.label : label, labelBack: labelBack === d.preview.labelBack ? preview.labelBack : labelBack },
        }
      })
    } catch (e) {
      say(errorText(e), true)
    }
  }

  const saveNew = ({ fromId, toId, values }: NewLink) => run(async () => {
    const { link } = await createLink({
      fromId,
      toId,
      kind: values.kind,
      label: values.label.trim(),
      labelBack: values.labelBack.trim(),
      bidirectional: values.direction === 'both',
      forceReason: values.forceReason.trim() || null,
    })
    await load()
    open(link)
    say('Połączono.')
    // A pending suggestion for the same pair is done now.
    setSuggest((s) => s && { ...s, pending: s.pending.filter((x) => suggestionKey(x) !== suggestionKey(link)) })
  })

  const saveLink = (id: number, values: LinkValues) => run(async () => {
    await updateLink(id, { kind: values.kind, label: values.label.trim(), labelBack: values.labelBack.trim(), forceReason: values.forceReason.trim() || null, direction: values.direction })
    await load()
    say('Zapisano.')
    // The ends swapped: the form reads from the other side now.
    if (values.direction === 'backward') setForm({ id, values: { ...values, direction: 'forward', label: values.labelBack, labelBack: values.label, kind: reverseKind(values.kind) } })
  })

  const removeLink = (id: number) => run(async () => {
    await deleteLink(id)
    clear()
    await load()
    say('Usunięto połączenie.')
  })

  async function propose() {
    setSuggesting(true)
    setNote(null)
    try {
      const report = await fetchSuggestions(scope)
      setSuggest({ scope, report, pending: report.suggestions, accepted: 0 })
      clear()
      setTab('suggest')
      say(`${many(report.stats.suggested, 'propozycja', 'propozycje', 'propozycji')}. Przez ściany odrzucono ${count(report.stats.rejectedWall)}.`)
    } catch (e) {
      say(errorText(e), true)
    } finally {
      setSuggesting(false)
    }
  }

  const accept = (items: LinkSuggestionDTO[]) => run(async () => {
    if (!items.length) return
    const { created, skipped } = await applySuggestions(items)
    const done = new Set(items.map(suggestionKey))
    setSuggest((s) => s && { ...s, pending: s.pending.filter((x) => !done.has(suggestionKey(x))), accepted: s.accepted + created })
    if (sel.t === 'ghost' && done.has(sel.key)) setSel({ t: 'none' })
    say(`Dodano ${count(created)}.${skipped.length ? ` Pominięto ${count(skipped.length)}.` : ''}`)
    await load()
  })

  const reject = (keys: string[]) => {
    const drop = new Set(keys)
    setSuggest((s) => s && { ...s, pending: s.pending.filter((x) => !drop.has(suggestionKey(x))) })
    if (sel.t === 'ghost' && drop.has(sel.key)) setSel({ t: 'none' })
  }

  /* ---------------------------------------------------------------- the page */

  if (!data) return loadError ? <Failed text={loadError} onRetry={() => void load()} /> : <Loading />

  const stored = sel.t === 'link' ? links.find((l) => l.id === sel.id) : undefined
  const arrows = arrowsFor === null ? undefined : byId.get(arrowsFor)
  const { name } = names

  return (
    <>
      <div className="bar2">
        <button type="button" className="b" disabled={suggesting} onClick={() => void propose()}>{suggesting ? 'Liczę…' : 'Zaproponuj połączenia'}</button>
        <Check name="Tylko widoczne w Eksploruj" on={scope === 'explore'} onFlip={(on) => setScopeChoice(on ? 'explore' : 'all')} />
        {sel.t !== 'none' && <button type="button" className="b g" onClick={clear}>Odznacz</button>}
        <small className="wp13-quiet">
          {many(links.length, 'połączenie', 'połączenia', 'połączeń')}, bez połączeń {many(coverage.total, 'panorama', 'panoramy', 'panoram')}
          {unplaced.length > 0 && `, bez miejsca na planie ${count(unplaced.length)}`}
        </small>
      </div>
      {coverage.stairsGaps.length > 0 && (
        <p role="status" className="msg2 wp13-warn">
          Bez zapisanych schodów: {coverage.stairsGaps.map(([low, high]) => `${floorName(low)} i ${floorName(high)}`).join(', ')}. Trasy między nimi idą
          tylko po schodach z generatora. Dodaj połączenie „schody”.
        </p>
      )}

      <div className="wp13-map">
        <FloorPlanCanvas
          building={VECTOR_PLAN_BUILDING as Building}
          floor={floor}
          onFloorChange={setFloor}
          floorMarks={FLOORS.filter((f) => (coverage.unlinkedByFloor[f] ?? 0) > 0)}
          floorMarkLabel=", są tu panoramy bez połączeń"
          viewCommand={viewCommand}
          legend={false}
          labels={false}
          label={`Plan połączeń, piętro ${floorName(floor)}. Dotknij panoramy, potem drugiej, żeby je połączyć. To samo bez planu jest w Liście.`}
          className="wp13-board"
          corner={sel.t === 'node' ? <span className="zhint">{name(sel.id)}: dotknij drugiej panoramy</span> : busy && <span className="zhint">Chwila</span>}
          overlay={(api) => (
            <LinkPlanOverlay
              api={api}
              floor={floor}
              nodes={nodes}
              byId={byId}
              links={linksHere}
              linkCount={linkCount}
              ghosts={ghosts}
              rejected={showRejected ? rejectedHere : []}
              selection={sel}
              onNode={tapNode}
              onLink={openLink}
              onGhost={(key) => {
                clear()
                setSel({ t: 'ghost', key })
                setTab('suggest')
              }}
              onFloor={setFloor}
            />
          )}
        />

        <aside ref={panel} className="panel wp13-tool" aria-label="Połączenia">
          <Segs name="Panel" value={tab} items={[{ id: 'edit', name: 'Edycja' }, { id: 'suggest', name: suggest ? `Propozycje (${suggest.pending.length})` : 'Propozycje' }, { id: 'list', name: 'Lista' }]} onPick={setTab} />
          <Note note={note} />

          {tab === 'edit' && sel.t === 'none' && (
            <div className="wp13-stack">
              <p>Dotknij panoramy, potem drugiej, żeby je połączyć. Druga może być na innym piętrze: wtedy to schody. Dotknij linii, żeby ją edytować.</p>
              <ul className="wp13-legend">
                {LEGEND.map(([tone, what]) => <li key={tone}><svg width="34" height="14" aria-hidden="true"><path d="M5 7h24" className="wp13-way under" strokeWidth="8" /><path d="M5 7h24" className={`wp13-way ${tone}`} strokeWidth="4" /></svg>{what}</li>)}
              </ul>
              {!nodes.length && (
                <p>
                  Na piętrze {floorName(floor)} nie ma panoram z miejscem na planie{scope === 'explore' && ' widocznych w Eksploruj'}. Miejsce ustawisz
                  w <Link href="/admin?tab=lokalizacje">Lokalizacjach</Link>.
                </p>
              )}
            </div>
          )}

          {tab === 'edit' && sel.t === 'node' && (
            <div className="wp13-stack">
              <div><h3>{name(sel.id)}</h3><p>Dotknij drugiej panoramy, na tym albo innym piętrze.</p></div>
              <div className="row2">
                <button type="button" className="b g" onClick={() => setArrowsFor(sel.id)}>Strzałki w tej panoramie</button>
                <button type="button" className="b g" onClick={clear}>Anuluj</button>
              </div>
            </div>
          )}

          {tab === 'edit' && sel.t === 'draft' && fresh && (
            <LinkForm
              title={`${name(fresh.fromId)} i ${name(fresh.toId)}`}
              meta={`Nowe połączenie, ${where(fresh, fresh.preview.distance)}`}
              from={name(fresh.fromId)}
              to={name(fresh.toId)}
              value={fresh.values}
              directions={['both', 'forward']}
              crossesWall={fresh.preview.crossesWall && !isStairs(fresh.values.kind)}
              problem={fresh.preview.ok || fresh.preview.code === 'CROSSES_WALL' ? null : fresh.preview.message}
              onChange={(change) => setFresh({ ...fresh, values: { ...fresh.values, ...change } })}
              onKind={(kind) => void changeKind(kind)}
              onSave={() => void saveNew(fresh)}
            >
              <div className="row2">
                <button type="submit" className="b" disabled={busy}>Połącz</button>
                <button type="button" className="b g" onClick={clear}>Anuluj</button>
              </div>
            </LinkForm>
          )}

          {tab === 'edit' && form && stored && (
            <LinkForm
              title={`${name(stored.fromId)} i ${name(stored.toId)}`}
              meta={`${stored.bidirectional ? 'W obie strony' : `Tylko z ${name(stored.fromId)}`}, ${where(stored, stored.distance)}`}
              from={name(stored.fromId)}
              to={name(stored.toId)}
              value={form.values}
              directions={['both', 'forward', 'backward']}
              crossesWall={stored.crossesWall}
              onChange={(change) => setForm({ ...form, values: { ...form.values, ...change } })}
              onKind={(kind) => setForm({ ...form, values: { ...form.values, kind } })}
              onSave={() => void saveLink(form.id, form.values)}
            >
              <div>
                <div className="row2">
                  <button type="submit" className="b" disabled={busy}>Zapisz</button>
                  <button type="button" className="b g wp13-end" aria-expanded={asking} disabled={busy} onClick={() => setAsking(!asking)}>Usuń</button>
                </div>
                {asking && <Ask text={`Usunąć połączenie ${name(stored.fromId)} i ${name(stored.toId)}?`} yes="Usuń połączenie" busy={busy} onYes={() => void removeLink(stored.id)} onNo={() => setAsking(false)} />}
              </div>
              <div className="grp">
                <b>Gdzie stoi strzałka</b>
                <div className="row2">
                  <button type="button" className="b g s" onClick={() => setArrowsFor(stored.fromId)}>W {name(stored.fromId)}</button>
                  {stored.bidirectional && <button type="button" className="b g s" onClick={() => setArrowsFor(stored.toId)}>W {name(stored.toId)}</button>}
                </div>
              </div>
            </LinkForm>
          )}

          {tab === 'suggest' && (
            <SuggestPanel
              suggest={suggest}
              here={ghosts}
              rejectedHere={rejectedHere.length}
              floorTitle={floorName(floor)}
              names={names}
              picked={sel.t === 'ghost' ? ghosts.find((s) => suggestionKey(s) === sel.key) ?? null : null}
              busy={busy}
              suggesting={suggesting}
              showRejected={showRejected}
              onShowRejected={setShowRejected}
              onRun={() => void propose()}
              onAccept={(items) => void accept(items)}
              onReject={reject}
              onPick={(key) => setSel({ t: 'ghost', key })}
              onCentre={centreOn}
            />
          )}

          {tab === 'list' && (
            <ListPanel
              floor={floor}
              onFloor={setFloor}
              nodes={nodes}
              links={links}
              coverage={coverage}
              unplaced={unplaced}
              names={names}
              onShow={(id) => {
                clear()
                centreOn(id)
                setSel({ t: 'node', id })
                setTab('edit')
              }}
              onArrows={setArrowsFor}
              onLink={openLink}
            />
          )}
        </aside>
      </div>

      {arrows && (
        <HotspotEditor
          panorama={arrows}
          arrows={linkArrowsFrom(endOf(arrows), links, new Map(panoramas.map((p) => [p.id, endOf(p)])))}
          onClose={() => setArrowsFor(null)}
          onSaved={() => void load()}
        />
      )}
    </>
  )
}
