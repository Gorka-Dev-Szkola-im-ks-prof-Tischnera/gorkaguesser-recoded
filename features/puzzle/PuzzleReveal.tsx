'use client'

import { useEffect, useState } from 'react'
import FloorPlanCanvas, { type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { panoramaVariantUrl } from '@/features/game/panoramaVariant'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import type { PuzzleRevealDTO, StoredGuess } from '@/lib/puzzleReveal'
import { OwnPin } from './PuzzleMap'

const share = (part: number, whole: number) => `${(part / whole) * 100}%`

/** What one was looking at and where it was: the whole photo with the cut-out in a pink frame, and the place on the plan next to the best shot. */
export function PuzzleReveal({ reveal, guess, look }: { reveal: PuzzleRevealDTO; guess: StoredGuess | null; look: () => void }) {
  const building = reveal.building as Building
  const answer = reveal.floor as Floor
  const place = floorLabel(building, answer)
  const { crop } = reveal
  const [floor, setFloor] = useState(answer)
  const [closeIn, setCloseIn] = useState<ViewCommand | null>(null)
  const elsewhere = guess !== null && guess.floor !== answer

  // the whole plan for a moment, then the two points on it
  useEffect(() => {
    const points = guess && !elsewhere ? [reveal, guess] : [reveal]
    const timer = window.setTimeout(() => setCloseIn({ seq: 1, type: 'fit', points, most: 2.4 }), 700)
    return () => window.clearTimeout(timer)
  }, [reveal, guess, elsewhere])

  return (
    <section aria-label="Co to było">
      <div className="pzsbh"><span className="stks"><h2 className="tp">Stąd pochodziły kawałki</h2></span><small>{reveal.name} · {place}</small></div>
      <div className="rww">
        <div className="pzrev" style={{ backgroundImage: `url(${panoramaVariantUrl(reveal.panoramaUrl, 2048)})` }}>
          <span className="wp10-fill" role="img" aria-label={crop ? 'Cała panorama. Różowa ramka to fragment, który układałeś.' : 'Cała panorama'} />
          {crop && <i style={{ left: share(crop.left, crop.panoWidth), top: share(crop.top, crop.panoHeight), width: share(crop.size, crop.panoWidth), height: share(crop.size, crop.panoHeight) }} />}
          <button type="button" className="wp10-look" onClick={look}><span aria-hidden className="ic ic-compass" />Rozejrzyj się</button>
        </div>
      </div>
      <div className="rww" style={{ marginTop: 10 }}>
        <div className="pzm" style={{ padding: 10 }}>
          <FloorPlanCanvas
            building={building}
            floor={floor}
            onFloorChange={elsewhere ? setFloor : undefined}
            floorChoices={elsewhere ? [answer, guess.floor as Floor] : undefined}
            floorMarks={elsewhere ? [guess.floor as Floor] : []}
            floorHit={answer}
            label={`Plan piętra ${floorLabel(building, floor)} z miejscem zdjęcia i Twoim najlepszym strzałem`}
            viewCommand={closeIn}
            zoomControls="inside"
            legend={false}
            scaleBar={false}
            pin={guess?.floor === floor ? guess : null}
            pinContent={<OwnPin />}
            overlay={({ toScreen }) => {
              if (floor !== answer) return null
              const target = toScreen(reveal.x, reveal.y)
              return (
                <>
                  {guess?.floor === floor && <Miss from={toScreen(guess.x, guess.y)} to={target} />}
                  <span className="ic i-target mtrue" role="img" aria-label="Tu zrobiono zdjęcie" style={target} />
                </>
              )
            }}
          />
        </div>
      </div>
    </section>
  )
}

/** Dashed from the shot to the real spot. A turn that means something is a transform: "Wyprostowany układ" takes `rotate` away. */
function Miss({ from, to }: { from: { left: number; top: number }; to: { left: number; top: number } }) {
  const [dx, dy] = [to.left - from.left, to.top - from.top]
  return <span aria-hidden className="mline" style={{ ...from, width: Math.hypot(dx, dy), transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />
}
