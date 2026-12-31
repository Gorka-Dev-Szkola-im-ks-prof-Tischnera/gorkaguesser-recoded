#!/usr/bin/env node
/**
 * Draws the two floors of the gym building (WF) as layered floor plans, in
 * the same layers, ids and classes straighten-floors.mjs writes for the school.
 *
 * There is no hand drawing to trace for this building. The layout below is
 * typed in metres, read off the two evacuation plans that hang on its walls
 * (ground floor: changing rooms under the hall; upper floor: the hall itself).
 * Fix a number here and run again, rather than editing the SVG.
 *
 *   node scripts/maps/draw-wf.mjs [<outDir>] [--labels]
 *
 * The plans carry no text, like the school ones in the game: colours and the
 * legend do the naming. --labels writes room names into the labels layer.
 *
 * Output: <outDir>/wf2_floor_1.svg (parter) and wf2_floor_2.svg (pietro),
 * default public/maps/clean. Same 2000 x 2000 sheet and the same 25 px per
 * metre as the school, so a guess scores the same in both buildings.
 *
 * The gym is a third of the school's length, so on the sheet it is small.
 * Its lines are drawn lighter by LINE, so that zoomed to fit it reads like a
 * school floor instead of a blob of ink.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const flags = new Set(args.filter(a => a.startsWith('--')))
const [outArg] = args.filter(a => !a.startsWith('--'))
const OUT = outArg ? resolve(outArg) : join(ROOT, 'public/maps/clean')

const PX = 25 // plan pixels per metre, MAP_PIXELS_PER_METER
const ORIGIN = [550, 800] // sheet position of the hall's north-west wall corner
const WALL = 0.26 // wall thickness, metres
const HALF = WALL / 2
const LINE = 0.55 // line weight against the school sheets

const INK = '#141118'
const CREAM = '#fff8ec'
const FILL = {
  korytarz: CREAM,
  klatka: '#f3e6cf',
  pomieszczenie: '#e7dcf7',
  klasa: '#c9a6ff',
  niedostepne: 'url(#fp-hatch-niedostepne)',
  nieistniejace: 'url(#fp-hatch-nieistniejace)',
  wc: 'url(#fp-hatch-wc)',
  wyjscie: 'url(#fp-hatch-wyjscie)',
}

/* ------------------------------------------------------------------ layout
 * Metres. x runs east from the hall's west wall, y runs south from its north
 * wall. Every polygon follows wall centre lines; the walls come from the
 * edges. The hall stands on a 4.60 m column grid, six bays long.
 */
const BAY = 4.6
const HALL = { x: 6 * BAY, y: 17.4 } // 27.6 x 17.4
const EAST = HALL.x + 1.8 // outer wall of the stair strip
const BLOCK = 4 * BAY // west wall of the changing-room block under the hall

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

const FLOORS = [
  {
    floor: 1,
    title: 'parter',
    rooms: [
      // The hall stands on columns here: open air, no room on this level.
      { kind: 'nieistniejace', name: 'Pod salą', pts: rect(0, 0, BLOCK, HALL.y), open: true, label: 'POD SALĄ' },
      { kind: 'pomieszczenie', name: 'Szatnia', pts: rect(BLOCK, 0, 21.8, 6.9), anchor: [20.4, 3.45], label: 'SZATNIA', small: true },
      { kind: 'wc', name: 'Łazienka', pts: rect(21.8, 0, 24.8, 6.9), label: 'ŁAZIENKA', small: true },
      // Under glare on the photo: one room, its inner walls unknown.
      { kind: 'pomieszczenie', name: 'Pomieszczenie', pts: rect(24.8, 0, EAST, 6.9) },
      {
        kind: 'korytarz', name: 'Korytarz', anchor: [26, 9.5],
        pts: [[BLOCK, 6.9], [24.2, 6.9], [24.2, 8.6], [EAST, 8.6], [EAST, 15.5], [HALL.x, 15.5], [HALL.x, 10.4], [22.8, 10.4], [22.8, 8.6], [BLOCK, 8.6]],
      },
      { kind: 'klatka', name: 'Klatka schodowa', pts: rect(24.2, 6.9, EAST, 8.6) },
      {
        kind: 'pomieszczenie', name: 'Szatnia', anchor: [20.6, 9.5], label: 'SZATNIA', small: true,
        pts: [[BLOCK, 8.6], [22.8, 8.6], [22.8, 10.4], [21.8, 10.4], [21.8, HALL.y], [BLOCK, HALL.y]],
      },
      { kind: 'wc', name: 'Natryski', pts: rect(21.8, 10.4, 25.5, 14.4), label: 'NATRYSKI' },
      { kind: 'pomieszczenie', name: 'Pomieszczenie', pts: rect(25.5, 10.4, HALL.x, 14.4) },
      { kind: 'wc', name: 'WC', pts: rect(21.8, 14.4, HALL.x, HALL.y), label: 'WC' },
      { kind: 'niedostepne', name: 'Winda', pts: rect(HALL.x, 15.5, EAST, HALL.y) },
      // Evacuation exits, drawn as mats outside the door.
      { kind: 'wyjscie', name: 'Wyjście', pts: rect(BLOCK - 0.9, 7.2, BLOCK - HALF, 8.3), mat: true },
      { kind: 'wyjscie', name: 'Wyjście', pts: rect(EAST + HALF, 8.9, EAST + 0.9, 10.1), mat: true },
      { kind: 'wyjscie', name: 'Wyjście', pts: rect(EAST + HALF, 0.6, EAST + 0.9, 1.7), mat: true },
    ],
    // One flight up to the half landing, treads across it.
    stairs: [{ box: [24.2, 6.9, HALL.x, 8.6], treads: 'v' }],
    // Openings in walls: [x0, y0, x1, y1] along a wall centre line.
    doors: [
      [24.2, 6.9 + HALF, 24.2, 8.6 - HALF], // corridor into the stairs
      [BLOCK, 7.2, BLOCK, 8.3], [EAST, 8.9, EAST, 10.1], [EAST, 0.6, EAST, 1.7], // the three exits
      [20.4, 6.9, 21.4, 6.9], [21.8, 1.3, 21.8, 2.3], // north changing room, its washroom
      [20.4, 8.6, 21.4, 8.6], [21.8, 16.0, 21.8, 17.0], [22.4, 14.4, 23.4, 14.4], // south changing room, WC, showers
      [HALL.x, 12.9, HALL.x, 13.9], [28.0, 15.5, 29.0, 15.5], // side room, lift
    ],
    windows: [[19.5, HALL.y, 20.7, HALL.y]],
    lockers: [[BLOCK + 0.23, 0.5, BLOCK + 0.75, 6.4], [BLOCK + 0.23, 10.9, BLOCK + 0.75, 16.9], [21.05, 10.9, 21.57, 15.6]],
    columns: [0, 1, 2, 3].flatMap(i => [0, 5.8, 11.6, HALL.y].map(y => [i * BAY, y])),
  },
  {
    floor: 2,
    title: 'pietro',
    rooms: [
      { kind: 'klasa', name: 'Sala gimnastyczna', pts: rect(0, 0, HALL.x, HALL.y), label: 'SALA' },
      { kind: 'klatka', name: 'Klatka schodowa', pts: rect(HALL.x, 0, EAST, 15.5) },
      { kind: 'niedostepne', name: 'Winda', pts: rect(HALL.x, 15.5, EAST, HALL.y) },
      // Equipment store behind the wall-bar wall: a long sliver under the sloped north wall.
      { kind: 'pomieszczenie', name: 'Magazyn sprzętu', pts: [[2.5, 0], [7.3, -1.6], [23.2, 0]], anchor: [9, -0.62], label: 'MAGAZYN' },
      { kind: 'pomieszczenie', name: 'Pomieszczenie', pts: [[0, 7.7], [-1.3, 11.9], [0, 12.7]] },
      // The bridge to the school.
      { kind: 'korytarz', name: 'Łącznik', pts: [[EAST, 12.4], [35.2, 11.5], [35.2, 13.0], [EAST, 14.2]] },
      { kind: 'wyjscie', name: 'Do szkoły', pts: rect(35.2 + HALF, 11.5 + HALF, 36.3, 13.0 - HALF), mat: true },
    ],
    // Two flights run down along the strip to a half landing in the middle.
    stairs: [{ box: [HALL.x, 3.4, EAST, 7.1], treads: 'h' }, { box: [HALL.x, 8.5, EAST, 12.6], treads: 'h' }],
    doors: [
      [HALL.x, 2.1, HALL.x, 3.2], [HALL.x, 12.8, HALL.x, 13.9], // hall onto both landings
      [EAST, 12.4 + HALF, EAST, 14.2 - HALF], [35.2, 11.5 + HALF, 35.2, 13.0 - HALF], // both ends of the bridge
      [28.0, 15.5, 29.0, 15.5], // lift
    ],
    // The south wall is glazed bay by bay.
    windows: [0, 1, 2, 3, 4, 5].map(i => [i * BAY + 0.7, HALL.y, (i + 1) * BAY - 0.7, HALL.y]),
    lockers: [],
    columns: [],
    // Painted court, drawn as a symbol: centred, with a halfway line and a centre circle.
    court: { box: [2.3, 2.7, HALL.x - 2.3, HALL.y - 2.7], circle: 1.8 },
  },
]

/* ---------------------------------------------------------------- geometry */
const r1 = v => Math.round(v * 10) / 10
const sx = x => r1(ORIGIN[0] + x * PX)
const sy = y => r1(ORIGIN[1] + y * PX)
const area = pts => pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1] }, 0) / 2

/** Moves every edge of a simple polygon inward by d metres (outward when d is negative). */
function inset(pts, d) {
  const n = pts.length
  const turn = Math.sign(area(pts))
  const lines = pts.map((p, i) => {
    const q = pts[(i + 1) % n]
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const len = Math.hypot(dx, dy)
    return { x: p[0] - (dy / len) * turn * d, y: p[1] + (dx / len) * turn * d, dx, dy }
  })
  return pts.map((_, i) => {
    const a = lines[(i - 1 + n) % n]
    const b = lines[i]
    const cross = a.dx * b.dy - a.dy * b.dx
    if (Math.abs(cross) < 1e-9) return [b.x, b.y]
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / cross
    return [a.x + a.dx * t, a.y + a.dy * t]
  })
}

/** A wall or an opening: the rectangle around a centre line, clockwise. */
function slab([x0, y0, x1, y1], width, cap) {
  const len = Math.hypot(x1 - x0, y1 - y0)
  const ux = (x1 - x0) / len
  const uy = (y1 - y0) / len
  const h = width / 2
  const a = [x0 - ux * cap, y0 - uy * cap]
  const b = [x1 + ux * cap, y1 + uy * cap]
  return [[a[0] - uy * h, a[1] + ux * h], [b[0] - uy * h, b[1] + ux * h], [b[0] + uy * h, b[1] - ux * h], [a[0] + uy * h, a[1] - ux * h]]
}

const clockwise = pts => (area(pts) < 0 ? pts.slice().reverse() : pts)
const ring = pts => 'M' + pts.map(p => sx(p[0]) + ' ' + sy(p[1])).join('L') + 'Z'
const points = pts => pts.map(p => sx(p[0]) + ',' + sy(p[1])).join(' ')
const centre = pts => { const xs = pts.map(p => p[0]); const ys = pts.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] }
const n1 = v => r1(v * LINE)

/* ------------------------------------------------------------------- write */
function draw(f) {
  const id = k => `wf${f.floor}-r${String(k + 1).padStart(2, '0')}`
  const rooms = f.rooms.map((r, k) => ({ ...r, id: id(k), face: r.mat ? r.pts : inset(r.pts, HALF), at: r.anchor ?? centre(r.pts) }))
  const walled = rooms.filter(r => !r.open && !r.mat)

  // The sticker is everything the building covers; the base is what has walls.
  const outline = list => list.map(r => ring(clockwise(inset(r.pts, r.mat ? -0.05 : -HALF)))).join('')
  const sticker = outline(rooms)
  const base = outline(walled)

  const walls = walled.flatMap(r => r.pts.map((p, i) => [...p, ...r.pts[(i + 1) % r.pts.length]]))
  const wallPath = walls.map(w => ring(slab(w, WALL, HALF))).join('')
  const doorPath = f.doors.map(d => ring(slab(d, WALL + 0.06, 0))).join('')
  const winPath = f.windows.map(w => ring(slab(w, WALL + 0.1, 0))).join('')
  const barPath = f.windows.map(w => ring(slab(w, 0.07, 0))).join('')
  const lockPath = f.lockers.map(b => ring(rect(...b))).join('')
  const colPath = f.columns.map(([x, y]) => ring(rect(x - 0.28, y - 0.28, x + 0.28, y + 0.28))).join('')

  const all = rooms.flatMap(r => inset(r.pts, r.mat ? 0 : -HALF))
  const bounds = [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))]

  const hatch = (kind, bg, ink) => `<pattern id="fp-hatch-${kind}" class="fp-hatch fp-hatch--${kind}" width="${n1(26)}" height="${n1(26)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect class="fp-hatch-bg" width="${n1(26)}" height="${n1(26)}" fill="${bg}"/><rect class="fp-hatch-ink" width="${n1(9)}" height="${n1(26)}" fill="${ink}"/></pattern>`
  const L = []
  L.push('<?xml version="1.0" encoding="UTF-8"?>')
  L.push(`<!-- Gorka Guesser floor plan WF-${f.floor} (sala gimnastyczna, ${f.title}). Generated by scripts/maps/draw-wf.mjs from the layout typed in that file, which was read off the building's evacuation plans. Edit the numbers there and re-run, rather than editing this file. Same 2000 x 2000 sheet and 25 px per metre as the school. -->`)
  L.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 2000" width="2000" height="2000" data-building="WF-2" data-floor="${f.floor}" data-bounds="${Math.floor(sx(bounds[0]))} ${Math.floor(sy(bounds[1]))} ${Math.ceil(sx(bounds[2]))} ${Math.ceil(sy(bounds[3]))}">`)
  L.push('<defs>')
  L.push(hatch('niedostepne', '#ffe3cf', '#ff6b1a'))
  L.push(hatch('nieistniejace', '#dcd5e6', '#8d83a0'))
  L.push(hatch('wc', '#ffd3e8', '#ff3d9a'))
  L.push(hatch('wyjscie', '#e3f7b8', '#6fae12'))
  L.push(`<pattern id="fp-treads-v" class="fp-treads" width="${n1(13)}" height="${n1(13)}" patternUnits="userSpaceOnUse"><rect width="${n1(13)}" height="${n1(13)}" fill="#f3e6cf"/><rect width="${n1(3)}" height="${n1(13)}" fill="${INK}"/></pattern>`)
  L.push(`<pattern id="fp-treads-h" class="fp-treads" width="${n1(13)}" height="${n1(13)}" patternUnits="userSpaceOnUse"><rect width="${n1(13)}" height="${n1(13)}" fill="#f3e6cf"/><rect width="${n1(13)}" height="${n1(3)}" fill="${INK}"/></pattern>`)
  L.push(`<pattern id="fp-grid-szafki" class="fp-grid" width="${n1(15)}" height="${n1(15)}" patternUnits="userSpaceOnUse"><rect width="${n1(15)}" height="${n1(15)}" fill="#8fe6f5"/><path d="M0 0H${n1(15)}M0 0V${n1(15)}" stroke="${INK}" stroke-width="${n1(2.4)}" fill="none"/></pattern>`)
  L.push('</defs>')
  L.push('<g id="sticker" class="fp-sticker" stroke-linejoin="round">')
  L.push(`<path class="fp-shadow" transform="translate(${n1(12)} ${n1(14)})" fill="#12052b" stroke="#12052b" stroke-width="${n1(40)}" opacity="0.6" d="${sticker}"/>`)
  L.push(`<path class="fp-halo" fill="${CREAM}" stroke="${CREAM}" stroke-width="${n1(40)}" d="${sticker}"/>`)
  L.push('</g>')
  L.push(`<g id="base"><path class="fp-base" fill="${INK}" stroke="${INK}" stroke-width="${n1(3)}" stroke-linejoin="miter" stroke-miterlimit="2" d="${base}"/></g>`)
  L.push('<g id="rooms">')
  for (const r of rooms) {
    const edge = r.kind === 'korytarz'
      ? `stroke="${CREAM}" stroke-width="${n1(5)}"`
      : r.open
        ? `fill-opacity="0.45" stroke="#8d83a0" stroke-width="${n1(5)}" stroke-dasharray="${n1(18)} ${n1(12)}"`
        : `stroke="${INK}" stroke-width="${n1(5)}" stroke-linejoin="miter" stroke-miterlimit="2"`
    L.push(`<polygon id="${r.id}" class="fp-room fp-room--${r.kind}" data-kind="${r.kind}" data-name="${r.name}" data-anchor="${Math.round(sx(r.at[0]))} ${Math.round(sy(r.at[1]))}" fill="${FILL[r.kind]}" ${edge} points="${points(r.face)}"/>`)
  }
  L.push('</g>')
  L.push('<g id="fixtures">')
  if (f.court) {
    const [x0, y0, x1, y1] = f.court.box
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2
    const rad = r1(f.court.circle * PX)
    L.push(`<path class="fp-court" data-name="Boisko" fill="none" stroke="${CREAM}" stroke-width="${n1(5)}" stroke-linejoin="round" d="${ring(rect(x0, y0, x1, y1))}M${sx(mx)} ${sy(y0)}L${sx(mx)} ${sy(y1)}M${sx(mx) - rad} ${sy(my)}a${rad} ${rad} 0 1 0 ${2 * rad} 0a${rad} ${rad} 0 1 0 ${-2 * rad} 0Z"/>`)
  }
  if (colPath) L.push(`<path class="fp-column" data-name="Słupy" fill="${INK}" d="${colPath}"/>`)
  if (lockPath) L.push(`<path class="fp-lockers" data-kind="szafki" data-name="Szafki" fill="url(#fp-grid-szafki)" stroke="${INK}" stroke-width="${n1(4)}" d="${lockPath}"/>`)
  L.push('</g>')
  L.push('<g id="stairs">')
  for (const dir of ['v', 'h']) {
    const d = f.stairs.filter(s => s.treads === dir).map(s => ring(inset(rect(...s.box), HALF))).join('')
    if (d) L.push(`<path class="fp-stairs fp-stairs--${dir}" fill="url(#fp-treads-${dir})" stroke="${INK}" stroke-width="${n1(4)}" d="${d}"/>`)
  }
  L.push('</g>')
  L.push('<g id="walls">')
  L.push(`<path class="fp-wall" fill="${INK}" fill-rule="nonzero" d="${wallPath}"/>`)
  if (winPath) {
    L.push(`<path class="fp-window" fill="${CREAM}" stroke="${INK}" stroke-width="${n1(3)}" d="${winPath}"/>`)
    L.push(`<path class="fp-window-bar" fill="${INK}" d="${barPath}"/>`)
  }
  L.push('</g>')
  // Openings sit over the walls they cut.
  L.push(`<g id="doors"><path class="fp-door" fill="${CREAM}" d="${doorPath}"/></g>`)
  L.push(`<g id="labels" font-family="sans-serif" font-size="${n1(26)}" font-weight="700" text-anchor="middle" fill="${INK}">`)
  if (flags.has('--labels')) {
    for (const r of rooms.filter(r => r.label)) L.push(`<text class="fp-label" data-room="${r.id}" x="${Math.round(sx(r.at[0]))}" y="${Math.round(sy(r.at[1]) + n1(r.small ? 7 : 9))}"${r.small ? ` font-size="${n1(20)}"` : ''}>${r.label}</text>`)
  }
  L.push('</g>')
  L.push('</svg>')
  return { svg: L.join('\n') + '\n', rooms: rooms.length, bounds }
}

mkdirSync(OUT, { recursive: true })
for (const f of FLOORS) {
  const { svg, rooms } = draw(f)
  const file = join(OUT, `wf2_floor_${f.floor}.svg`)
  writeFileSync(file, svg)
  console.log(`WF-${f.floor} (${f.title}): ${rooms} rooms, ${f.doors.length} openings -> ${file}`)
}
