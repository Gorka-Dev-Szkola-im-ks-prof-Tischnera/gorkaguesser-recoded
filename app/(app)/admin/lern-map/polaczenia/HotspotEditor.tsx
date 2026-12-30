'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useDialog } from '@/components/redesign/useDialog'
import { Ask, Note, type NoteText } from '@/features/admin/parts'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { LINK_DEFAULT_PITCH, LINK_KIND_LABELS, type LinkArrowDTO, type LinkPanoramaDTO } from '@/lib/panoramaLinkTypes'
import { ArrowLayer, norm, spotOf, type Draft, type Spot } from './ArrowLayer'
import { savePositions } from './linksApi'

/** The camera's pitch when the editor opens: the floor arrows then sit inside the view, not on its bottom edge. */
const START_PITCH = -0.3
const clampPitch = (p: number) => Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p))

/**
 * The arrow editor: one panorama in a viewer, each of its links drawn as an arrow with its label under it. Drag an arrow onto the doorway or
 * the corridor it leads along, then save. Arrow keys nudge the focused arrow (Shift for bigger steps). "Z planu" puts it back on the computed
 * spot (plan bearing plus the panorama's northYaw).
 */
export default function HotspotEditor({ panorama, arrows, onClose, onSaved }: { panorama: LinkPanoramaDTO; arrows: LinkArrowDTO[]; onClose: () => void; onSaved: () => void }) {
  const [viewer, setViewer] = useState<PanoramaInstance | null>(null)
  // Read once: PanoramaViewer builds itself again when `initialYaw` changes, and a save changes the first arrow's yaw.
  const [startYaw] = useState(() => arrows[0]?.yaw ?? undefined)
  const [draft, setDraft] = useState<Draft>(() => new Map())
  const [active, setActive] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [keysOnArrow, setKeysOnArrow] = useState(false)
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState<NoteText>(null)
  const changed = draft.size > 0
  const close = () => (changed ? setAsking(!asking) : onClose())
  const box = useDialog<HTMLDivElement>(close)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    list.current?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  /** Ready: look down a little, where the floor arrows are (they sit at about -0.45). */
  const onReady = useCallback((v: PanoramaInstance) => {
    try {
      v.rotate({ yaw: v.getPosition().yaw, pitch: START_PITCH })
    } catch { /* not ready after all */ }
    setViewer(v)
  }, [])

  const setSpot = useCallback((linkId: number, spot: Spot | null) => {
    setDraft((d) => new Map(d).set(linkId, spot && { yaw: norm(spot.yaw), pitch: clampPitch(spot.pitch) }))
    setNote(null)
  }, [])

  /** An arrow without a place goes to the middle of the view, on the floor. */
  const placeHere = (linkId: number) => {
    let yaw = 0
    try {
      yaw = viewer?.getPosition().yaw ?? 0
    } catch { /* not ready */ }
    setSpot(linkId, { yaw, pitch: LINK_DEFAULT_PITCH })
    setActive(linkId)
  }

  /** Turns the camera to an arrow, at once: this is a jump, not a flourish. */
  const lookAt = (linkId: number, spot: Spot) => {
    setActive(linkId)
    try {
      viewer?.rotate({ yaw: spot.yaw, pitch: Math.max(-0.6, Math.min(0.3, spot.pitch + 0.25)) })
    } catch { /* torn down */ }
  }

  async function save() {
    setSaving(true)
    setNote(null)
    try {
      await savePositions(panorama.id, [...draft].map(([linkId, spot]) => ({ linkId, yaw: spot?.yaw ?? null, pitch: spot?.pitch ?? null })))
      setNote({ text: 'Zapisano strzałki.' })
      setDraft(new Map())
      setAsking(false)
      onSaved()
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : 'Nie udało się zapisać.', bad: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="wp13-over">
      <div className="wp13-shade" />
      <div ref={box} role="dialog" aria-modal="true" aria-label={`Strzałki: ${panorama.name}`} className="panel wp13-dialog wp13-arrowbox">
        <div className="wp13-head">
          <div>
            <h3>Strzałki: {panorama.name}</h3>
            <p>{floorLabel(panorama.building as Building, panorama.floor as Floor)}, {panorama.northYaw === null ? 'bez kierunku, więc ustaw strzałki ręcznie' : 'przeciągnij strzałkę na przejście'}</p>
          </div>
          <button data-focus type="button" className="b g s" onClick={close}>Zamknij</button>
        </div>

        <div className="wp13-sphere wp13-grow">
          {/* The 2048 copy: placing an arrow needs to see the door, not every brick, and the full one takes seconds to load. */}
          <PanoramaViewer panoramaPath={`/api/admin/panoramas/${panorama.id}/image`} initialYaw={startYaw} onReady={onReady} keysEnabled={!keysOnArrow} className="wp13-sphere-in" />
          {viewer && <ArrowLayer viewer={viewer} arrows={arrows} draft={draft} northYaw={panorama.northYaw} active={active} onActive={setActive} onMove={setSpot} onKeysOnArrow={setKeysOnArrow} />}
        </div>

        <div className="wp13-arrowlist">
          {!arrows.length && <p>Ta panorama nie ma jeszcze połączeń. Dodaj je na planie, potem ustaw tu strzałki.</p>}
          <ul ref={list} className="wp13-props">
            {arrows.map((a) => {
              const spot = spotOf(a, draft, panorama.northYaw)
              const edited = draft.has(a.linkId)
              const manual = edited ? draft.get(a.linkId) !== null : a.manual
              return (
                <li key={a.linkId} className={active === a.linkId ? 'sel' : ''}>
                  <span><b>{a.label}</b><small>{[LINK_KIND_LABELS[a.kind], a.toName, !spot ? 'nieustawiona' : manual ? 'ustawiona ręcznie' : 'z planu', edited && 'zmieniona'].filter(Boolean).join(', ')}</small></span>
                  {spot
                    ? <button type="button" className="b g s" aria-label={`Pokaż strzałkę: ${a.label}`} onClick={() => lookAt(a.linkId, spot)}>Pokaż</button>
                    : <button type="button" className="b s" aria-label={`Wstaw tutaj strzałkę: ${a.label}`} onClick={() => placeHere(a.linkId)}>Wstaw tutaj</button>}
                  {manual && <button type="button" className="b g s" aria-label={`Miejsce z planu: ${a.label}`} onClick={() => setSpot(a.linkId, null)}>Z planu</button>}
                </li>
              )
            })}
          </ul>
        </div>

        <div className="wp13-gap">
          <div className="row2">
            <button type="button" className="b" disabled={!changed || saving} onClick={() => void save()}>{saving ? 'Zapisuję…' : 'Zapisz strzałki'}</button>
            <button type="button" className="b g" disabled={!changed || saving} onClick={() => { setDraft(new Map()); setAsking(false) }}>Cofnij zmiany</button>
          </div>
          {asking && changed && <Ask text="Zamknąć bez zapisywania strzałek?" yes="Zamknij bez zapisu" no="Zostań" onYes={onClose} onNo={() => setAsking(false)} />}
          <Note note={note} />
        </div>
      </div>
    </div>
  )
}
