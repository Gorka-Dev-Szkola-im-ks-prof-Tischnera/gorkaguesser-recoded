'use client'

import './connections.css'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import FloorPlanCanvas, { type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { FLOORS, floorLabel, type Building, type Floor } from '@/lib/constants'
import { VECTOR_PLAN_BUILDING } from '@/lib/floorPlanMeta'
import {
  LINK_KINDS,
  LINK_KIND_LABELS,
  LINK_LABEL_MAX,
  FORCE_REASON_MAX,
  isStairs,
  linkArrowsFrom,
  reverseKind,
  linkCoverage,
  type LinkEnd,
  type LinkKind,
  type LinkPanoramaDTO,
  type LinkSuggestionDTO,
  type LinkSuggestionReport,
} from '@/lib/panoramaLinkTypes'
import LinkPlanOverlay, { type Selection } from './LinkPlanOverlay'
import HotspotEditor from './HotspotEditor'
import {
  LinkApiError,
  applySuggestions,
  createLink,
  deleteLink,
  fetchLinks,
  fetchPreview,
  fetchSuggestions,
  suggestionKey,
  updateLink,
  type LinkPreview,
  type LinksData,
  type Scope,
} from './linksApi'

/**
 * "Połączenia": the walk graph of Eksploruj, edited on the floor plan.
 *
 *   tap a panorama, then another   a new link, prefilled from the plan
 *   tap a line                     edit its label, kind, direction, or delete
 *   Zaproponuj połączenia          ghost lines from the generator: accept all,
 *                                  accept one, reject
 *   Lista                          every panorama on the floor with its links,
 *                                  and how many have none yet
 *   Strzałki                       the arrow editor inside one panorama
 *
 * Phone first: the plan on top, the panel under it; from lg the panel is a
 * column on the right.
 */

const CARD =
  'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
const FIELD =
  'w-full min-h-11 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-2.5 py-2 font-ui text-[14px] text-[var(--gg-ink)] outline-none focus:border-[var(--gg-pink)]'
const BTN =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border-[3px] border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] no-underline shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'
const META = 'font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]'

type Tab = 'edit' | 'suggest' | 'list'
type Direction = 'both' | 'forward' | 'backward'

interface DraftForm {
  fromId: number
  toId: number
  preview: LinkPreview
  kind: LinkKind
  label: string
  labelBack: string
  bidirectional: boolean
  forceReason: string
}

interface LinkForm {
  id: number
  kind: LinkKind
  label: string
  labelBack: string
  direction: Direction
  forceReason: string
}

interface SuggestState {
  scope: Scope
  report: LinkSuggestionReport
  pending: LinkSuggestionDTO[]
  /** Links stored from this run, so "już połączonych" counts them without a re-run. */
  accepted: number
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : 'Nie udało się. Spróbuj jeszcze raz.'
}

const metres = (px: number) => `${Math.max(1, Math.round(px / 25))} m`

export default function ConnectionsTool() {
  const [data, setData] = useState<LinksData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [scopeChoice, setScopeChoice] = useState<Scope | null>(null)
  const [floor, setFloor] = useState<Floor>(1)
  const [sel, setSel] = useState<Selection>({ t: 'none' })
  const [tab, setTab] = useState<Tab>('edit')
  const [draft, setDraft] = useState<DraftForm | null>(null)
  const [form, setForm] = useState<LinkForm | null>(null)
  const [busy, setBusy] = useState(false)
  const [suggest, setSuggest] = useState<SuggestState | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const [showRejected, setShowRejected] = useState(false)
  const [onlyUnlinked, setOnlyUnlinked] = useState(false)
  const [arrowsFor, setArrowsFor] = useState<number | null>(null)
  const [viewCommand, setViewCommand] = useState<ViewCommand | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const seq = useRef(0)

  const load = useCallback(async () => {
    try {
      const next = await fetchLinks('all')
      setData(next)
      setLoadError(null)
    } catch (e) {
      setLoadError(errorText(e))
    }
  }, [])

  // Started from a promise callback, so no setState runs inside the effect body.
  useEffect(() => {
    let alive = true
    fetchLinks('all')
      .then((next) => { if (alive) setData(next) })
      .catch((e: unknown) => { if (alive) setLoadError(errorText(e)) })
    return () => { alive = false }
  }, [])

  const panoramas = useMemo(() => data?.panoramas ?? [], [data])
  const links = useMemo(() => data?.links ?? [], [data])
  const byId = useMemo(() => new Map(panoramas.map((p) => [p.id, p])), [panoramas])

  /* Eksploruj shows only active panoramas. When none is active yet (a fresh
     database), "all" is the useful default; a choice the admin made wins. */
  const anyVisible = panoramas.some((p) => p.placed && p.isActive && p.showInExplore)
  const scope: Scope = scopeChoice ?? (anyVisible ? 'explore' : 'all')
  const inScope = useCallback(
    (p: LinkPanoramaDTO) => p.placed && (scope === 'all' || (p.isActive && p.showInExplore)),
    [scope],
  )

  const scoped = useMemo(() => panoramas.filter(inScope), [panoramas, inScope])
  const coverage = useMemo(() => linkCoverage(scoped, links), [scoped, links])
  const unplaced = useMemo(() => panoramas.filter((p) => !p.placed), [panoramas])
  const nodes = useMemo(() => scoped.filter((p) => p.floor === floor), [scoped, floor])
  const floorLinks = useMemo(
    () => links.filter((l) => byId.get(l.fromId)?.floor === floor || byId.get(l.toId)?.floor === floor),
    [links, byId, floor],
  )
  const linkCount = useMemo(() => {
    const m = new Map<number, number>()
    for (const l of links) {
      m.set(l.fromId, (m.get(l.fromId) ?? 0) + 1)
      m.set(l.toId, (m.get(l.toId) ?? 0) + 1)
    }
    return m
  }, [links])

  const touchesFloor = useCallback(
    (s: { fromId: number; toId: number }) => byId.get(s.fromId)?.floor === floor || byId.get(s.toId)?.floor === floor,
    [byId, floor],
  )
  const ghosts = useMemo(() => (suggest ? suggest.pending.filter(touchesFloor) : []), [suggest, touchesFloor])
  const rejectedHere = useMemo(
    () => (suggest && showRejected ? suggest.report.rejected.filter(touchesFloor) : []),
    [suggest, showRejected, touchesFloor],
  )

  const name = (id: number) => byId.get(id)?.name ?? `#${id}`
  const floorOf = (id: number) => byId.get(id)?.floor ?? 0
  const fl = (f: number) => floorLabel(VECTOR_PLAN_BUILDING as Building, f as Floor)

  /* ── Selection ─────────────────────────────────────────────────────────── */

  function revealPanel() {
    // On a phone the panel is under the plan: bring the form into view.
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      panelRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }

  function clearSelection() {
    setSel({ t: 'none' })
    setDraft(null)
    setForm(null)
  }

  function openLink(id: number) {
    const l = links.find((x) => x.id === id)
    if (!l) return
    setSel({ t: 'link', id })
    setDraft(null)
    setForm({
      id,
      kind: l.kind,
      label: l.label,
      labelBack: l.labelBack,
      direction: l.bidirectional ? 'both' : 'forward',
      forceReason: l.forceReason ?? '',
    })
    setTab('edit')
    revealPanel()
  }

  async function tapNode(id: number) {
    if (sel.t === 'node' && sel.id === id) {
      clearSelection()
      return
    }
    if (sel.t !== 'node') {
      setSel({ t: 'node', id })
      setDraft(null)
      setForm(null)
      setTab('edit')
      return
    }
    const fromId = sel.id
    setBusy(true)
    try {
      const preview = await fetchPreview(fromId, id)
      if (preview.existingId !== null) {
        toast('Te panoramy są już połączone')
        openLink(preview.existingId)
        return
      }
      setSel({ t: 'draft', fromId, toId: id })
      setDraft({
        fromId,
        toId: id,
        preview,
        kind: preview.kind,
        label: preview.label,
        labelBack: preview.labelBack,
        bidirectional: true,
        forceReason: '',
      })
      setTab('edit')
      revealPanel()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  function centreOn(id: number) {
    const p = byId.get(id)
    if (!p?.placed) return
    setFloor(p.floor as Floor)
    seq.current += 1
    setViewCommand({ seq: seq.current, type: 'centre', x: p.x, y: p.y, minZoom: 1.6, onlyIfOutside: 0.15 })
  }

  /* ── Writes ────────────────────────────────────────────────────────────── */

  async function changeDraftKind(kind: LinkKind) {
    if (!draft) return
    setDraft({ ...draft, kind })
    try {
      const preview = await fetchPreview(draft.fromId, draft.toId, kind)
      setDraft((d) =>
        d && d.fromId === draft.fromId && d.toId === draft.toId
          ? {
              ...d,
              preview,
              // Keep what the admin typed; replace only labels still at the old suggestion.
              label: d.label === d.preview.label ? preview.label : d.label,
              labelBack: d.labelBack === d.preview.labelBack ? preview.labelBack : d.labelBack,
            }
          : d,
      )
    } catch (e) {
      toast.error(errorText(e))
    }
  }

  async function saveDraft() {
    if (!draft) return
    setBusy(true)
    try {
      const { link } = await createLink({
        fromId: draft.fromId,
        toId: draft.toId,
        kind: draft.kind,
        label: draft.label.trim(),
        labelBack: draft.labelBack.trim(),
        bidirectional: draft.bidirectional,
        forceReason: draft.forceReason.trim() || null,
      })
      toast.success('Połączono')
      await load()
      setSel({ t: 'link', id: link.id })
      setDraft(null)
      setForm({
        id: link.id,
        kind: link.kind,
        label: link.label,
        labelBack: link.labelBack,
        direction: link.bidirectional ? 'both' : 'forward',
        forceReason: link.forceReason ?? '',
      })
      // A pending suggestion for the same pair is now done.
      setSuggest((s) => (s ? { ...s, pending: s.pending.filter((x) => suggestionKey(x) !== suggestionKey(link)) } : s))
    } catch (e) {
      if (e instanceof LinkApiError && e.linkId !== null) openLink(e.linkId)
      toast.error(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function saveLink() {
    if (!form) return
    const stored = links.find((l) => l.id === form.id)
    if (!stored) return
    setBusy(true)
    try {
      await updateLink(form.id, {
        kind: form.kind,
        label: form.label.trim(),
        labelBack: form.labelBack.trim(),
        forceReason: form.forceReason.trim() || null,
        direction: form.direction,
      })
      toast.success('Zapisano')
      await load()
      if (form.direction === 'backward') {
        // The ends swapped: the form now reads from the other side.
        setForm({ ...form, direction: 'forward', label: form.labelBack, labelBack: form.label, kind: reverseKind(form.kind) })
      }
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function removeLink(id: number) {
    if (!window.confirm('Usunąć to połączenie?')) return
    setBusy(true)
    try {
      await deleteLink(id)
      toast.success('Usunięto')
      clearSelection()
      await load()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function runSuggestions() {
    setSuggesting(true)
    try {
      const report = await fetchSuggestions(scope)
      setSuggest({ scope, report, pending: report.suggestions, accepted: 0 })
      setTab('suggest')
      clearSelection()
      const { stats } = report
      toast.success(`Propozycje: ${stats.suggested} · przez ściany odrzucono ${stats.rejectedWall}`)
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setSuggesting(false)
    }
  }

  async function accept(items: LinkSuggestionDTO[]) {
    if (items.length === 0) return
    setBusy(true)
    try {
      const res = await applySuggestions(items)
      const done = new Set(items.map(suggestionKey))
      setSuggest((s) =>
        s ? { ...s, pending: s.pending.filter((x) => !done.has(suggestionKey(x))), accepted: s.accepted + res.created } : s,
      )
      if (sel.t === 'ghost' && done.has(sel.key)) setSel({ t: 'none' })
      toast.success(
        res.skipped.length > 0 ? `Dodano ${res.created} · pominięto ${res.skipped.length}` : `Dodano ${res.created}`,
      )
      await load()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  function reject(keys: string[]) {
    const drop = new Set(keys)
    setSuggest((s) => (s ? { ...s, pending: s.pending.filter((x) => !drop.has(suggestionKey(x))) } : s))
    if (sel.t === 'ghost' && drop.has(sel.key)) setSel({ t: 'none' })
  }

  /* ── Pieces ───────────────────────────────────────────────────────────── */

  if (!data) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
        {loadError ? (
          <>
            <p className="m-0 font-ui text-[14px] text-[var(--gg-ink)]">{loadError}</p>
            <button type="button" onClick={() => void load()} className={`${BTN} bg-[var(--gg-yellow)] text-[#141118]`}>
              Spróbuj ponownie
            </button>
          </>
        ) : (
          <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" aria-label="Ładowanie" />
        )}
      </div>
    )
  }

  const ghostSel = sel.t === 'ghost' ? suggest?.pending.find((s) => suggestionKey(s) === sel.key) ?? null : null
  const linkSel = sel.t === 'link' ? links.find((l) => l.id === sel.id) ?? null : null
  const arrowsPanorama = arrowsFor !== null ? byId.get(arrowsFor) ?? null : null
  const ends = new Map<number, LinkEnd>(
    panoramas.map((p) => [p.id, { id: p.id, name: p.name, floor: p.floor, x: p.x, y: p.y, northYaw: p.northYaw, imageUrl: p.imageUrl }]),
  )

  const floorGhostCount = ghosts.length
  const statusChip =
    sel.t === 'node' ? (
      <span className="pointer-events-auto border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">
        {name(sel.id)}: dotknij drugiej panoramy
      </span>
    ) : busy ? (
      <span className="border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 py-1 font-mono text-[11px] font-bold uppercase text-[var(--gg-ink)]">
        Chwila…
      </span>
    ) : null

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-3 py-4 sm:px-4 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 font-display text-[22px] uppercase tracking-[1px] text-[var(--gg-ink)]">
            Plan szkoły: połączenia
          </h1>
          <p className={`${META} m-0 mt-0.5`}>
            {links.length} połączeń · {coverage.total} panoram bez połączeń
            {unplaced.length > 0 ? ` · ${unplaced.length} bez miejsca na planie` : ''}
          </p>
          {coverage.stairsGaps.length > 0 && (
            <p role="status" className="m-0 mt-1 inline-block border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
              Bez zapisanych schodów: {coverage.stairsGaps.map(([lo, hi]) => `${fl(lo)} i ${fl(hi)}`).join(', ')}.
              {' '}Trasy między nimi idą tylko po schodach z generatora. Dodaj połączenie „schody”.
            </p>
          )}
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Edytor planu">
          <Link href="/admin/lern-map" className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
            Znaczniki
          </Link>
          <Link href="/lern-map" className={`${BTN} bg-[var(--gg-cyan)] text-[#141118]`}>
            Podgląd
          </Link>
          <Link href="/admin" className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
            Admin
          </Link>
        </nav>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void runSuggestions()}
          disabled={suggesting}
          className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}
        >
          {suggesting ? 'Liczę…' : 'Zaproponuj połączenia'}
        </button>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-2.5 font-ui text-[13px] text-[var(--gg-ink)]">
          <input
            type="checkbox"
            className="h-5 w-5"
            checked={scope === 'explore'}
            onChange={(e) => setScopeChoice(e.target.checked ? 'explore' : 'all')}
          />
          Tylko widoczne w Eksploruj
        </label>
        {sel.t !== 'none' && (
          <button type="button" onClick={clearSelection} className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
            Odznacz
          </button>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
        <FloorPlanCanvas
          building={VECTOR_PLAN_BUILDING as Building}
          floor={floor}
          onFloorChange={setFloor}
          floorMarks={FLOORS.filter((f) => (coverage.unlinkedByFloor[f] ?? 0) > 0)}
          viewCommand={viewCommand}
          legend={false}
          label={`Plan połączeń, piętro ${fl(floor)}. Dotknij panoramy, potem drugiej, żeby je połączyć.`}
          className="h-[56vh] min-h-[320px] border-[3px] border-[var(--gg-edge)] lg:h-[min(74vh,720px)]"
          corner={statusChip}
          overlay={(api) => (
            <LinkPlanOverlay
              api={api}
              floor={floor}
              nodes={nodes}
              byId={byId}
              links={floorLinks}
              linkCount={linkCount}
              ghosts={ghosts}
              rejected={rejectedHere}
              selection={sel}
              onNode={(id) => void tapNode(id)}
              onLink={openLink}
              onGhost={(key) => {
                setSel({ t: 'ghost', key })
                setTab('suggest')
              }}
              onFloor={setFloor}
            />
          )}
        />

        <aside ref={panelRef} className={`${CARD} flex min-w-0 flex-col gap-3`}>
          <div role="tablist" aria-label="Panel połączeń" className="flex gap-1.5">
            {(
              [
                ['edit', 'Edycja'],
                ['suggest', suggest ? `Propozycje (${suggest.pending.length})` : 'Propozycje'],
                ['list', 'Lista'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`${BTN} flex-1 px-1.5 ${tab === id ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'edit' && (
            <div className="flex flex-col gap-2.5">
              {sel.t === 'none' && (
                <>
                  <p className="m-0 font-ui text-[14px] leading-snug text-[var(--gg-ink)]">
                    Dotknij panoramy, potem drugiej, żeby je połączyć. Druga może być na innym piętrze: wtedy to schody.
                    Dotknij linii, żeby ją edytować.
                  </p>
                  <ul className="m-0 grid list-none grid-cols-2 gap-1.5 p-0">
                    {[
                      ['var(--gg-cyan)', 'Przejście', false],
                      ['var(--gg-yellow)', 'Drzwi', false],
                      ['var(--gg-purple)', 'Schody', true],
                      ['#ff3b30', 'Przez ścianę', false],
                    ].map(([colour, label, dashed]) => (
                      <li key={label as string} className="flex items-center gap-2 font-ui text-[13px] text-[var(--gg-ink)]">
                        <svg width="28" height="8" aria-hidden>
                          <line x1="2" y1="4" x2="26" y2="4" stroke={colour as string} strokeWidth="4" strokeDasharray={dashed ? '6 4' : undefined} />
                        </svg>
                        {label as string}
                      </li>
                    ))}
                  </ul>
                  {nodes.length === 0 && (
                    <p className="m-0 border-2 border-dashed border-[var(--gg-rule)] p-2 font-ui text-[13px] text-[var(--gg-muted)]">
                      Na piętrze {fl(floor)} nie ma panoram z miejscem na planie
                      {scope === 'explore' ? ' widocznych w Eksploruj' : ''}. Miejsce ustawisz w panelu Admin, Panoramy.
                    </p>
                  )}
                </>
              )}

              {sel.t === 'node' && (
                <>
                  <p className="m-0 font-ui text-[14px] text-[var(--gg-ink)]">
                    Wybrano <b>{name(sel.id)}</b>. Dotknij drugiej panoramy, na tym albo innym piętrze.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setArrowsFor(sel.id)} className={`${BTN} bg-[var(--gg-yellow)] text-[#141118]`}>
                      Strzałki w tej panoramie
                    </button>
                    <button type="button" onClick={clearSelection} className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
                      Anuluj
                    </button>
                  </div>
                </>
              )}

              {draft && sel.t === 'draft' && (
                <LinkFields
                  title={`Nowe: ${name(draft.fromId)} → ${name(draft.toId)}`}
                  meta={`${fl(floorOf(draft.fromId))}${floorOf(draft.toId) !== floorOf(draft.fromId) ? ` → ${fl(floorOf(draft.toId))}` : ''} · ${metres(draft.preview.distance)}`}
                  kind={draft.kind}
                  onKind={(k) => void changeDraftKind(k)}
                  label={draft.label}
                  onLabel={(v) => setDraft({ ...draft, label: v })}
                  labelBack={draft.labelBack}
                  onLabelBack={(v) => setDraft({ ...draft, labelBack: v })}
                  fromName={name(draft.fromId)}
                  toName={name(draft.toId)}
                  direction={draft.bidirectional ? 'both' : 'forward'}
                  directions={['both', 'forward']}
                  onDirection={(d) => setDraft({ ...draft, bidirectional: d === 'both' })}
                  crossesWall={draft.preview.crossesWall && !isStairs(draft.kind)}
                  forceReason={draft.forceReason}
                  onForceReason={(v) => setDraft({ ...draft, forceReason: v })}
                  problem={draft.preview.ok || draft.preview.code === 'CROSSES_WALL' ? null : draft.preview.message}
                >
                  <button type="button" disabled={busy} onClick={() => void saveDraft()} className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}>
                    Połącz
                  </button>
                  <button type="button" onClick={clearSelection} className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
                    Anuluj
                  </button>
                </LinkFields>
              )}

              {form && linkSel && (
                <LinkFields
                  title={`${name(linkSel.fromId)} ${linkSel.bidirectional ? '↔' : '→'} ${name(linkSel.toId)}`}
                  meta={`#${linkSel.id} · ${fl(floorOf(linkSel.fromId))}${floorOf(linkSel.toId) !== floorOf(linkSel.fromId) ? ` → ${fl(floorOf(linkSel.toId))}` : ''} · ${metres(linkSel.distance)}`}
                  kind={form.kind}
                  onKind={(k) => setForm({ ...form, kind: k })}
                  label={form.label}
                  onLabel={(v) => setForm({ ...form, label: v })}
                  labelBack={form.labelBack}
                  onLabelBack={(v) => setForm({ ...form, labelBack: v })}
                  fromName={name(linkSel.fromId)}
                  toName={name(linkSel.toId)}
                  direction={form.direction}
                  directions={['both', 'forward', 'backward']}
                  onDirection={(d) => setForm({ ...form, direction: d })}
                  crossesWall={linkSel.crossesWall}
                  forceReason={form.forceReason}
                  onForceReason={(v) => setForm({ ...form, forceReason: v })}
                  problem={null}
                >
                  <button type="button" disabled={busy} onClick={() => void saveLink()} className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}>
                    Zapisz
                  </button>
                  <button type="button" onClick={() => setArrowsFor(linkSel.fromId)} className={`${BTN} bg-[var(--gg-yellow)] text-[#141118]`}>
                    Strzałka w {name(linkSel.fromId)}
                  </button>
                  {linkSel.bidirectional && (
                    <button type="button" onClick={() => setArrowsFor(linkSel.toId)} className={`${BTN} bg-[var(--gg-yellow)] text-[#141118]`}>
                      Strzałka w {name(linkSel.toId)}
                    </button>
                  )}
                  <button type="button" disabled={busy} onClick={() => void removeLink(linkSel.id)} className={`${BTN} ml-auto bg-[var(--gg-pink)] text-white`}>
                    Usuń
                  </button>
                </LinkFields>
              )}
            </div>
          )}

          {tab === 'suggest' && (
            <div className="flex flex-col gap-2.5">
              {!suggest ? (
                <p className="m-0 font-ui text-[14px] leading-snug text-[var(--gg-ink)]">
                  Generator łączy każdą panoramę z najbliższymi sąsiadami na tym samym piętrze (najwyżej 4, linia nie może
                  przechodzić przez ścianę) i dodaje schody między piętrami przy klatkach schodowych. Nic nie zapisuje się samo.
                </p>
              ) : (
                <>
                  <p className="m-0 font-ui text-[13px] leading-snug text-[var(--gg-ink)]">
                    {/* Live counts: the run's numbers went stale the moment a
                        suggestion was accepted or dropped. */}
                    {suggest.report.stats.panoramas} panoram ({suggest.scope === 'explore' ? 'widoczne w Eksploruj' : 'wszystkie'}) ·{' '}
                    {suggest.pending.filter((x) => x.source !== 'stairs').length} przejść ·{' '}
                    {suggest.pending.filter((x) => x.source === 'stairs').length} schodów do decyzji · {suggest.report.stats.rejectedWall}{' '}
                    odrzuconych przez ściany · {suggest.report.stats.skippedExisting + suggest.accepted} już połączonych
                  </p>
                  <p className={`${META} m-0`}>
                    Stare automatyczne strzałki: {suggest.report.stats.oldArrowsThroughWalls} z {suggest.report.stats.oldArrows} szło przez ścianę
                  </p>
                  {(suggest.report.warnings.inWall.length > 0 || suggest.report.warnings.unplaced.length > 0) && (
                    <div className="flex flex-col gap-1 border-2 border-dashed border-[var(--gg-pink)] p-2">
                      {suggest.report.warnings.unplaced.length > 0 && (
                        <span className="font-ui text-[13px] text-[var(--gg-ink)]">
                          Bez miejsca na planie: {suggest.report.warnings.unplaced.length}
                        </span>
                      )}
                      {suggest.report.warnings.inWall.length > 0 && (
                        <span className="font-ui text-[13px] text-[var(--gg-ink)]">
                          Stoją w ścianie (przesuń je):{' '}
                          {suggest.report.warnings.inWall.map((id, i) => (
                            <button
                              key={id}
                              type="button"
                              className="cursor-pointer border-0 bg-transparent p-0 font-ui text-[13px] font-bold text-[var(--gg-pink)] underline"
                              onClick={() => centreOn(id)}
                            >
                              {name(id)}{i < suggest.report.warnings.inWall.length - 1 ? ',' : ''}
                            </button>
                          ))}
                        </span>
                      )}
                    </div>
                  )}
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 font-ui text-[13px] text-[var(--gg-ink)]">
                    <input type="checkbox" className="h-5 w-5" checked={showRejected} onChange={(e) => setShowRejected(e.target.checked)} />
                    Pokaż odrzucone przez ściany ({suggest.report.rejected.filter(touchesFloor).length} na {fl(floor)})
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || floorGhostCount === 0}
                      onClick={() => void accept(ghosts)}
                      className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}
                    >
                      Akceptuj {fl(floor)} ({floorGhostCount})
                    </button>
                    <button
                      type="button"
                      disabled={busy || suggest.pending.length === 0}
                      onClick={() => {
                        if (window.confirm(`Dodać wszystkie ${suggest.pending.length} propozycje ze wszystkich pięter?`)) void accept(suggest.pending)
                      }}
                      className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}
                    >
                      Akceptuj wszystkie ({suggest.pending.length})
                    </button>
                    <button
                      type="button"
                      disabled={busy || floorGhostCount === 0}
                      onClick={() => reject(ghosts.map(suggestionKey))}
                      className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}
                    >
                      Odrzuć {fl(floor)}
                    </button>
                  </div>

                  {ghostSel && (
                    <div className="flex flex-col gap-2 border-[3px] border-[var(--gg-pink)] p-2">
                      <SuggestionRow s={ghostSel} name={name} fl={fl} floorOf={floorOf} />
                      <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void accept([ghostSel])} className={`${BTN} flex-1 bg-[var(--gg-lime)] text-[#141118]`}>
                          Akceptuj
                        </button>
                        <button type="button" onClick={() => reject([suggestionKey(ghostSel)])} className={`${BTN} flex-1 bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
                          Odrzuć
                        </button>
                      </div>
                    </div>
                  )}

                  <ul className="m-0 flex max-h-[44vh] list-none flex-col overflow-y-auto p-0">
                    {ghosts.length === 0 && <li className="py-2 font-ui text-[13px] text-[var(--gg-muted)]">Brak propozycji na {fl(floor)}.</li>}
                    {ghosts.map((s) => {
                      const key = suggestionKey(s)
                      return (
                        <li key={key} className="flex items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] py-1 last:border-b-0">
                          <button
                            type="button"
                            className="min-h-11 min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-left"
                            onClick={() => setSel({ t: 'ghost', key })}
                          >
                            <SuggestionRow s={s} name={name} fl={fl} floorOf={floorOf} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Akceptuj: ${name(s.fromId)} do ${name(s.toId)}`}
                            disabled={busy}
                            onClick={() => void accept([s])}
                            className={`${BTN} w-11 px-0 bg-[var(--gg-lime)] text-[#141118]`}
                          >
                            ✓
                          </button>
                          <button
                            type="button"
                            aria-label={`Odrzuć: ${name(s.fromId)} do ${name(s.toId)}`}
                            onClick={() => reject([key])}
                            className={`${BTN} w-11 px-0 bg-[var(--gg-card)] text-[var(--gg-ink)]`}
                          >
                            ✕
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
              <button
                type="button"
                onClick={() => void runSuggestions()}
                disabled={suggesting}
                className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}
              >
                {suggesting ? 'Liczę…' : suggest ? 'Policz jeszcze raz' : 'Zaproponuj połączenia'}
              </button>
            </div>
          )}

          {tab === 'list' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Panoramy bez połączeń na piętrach">
                {FLOORS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={f === floor}
                    onClick={() => setFloor(f)}
                    className={`${BTN} px-2 ${f === floor ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
                  >
                    {fl(f)}
                    {(coverage.unlinkedByFloor[f] ?? 0) > 0 && (
                      <span className="ml-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-1 text-white">
                        {coverage.unlinkedByFloor[f]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 font-ui text-[13px] text-[var(--gg-ink)]">
                <input type="checkbox" className="h-5 w-5" checked={onlyUnlinked} onChange={(e) => setOnlyUnlinked(e.target.checked)} />
                Tylko bez połączeń ({coverage.unlinkedByFloor[floor] ?? 0} na {fl(floor)})
              </label>
              <ul className="m-0 flex max-h-[56vh] list-none flex-col gap-2 overflow-y-auto p-0">
                {nodes.length === 0 && (
                  <li className="font-ui text-[13px] text-[var(--gg-muted)]">Brak panoram na {fl(floor)}.</li>
                )}
                {nodes
                  .filter((p) => !onlyUnlinked || (linkCount.get(p.id) ?? 0) === 0)
                  .map((p) => {
                    const own = links.filter((l) => l.fromId === p.id || l.toId === p.id)
                    return (
                      <li key={p.id} className="border-2 border-[var(--gg-rule)] p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-ui text-[14px] font-bold text-[var(--gg-ink)]">{p.name}</span>
                            <span className={`${META} block`}>
                              {own.length} połączeń
                              {!(p.isActive && p.showInExplore) ? ' · ukryta' : ''}
                              {p.northYaw === null ? ' · bez kierunku' : ''}
                              {p.inWall ? ' · w ścianie' : ''}
                            </span>
                          </span>
                          <button type="button" onClick={() => { centreOn(p.id); setSel({ t: 'node', id: p.id }); setTab('edit') }} className={`${BTN} px-2 bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
                            Na planie
                          </button>
                          <button type="button" onClick={() => setArrowsFor(p.id)} className={`${BTN} px-2 bg-[var(--gg-yellow)] text-[#141118]`}>
                            Strzałki
                          </button>
                        </div>
                        {own.length > 0 && (
                          <ul className="m-0 mt-1.5 flex list-none flex-col p-0">
                            {own.map((l) => {
                              const out = l.fromId === p.id
                              const other = out ? l.toId : l.fromId
                              const label = out ? l.label : l.bidirectional ? l.labelBack : `(tylko z ${name(l.fromId)})`
                              return (
                                <li key={l.id}>
                                  <button
                                    type="button"
                                    onClick={() => openLink(l.id)}
                                    className="flex min-h-11 w-full cursor-pointer items-center gap-2 border-0 border-t-2 border-dashed border-[var(--gg-rule)] bg-transparent px-0 text-left"
                                  >
                                    <span aria-hidden className="w-6 flex-none text-center font-mono text-[13px] font-bold text-[var(--gg-ink)]">
                                      {l.kind === 'walk' ? '→' : l.kind === 'door' ? '⌂' : (out ? l.kind : reverseKind(l.kind)) === 'stairs_up' ? '↑' : '↓'}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate font-ui text-[13px] text-[var(--gg-ink)]">{label || name(other)}</span>
                                      <span className={`${META} block truncate`}>
                                        {name(other)}
                                        {floorOf(other) !== p.floor ? ` · ${fl(floorOf(other))}` : ''}
                                        {!l.bidirectional ? (out ? ' · w jedną stronę' : ' · tylko tutaj') : ''}
                                        {l.crossesWall ? ' · przez ścianę' : ''}
                                      </span>
                                    </span>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </li>
                    )
                  })}
              </ul>
              {unplaced.length > 0 && (
                <details className="border-2 border-dashed border-[var(--gg-rule)] p-2">
                  <summary className="min-h-11 cursor-pointer py-2 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                    Bez miejsca na planie: {unplaced.length}
                  </summary>
                  <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
                    Ich współrzędne to jeszcze 0,0 albo 0,5. Ustaw je w panelu Admin, Panoramy, wtedy pojawią się na planie.
                  </p>
                  <p className="m-0 mt-1 font-ui text-[13px] text-[var(--gg-ink)]">{unplaced.map((p) => p.name).join(', ')}</p>
                </details>
              )}
            </div>
          )}
        </aside>
      </div>

      {arrowsPanorama && (
        <HotspotEditor
          panorama={arrowsPanorama}
          arrows={linkArrowsFrom(ends.get(arrowsPanorama.id)!, links, ends)}
          onClose={() => setArrowsFor(null)}
          onSaved={() => void load()}
        />
      )}
    </div>
  )
}

const DIRECTION_LABEL: Record<Direction, (from: string, to: string) => string> = {
  both: (a, b) => `${a} ↔ ${b}`,
  forward: (a, b) => `${a} → ${b}`,
  backward: (a, b) => `${b} → ${a}`,
}

function LinkFields({
  title,
  meta,
  kind,
  onKind,
  label,
  onLabel,
  labelBack,
  onLabelBack,
  fromName,
  toName,
  direction,
  directions,
  onDirection,
  crossesWall,
  forceReason,
  onForceReason,
  problem,
  children,
}: {
  title: string
  meta: string
  kind: LinkKind
  onKind: (k: LinkKind) => void
  label: string
  onLabel: (v: string) => void
  labelBack: string
  onLabelBack: (v: string) => void
  fromName: string
  toName: string
  direction: Direction
  directions: Direction[]
  onDirection: (d: Direction) => void
  crossesWall: boolean
  forceReason: string
  onForceReason: (v: string) => void
  problem: string | null
  children: React.ReactNode
}) {
  const fieldId = useId()
  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <p className="m-0 font-ui text-[15px] font-bold text-[var(--gg-ink)]">{title}</p>
        <p className={`${META} m-0`}>{meta}</p>
      </div>
      {problem && (
        <p role="alert" className="m-0 border-2 border-[var(--gg-pink)] p-2 font-ui text-[13px] text-[var(--gg-ink)]">
          {problem}
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className={META}>Rodzaj</span>
        <select className={FIELD} value={kind} onChange={(e) => onKind(e.target.value as LinkKind)}>
          {LINK_KINDS.map((k) => (
            <option key={k} value={k}>{LINK_KIND_LABELS[k]}</option>
          ))}
        </select>
      </label>
      {/* One field per arrow that will exist: A's arrow unless the link runs
          only from B, B's arrow unless it runs only from A. */}
      {direction !== 'backward' && (
        <label className="flex flex-col gap-1" htmlFor={`${fieldId}-label`}>
          <span className={META}>Napis pod strzałką w {fromName}</span>
          <input
            id={`${fieldId}-label`}
            className={FIELD}
            maxLength={LINK_LABEL_MAX}
            value={label}
            placeholder={`np. Sala 12, Korytarz (puste: ${toName})`}
            onChange={(e) => onLabel(e.target.value)}
          />
        </label>
      )}
      {direction !== 'forward' && (
        <label className="flex flex-col gap-1" htmlFor={`${fieldId}-back`}>
          <span className={META}>Napis pod strzałką w {toName}</span>
          <input
            id={`${fieldId}-back`}
            className={FIELD}
            maxLength={LINK_LABEL_MAX}
            value={labelBack}
            placeholder={`puste: ${fromName}`}
            onChange={(e) => onLabelBack(e.target.value)}
          />
        </label>
      )}
      <div className="flex flex-col gap-1">
        <span className={META}>Kierunek</span>
        {/* One option per row: each names both panoramas, and side by side
            they were cut to "MA 06 ↔ PANOR" on a phone. */}
        <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Kierunek">
          {directions.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={direction === d}
              onClick={() => onDirection(d)}
              className={`${BTN} w-full justify-start px-2.5 py-1.5 text-left [overflow-wrap:anywhere] ${direction === d ? 'bg-[var(--gg-cyan)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
            >
              {DIRECTION_LABEL[d](fromName, toName)}
            </button>
          ))}
        </div>
      </div>
      {crossesWall && (
        <label className="flex flex-col gap-1 border-[3px] border-[#ff3b30] p-2">
          <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">
            Ta linia przechodzi przez ścianę na planie. Zostaw ją tylko z powodem (np. szklane drzwi, których nie ma na planie).
          </span>
          <textarea
            className={`${FIELD} min-h-[64px] resize-y`}
            maxLength={FORCE_REASON_MAX}
            value={forceReason}
            placeholder="Powód"
            onChange={(e) => onForceReason(e.target.value)}
          />
        </label>
      )}
      <div className="flex flex-wrap gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">{children}</div>
    </div>
  )
}

function SuggestionRow({
  s,
  name,
  fl,
  floorOf,
}: {
  s: LinkSuggestionDTO
  name: (id: number) => string
  fl: (f: number) => string
  floorOf: (id: number) => number
}) {
  return (
    <span className="block min-w-0">
      <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
        {name(s.fromId)} ↔ {name(s.toId)}
      </span>
      <span className="block truncate font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-meta)]">
        {LINK_KIND_LABELS[s.kind]} · „{s.label}” / „{s.labelBack}” · {s.source === 'stairs' ? `${fl(floorOf(s.fromId))} → ${fl(floorOf(s.toId))}` : metres(s.distance)}
      </span>
    </span>
  )
}
