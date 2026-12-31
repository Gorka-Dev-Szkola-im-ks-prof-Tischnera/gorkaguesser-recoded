'use client'

import FloorPlanCanvas from '@/components/map/FloorPlanCanvas'
import { Btn } from '@/components/redesign/ui'
import type { Building, Floor } from '@/lib/constants'
import { ROOM_TYPES, ROOM_TYPE_META, type ExplorePanoramaDTO, type RoomType } from '@/lib/mapAreas'
import type { CameraStore } from './cameraStore'
import { Me } from './Me'
import type { LabelDraft, SphereEditor } from './useSphereEditor'

/** What only an admin sees over a 360: two buttons, the form of a new label, and the plan to point at. */
export function SphereEdit({ edit, panorama, camera }: { edit: SphereEditor; panorama: ExplorePanoramaDTO; camera: CameraStore }) {
  const { mode, draft, go } = edit
  if (mode === 'write' && draft) return <LabelForm edit={edit} draft={draft} />
  if (mode === 'direction') return <Direction edit={edit} panorama={panorama} camera={camera} />
  const placing = mode === 'place'
  const known = panorama.northYaw !== null
  return (
    <div className="wp10-edit">
      {placing && <p role="status">Kliknij miejsce, które chcesz opisać</p>}
      <Btn small tone={placing ? 'y' : 'c'} onClick={() => go(placing ? 'look' : 'place')}>{placing ? 'Anuluj' : '+ Etykieta'}</Btn>
      {!placing && <Btn small tone={known ? 'c' : 'y'} title="W którą stronę planu patrzy to zdjęcie" onClick={() => go('direction')}>{known ? 'Kierunek' : 'Ustaw kierunek'}</Btn>}
    </div>
  )
}

function LabelForm({ edit: { busy, write, add, go }, draft }: { edit: SphereEditor; draft: LabelDraft }) {
  const ready = draft.name.trim() !== '' && !busy
  return (
    <form
      className="wp10-slip"
      aria-label="Nowa etykieta w tym kierunku"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) void add(draft)
      }}
    >
      <b>Nowa etykieta w tym kierunku</b>
      <label className="field"><input autoFocus type="text" aria-label="Co tu jest?" placeholder="Co tu jest? Np. „Klasa plastyczna”" maxLength={80} value={draft.name} onChange={(e) => write({ name: e.target.value })} /></label>
      <label className="field area"><textarea aria-label="Opis" placeholder="Opis: kto tu uczy, co się tu dzieje" maxLength={600} value={draft.description} onChange={(e) => write({ description: e.target.value })} /></label>
      <label className="field">
        <select aria-label="Rodzaj miejsca" value={draft.roomType} onChange={(e) => write({ roomType: e.target.value as RoomType })}>
          {ROOM_TYPES.map((t) => <option key={t} value={t}>{ROOM_TYPE_META[t].label}</option>)}
        </select>
      </label>
      <div className="cta"><Btn small type="submit" tone="l" off={!ready}>Zapisz</Btn><button type="button" className="lnk" onClick={() => go('look')}>Anuluj</button></div>
    </form>
  )
}

/** The photo and the plan together: turn the photo until something both of them show is in the middle, then click it on the plan. */
function Direction({ edit: { busy, nudge, pointAt, go }, panorama, camera }: { edit: SphereEditor; panorama: ExplorePanoramaDTO; camera: CameraStore }) {
  const known = panorama.northYaw !== null
  return (
    <>
      <span aria-hidden className="wp10-aim" />
      <section className="wp10-slip wp10-dir" aria-label="Kierunek zdjęcia">
        <p>
          Obróć widok tak, żeby na środku było coś, co widać na planie (drzwi, schody, róg sali), i kliknij to samo miejsce na planie.{' '}
          {known ? 'Albo popraw obecny kierunek: strzałki na podłodze powinny celować w przejścia.' : 'Różowa kreska na środku to miejsce, które wskazujesz.'}
        </p>
        <div className="wp10-dirplan">
          <FloorPlanCanvas
            building={panorama.building as Building}
            floor={panorama.floor as Floor}
            head={null}
            legend={false}
            scaleBar={false}
            zoomControls="inside"
            initialView={{ zoom: 2.4, cx: panorama.x, cy: panorama.y }}
            cursor="crosshair"
            onTap={pointAt}
            label="Plan do wskazania kierunku. Strzałki przesuwają, plus i minus przybliżają, Enter wskazuje miejsce na środku."
            overlay={({ toScreen }) => <Me camera={camera} at={panorama} style={toScreen(panorama.x, panorama.y)} />}
          />
        </div>
        <div className="cta">
          {known && [-10, -2, 2, 10].map((d) => <Btn key={d} small tone="c" off={busy} aria-label={`Obróć kierunek o ${d} stopni`} onClick={() => nudge(d)}>{d > 0 ? `+${d}°` : `${d}°`}</Btn>)}
          <button type="button" className="lnk" onClick={() => go('look')}>Gotowe</button>
        </div>
      </section>
    </>
  )
}
