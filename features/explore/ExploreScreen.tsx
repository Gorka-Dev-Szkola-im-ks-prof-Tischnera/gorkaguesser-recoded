'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import type { ViewCommand } from '@/components/map/FloorPlanCanvas'
import { usePlayer } from '@/components/redesign/app/player'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Screen } from '@/components/redesign/Screen'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { AVAILABLE_BUILDINGS, floorLabel, type Building, type Floor } from '@/lib/constants'
import type { ExplorePanoramaDTO } from '@/lib/mapAreas'
import { mappedFloors } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import { areaPlace, placesOn, searchPlaces, type Place } from './places'
import { routeStops } from './planMarks'
import { RoomCard } from './RoomCard'
import { RoomList } from './RoomList'
import { SchoolPlan } from './SchoolPlan'
import { useSchoolWalk, type RouteNow } from './useSchoolWalk'

// three.js comes only with the first 360
const ExploreViewer = dynamic(() => import('./ExploreViewer'), { ssr: false })

/** How close the plan comes to a room or a route. */
const CLOSE = 2.2

type Move = ViewCommand extends infer C ? (C extends unknown ? Omit<C, 'seq'> : never) : never

/** "Eksploruj": find a room on the plan of the school, then walk to it through the 360s. Everybody may, also without an account. */
export function ExploreScreen() {
  const router = useRouter()
  const { phone, height, zoom } = useLayout()
  const home = usePlayer() ? '/home' : '/'
  const { data: session } = useSession()
  const admin = Boolean(session?.user?.isAdmin)
  const editor = admin || Boolean(session?.user?.isModerator)

  const walk = useSchoolWalk()
  const { areas, panoramas, here, route, sphere } = walk
  const main = useRef<HTMLDivElement>(null)
  const map = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  /** how far the list on a phone was scrolled before the card opened */
  const listAt = useRef(0)
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Place | null>(null)
  /** the stop of the tour on the card */
  const [stop, setStop] = useState<number | null>(null)
  const [view, setView] = useState<{ building: Building; floor: Floor } | null>(null)
  const [command, setCommand] = useState<ViewCommand | null>(null)

  // the floor somebody picked, else the one they stand on, else the first with anything on it
  const { building, floor } = view ?? ((here ?? areas[0] ?? { building: AVAILABLE_BUILDINGS[0], floor: 1 }) as { building: Building; floor: Floor })
  const searching = query.trim() !== ''
  const onFloor = useMemo(() => placesOn(building, floor, { areas, panoramas }), [building, floor, areas, panoramas])
  const found = useMemo(() => (searching ? searchPlaces(query, { areas, panoramas }, walk.roomOf) : onFloor), [searching, query, areas, panoramas, walk.roomOf, onFloor])

  const move = (to: Move) => setCommand((c) => ({ ...to, seq: (c?.seq ?? 0) + 1 }) as ViewCommand)

  // after a walk, however it was closed, the plan shows where it ended
  const walking = sphere !== null && !sphere.peek
  const [walked, setWalked] = useState(walking)
  if (walked !== walking) {
    setWalked(walking)
    if (!sphere && here) {
      setView({ building: here.building as Building, floor: here.floor as Floor })
      move({ type: 'centre', x: here.x, y: here.y, onlyIfOutside: 0.12 })
    }
  }

  // the button that led into the 360 is gone when it closes: the keyboard goes on from the route, or from the plan
  const inside = sphere !== null
  useEffect(() => {
    const box = map.current
    if (!inside || !box) return
    return () => {
      if (document.activeElement === document.body) (box.querySelector<HTMLElement>('.wp10-foot .btn') ?? box.querySelector<HTMLElement>('.fp-view'))?.focus({ preventScroll: true })
    }
  }, [inside])

  // On a phone the card lies over the lower half: the plan moves up until its middle, where the room is, shows above it. When the card goes, the list is back where it was.
  const covered = phone && picked !== null && !inside
  useLayoutEffect(() => {
    const list = main.current
    if (!covered || !list) return
    return () => {
      list.scrollTop = listAt.current
    }
  }, [covered])
  useLayoutEffect(() => {
    const list = main.current
    const plan = map.current?.querySelector('.fp-view')?.getBoundingClientRect()
    const card = document.querySelector<HTMLElement>('.wp10-card .xsheetc')
    if (!covered || !list || !plan || !card) return
    const [top, end] = [list.getBoundingClientRect().top / zoom, height - card.offsetHeight]
    const room = (plan.top + plan.height / 2) / zoom
    if (room < top + 40 || room > end - 60) list.scrollTop += room - (top + end) / 2
  }, [covered, picked, height, zoom])

  function pick(place: Place, at: number | null = null) {
    if (!picked) listAt.current = main.current?.scrollTop ?? 0
    const target = walk.wayTo?.(place.targets)?.target ?? place.targets[0]
    setPicked(place)
    setStop(at)
    setView({ building: target.building as Building, floor: target.floor as Floor })
    move({ type: 'fit', points: [target], most: CLOSE })
    sfx.play('pin')
  }

  /** `on`: the card goes because somebody has gone on to the plan or into a 360. */
  function close(on = false) {
    setPicked(null)
    setStop(null)
    if (on) listAt.current = 0
    else sfx.play('close')
  }

  function lead(place: Place) {
    const way = walk.wayTo?.(place.targets)
    close(true)
    walk.lead(place)
    if (!way || !here) return
    // found: from here on the plan and the route are what matters
    setQuery('')
    const stops = way.path.flatMap((id) => walk.byId.get(id) ?? []).filter((p) => p.building === here.building && p.floor === here.floor)
    setView({ building: here.building as Building, floor: here.floor as Floor })
    if (stops.length) move({ type: 'fit', points: stops, most: CLOSE })
  }

  function stand(p: ExplorePanoramaDTO) {
    close(true)
    walk.enter(p.id)
  }

  function show(b: Building, f: Floor) {
    setView({ building: b, floor: f })
    const stops = route ? routeStops(route.legs, b, f) : []
    if (stops.length) move({ type: 'fit', points: stops, most: CLOSE })
    if (picked) close(true)
  }

  const look = (type: 'zoomIn' | 'zoomOut' | 'reset') => () => move({ type })
  useKeys({
    Escape: () => {
      if (picked) close()
      else if (query) setQuery('')
      else router.push(home)
    },
    '+': look('zoomIn'),
    '=': look('zoomIn'),
    '-': look('zoomOut'),
    '0': look('reset'),
    '/': () => field.current?.focus(),
    ...Object.fromEntries(mappedFloors(building).map((f) => [String(f), () => show(building, f)])),
  })

  const list = (
    <RoomList
      walk={walk}
      places={found}
      picked={picked}
      searching={searching}
      stops={areas.length}
      onPick={(p) => pick(p)}
      onTour={() => pick(areaPlace(areas[0]), 0)}
    >
      {walk.failed && <div className="wp10-note"><p>Widoki 360 się nie wczytały. Sprawdź internet i spróbuj jeszcze raz.</p><Btn tone="y" small onClick={walk.retry}>Jeszcze raz</Btn></div>}
      {admin && walk.data && !areas.length && <div className="wp10-note"><BtnLink tone="c" small href="/admin/lern-map">Opisz sale w panelu admina</BtnLink></div>}
    </RoomList>
  )

  const plan = (
    <div ref={map} className="rww">
      <div className="pzm">
        <SchoolPlan
          walk={walk}
          places={onFloor}
          picked={picked}
          building={building}
          floor={floor}
          command={command}
          onBuilding={(b) => show(b, (mappedFloors(b).includes(floor) ? floor : mappedFloors(b)[0]))}
          onFloor={(f) => show(building, f)}
          onPick={(p) => pick(p)}
          onStand={stand}
          footer={route && <RouteFoot route={route} floor={floor} building={building} onWalk={() => here && walk.enter(here.id)} onStop={walk.stop} />}
        />
      </div>
    </div>
  )

  return (
    <Screen
      cls="stg p-explore"
      tint="explore"
      overlay={
        <>
          {picked && !sphere && (
            <RoomCard
              key={stop === null ? picked.key : 'tour'}
              place={picked}
              walk={walk}
              tour={stop === null ? null : { at: stop, stops: areas.length, go: (n) => pick(areaPlace(areas[n]), n) }}
              onLead={() => lead(picked)}
              onLook={() => walk.look(walk.wayTo?.(picked.targets)?.target ?? picked.targets[0])}
              onClose={() => close()}
            />
          )}
          {sphere && <ExploreViewer walk={walk} sphere={sphere} admin={admin} onPlan={walk.close} />}
        </>
      }
    >
      <div className="pzr xr">
        <header className="pzh">
          <Link className="hx" href={home} aria-label="Wróć do menu" style={{ position: 'relative' }}><span aria-hidden className="ic i-cross" /></Link>
          <h1 aria-label="Eksploruj" style={{ rotate: '-3deg' }}><WordArt text="EKSPLORUJ" cut className="sm" max={phone ? 22 : 30} tilts={[0]} lifts={[0]} enter="" /></h1>
          {editor
            ? <Link className="pzrr" href="/admin/lern-map">Edytuj mapę</Link>
            : <span className="stks" style={{ marginLeft: 'auto', rotate: '2deg' }}><span className="tp" style={{ fontSize: phone ? 12 : 15, padding: '6px 11px 3px', whiteSpace: 'nowrap' }}>{phone ? 'Spacer 360' : 'Szkoła od środka'}</span></span>}
        </header>
        <main id="tresc" tabIndex={-1} className="xcols wp10-x">
          <div className={`xside ${picked ? 'open' : ''}`}>
            <div className="rww">
              <label className="field">
                <span aria-hidden className="ic ic-compass" style={{ width: 26, height: 26 }} />
                <input
                  ref={field}
                  data-room-field
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  aria-label="Dokąd? Wpisz salę lub miejsce"
                  placeholder="Dokąd? Np. „12”, „toaleta”"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searching && found[0]) {
                      pick(found[0])
                      // on a phone the keyboard gives the plan its place back
                      if (phone) e.currentTarget.blur()
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault()
                      document.querySelector<HTMLElement>('[data-room-row]')?.focus()
                    }
                  }}
                />
                {query && <button type="button" className="xclr" aria-label="Wyczyść" onClick={() => { setQuery(''); field.current?.focus() }}>X</button>}
              </label>
            </div>
            {!phone && list}
          </div>
          <div ref={main} className={`xmain ${covered ? 'open' : ''}`}>
            {/* while somebody types, a phone's keyboard covers the lower half: what was found goes over the plan */}
            {phone && searching && list}
            {plan}
            {phone && !searching && list}
          </div>
        </main>
      </div>
    </Screen>
  )
}

/** Under the plan while a route is on: how far it is, and the way back into it. */
function RouteFoot({ route, building, floor, onWalk, onStop }: { route: RouteNow; building: Building; floor: Floor; onWalk: () => void; onStop: () => void }) {
  const { target, step, steps, arrived, metres } = route
  const elsewhere = target.building !== building || target.floor !== floor
  return (
    <div className="mapfoot wp10-foot">
      <p className="gg-grow" role="status">
        <b>{arrived ? 'Jesteś na miejscu' : 'Trasa do'}: {target.name}</b>
        {arrived ? 'Zakończ trasę albo rozejrzyj się w 360.' : `Krok ${step + 1} z ${steps} · zostało ${metres}\u00a0m`}
        {elsewhere && !arrived && `\u00a0· cel\u00a0na\u00a0${floorLabel(target.building as Building, target.floor as Floor)}`}
      </p>
      <Btn small onClick={onWalk}>Widok 360</Btn>
      <button type="button" className="lnk" onClick={onStop}>{arrived ? 'Zakończ' : 'Przerwij'}</button>
    </div>
  )
}
