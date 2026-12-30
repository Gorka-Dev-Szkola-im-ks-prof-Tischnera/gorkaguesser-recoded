'use client'

import '@photo-sphere-viewer/markers-plugin/index.css'

import { useMemo, useState, type MouseEvent } from 'react'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import { angleDelta, roomsNear, type PanoramaHotspotDTO } from '@/lib/mapAreas'
import { FloorArrows, type FloorArrow } from './FloorArrows'
import { MiniPlan } from './MiniPlan'
import { RouteBanner } from './RouteBanner'
import { SphereEdit } from './SphereEdit'
import { useSphere } from './useSphere'
import { useSphereEditor } from './useSphereEditor'
import type { SchoolWalk, Sphere } from './useSchoolWalk'
import type { WalkArrow } from './walkGraph'
import { WayList } from './WayList'

/** A click on the floor this near an arrow walks along it. */
const FLOOR_REACH = (34 * Math.PI) / 180
/** Lower than this a click is on the floor and not on a wall. */
const FLOOR_PITCH = -0.14
/** What lies over the photo: arrows keep off it. */
const ROOM = { phone: { bottom: 60, cornerW: 200, cornerH: 190 }, computer: { bottom: 70, cornerW: 350, cornerH: 270 } }

/**
 * Standing inside a 360: the photo over the whole window, arrows on its floor, labels on its walls, the route on top and the plan in the
 * corner. A click on the floor walks the way it points. The viewer and the steps are in useSphere, where you go is in useSchoolWalk.
 */
export default function ExploreViewer({ walk, sphere, admin, onPlan }: { walk: SchoolWalk; sphere: Sphere; admin: boolean; /** back to the plan */ onPlan: () => void }) {
  const { phone, zoom } = useLayout()
  const { panorama, arrows, labels } = sphere
  const { camera } = walk
  // having a look at another room is not on the route
  const route = sphere.peek ? null : walk.route
  const next = route?.next?.toId ?? null
  const back = route && route.step > 0 && !route.arrived ? route.path[route.step - 1] : null

  const [opened, setOpened] = useState<PanoramaHotspotDTO | null>(null)
  const label = opened && labels.some((l) => l.id === opened.id) ? opened : null
  const edit = useSphereEditor({ panorama, camera, reload: walk.loadLabels, turned: walk.turned })
  const looking = edit.mode === 'look'

  const onFloor = useMemo<FloorArrow[]>(
    () => arrows.flatMap((a) => (a.yaw === null ? [] : [{ ...a, yaw: a.yaw, role: a.toId === next ? 'next' : a.toId === back ? 'back' : null }])),
    [arrows, next, back],
  )
  const listed = useMemo(() => arrows.filter((a) => a.yaw === null), [arrows])

  const eye = useSphere({
    sphere,
    next,
    camera,
    byId: walk.byId,
    onWalk: (id, from) => walk.enter(id, { from: panorama.id, walk: from }),
    onLabel: setOpened,
    onPhoto: (yaw, pitch) => {
      if (edit.mode === 'place') return edit.placeAt(yaw, pitch)
      if (!looking || !eye.settled || pitch > FLOOR_PITCH) return
      const [near] = onFloor.map((a) => ({ a, d: Math.abs(angleDelta(yaw, a.yaw)) })).filter((x) => x.d < FLOOR_REACH).sort((x, y) => x.d - y.d)
      if (near) step(near.a)
    },
  })
  function step(a: WalkArrow, keyboard = false) {
    setOpened(null)
    void eye.walk(a, keyboard)
  }

  /** Enter on a label: the viewer itself hears only pointers. */
  function pressed(e: MouseEvent<HTMLDivElement>) {
    const id = e.detail === 0 ? (e.target as HTMLElement).closest<HTMLElement>('[data-label]')?.dataset.label : undefined
    if (id) setOpened(labels.find((l) => String(l.id) === id) ?? null)
  }

  const dialog = useDialog(() => {
    if (!looking) edit.go('look')
    else if (label) setOpened(null)
    else onPlan()
  })

  const room = walk.roomOf(panorama)
  const name = room ?? panorama.name
  const beside = room ? [] : roomsNear(panorama, walk.areas).map((a) => a.name)
  const about = panorama.description || (beside.length ? `obok: ${beside.join(', ')}` : '')
  // the first 360 of a visit explains its arrows
  const fresh = walk.visited.size < 2 && !sphere.peek && onFloor.length > 0
  const going = eye.walking === null ? null : arrows.find((a) => a.key === eye.walking)

  return (
    <div ref={dialog} className="xw wp10-xw" role="dialog" aria-modal="true" aria-label={`Widok 360: ${name}`}>
      {/* the viewer counts in the pixels of the window: the zoom of the layout is taken off it */}
      <div className="wp10-fill" style={{ zoom: 1 / zoom }} onClick={pressed}><PanoramaViewer {...eye.pano} initialYaw={sphere.yaw} /></div>
      <div aria-hidden className="vig" />
      <div className="xwin wp10-win">
        <button type="button" className="hx" aria-label="Zamknij widok 360" onClick={onPlan}><span aria-hidden className="ic i-cross" /></button>
        {looking && route && <RouteBanner route={route} onShowNext={() => eye.face(route.next)} onStop={walk.stop} takeFocus={eye.byKeys && eye.settled && route.arrived} onFocusTaken={eye.focusTaken} />}
        {looking && !route && (
          <div className="xfree wp10-where">
            <span className="tp">{fresh ? 'Chodź po strzałkach na podłodze' : name}</span>
            {!fresh && about && <small>{about}</small>}
          </div>
        )}
        {admin && eye.settled && <SphereEdit edit={edit} panorama={panorama} camera={camera} />}
      </div>
      {looking && eye.settled && onFloor.length > 0 && !route?.arrived && (
        <div className="xwin wp10-win">
          <FloorArrows
            viewer={eye.viewer}
            arrows={onFloor}
            busy={eye.walking}
            room={phone ? { ...ROOM.phone, top: route ? 82 : 116 } : { ...ROOM.computer, top: 92 }}
            notes={admin}
            onWalk={step}
            onWarm={eye.setWarm}
            onFace={eye.face}
            takeFocus={eye.byKeys}
            onFocusTaken={eye.focusTaken}
          />
        </div>
      )}
      <div className="xwin wp10-win">
        {eye.viewer && !eye.settled && <p className="wp10-going" role="status">{going ? `Idę: ${going.label}` : 'Wczytuję widok'}</p>}
        {looking && label && (
          <div className="wp10-slip" role="group" aria-label={label.name}>
            <button key={label.id} type="button" autoFocus className="xbtn" aria-label="Zamknij opis" aria-describedby={label.description ? 'wp10-label-text' : undefined} onClick={() => setOpened(null)}>X</button>
            <b>{label.name}</b>
            {label.description && <p id="wp10-label-text">{label.description}</p>}
            {admin && <button type="button" className="lnk" onClick={() => { setOpened(null); void edit.remove(label) }}>Usuń etykietę</button>}
          </div>
        )}
        {looking && !label && eye.settled && listed.length > 0 && (
          <WayList arrows={listed} next={next} back={back} busy={eye.walking} notes={admin} onWalk={step} onWarm={eye.setWarm} takeFocus={eye.byKeys && !onFloor.length} onFocusTaken={eye.focusTaken} />
        )}
        {looking && <MiniPlan at={panorama} camera={camera} route={route} note={route || !fresh ? name : null} onOpen={onPlan} />}
      </div>
    </div>
  )
}
