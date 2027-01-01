# Floor plans

All plans are drawn with a ruler from the hand drawings, in the look of the
design: ink walls, paper corridors, lilac classrooms, hatches for what is closed.
A guess at (x, y) of the 2000 x 2000 sheet means the same place on every version
of a plan, and 25 plan pixels are one metre. Never move the coordinates: every
panorama and every old game is stored in them.

| File | Use |
|---|---|
| `scripts/maps/drawings/gg_floor_1..5.png` | the hand drawings everything is traced from |
| `public/maps/svg/*.svg` | the traces (`scripts/maps/trace-floors.mjs`) |
| `public/maps/clean/gg_floor_1..5.svg` | the school, P1 to P5, straightened from the traces by `scripts/maps/straighten-floors.mjs`. Same layers, ids, classes and `data-*` |
| `public/maps/clean/wf2_floor_1..2.svg` | the gym, drawn from the evacuation plans by `scripts/maps/draw-wf.mjs`. No text on them, on purpose |
| `public/maps/gg_floor_1..5.png`, `wf2_floor_1..2.png` | the same plans as pictures, for places that cannot show the SVG |
| `lib/floorPlanMeta.generated.ts`, `lib/floorPlanData.generated.ts` | rooms and walls as data, made by `scripts/maps/build-floor-data.mjs` from `public/maps/clean` |

The plans carry their colours as SVG attributes. `components/map/floorPlan.css`
only overrides them for "mocniejszy kontrast". The gym is `WF-2` in the
code, the school `WF-1`; `DISABLED_BUILDINGS` switches one off everywhere.

## Zoom

The same rules wherever a plan shows: wheel, drag, two fingers, double tap, plus
and minus.

- The plan zooms towards the finger or the cursor, and the spot under it stays there.
- Pins keep their size while the plan grows.
- Past the limits the pinch turns to rubber and springs back.
- After a result the view closes in on the real spot with your pin still in sight.
- The zoom is kept when the floor changes.
- `+`, `-` and `0` on a keyboard.
