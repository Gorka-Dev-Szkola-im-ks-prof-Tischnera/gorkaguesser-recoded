#!/usr/bin/env node
/**
 * Room names for the vector floor plans, from the areas admins drew in
 * /admin/lern-map (the MapArea table: "Sala 12", "Sekretariat", "Biblioteka").
 *
 *   set -a; . ./.env.local; set +a
 *   node scripts/maps/names-from-areas.mjs              # every area
 *   node scripts/maps/names-from-areas.mjs --published  # published areas only
 *   node scripts/maps/names-from-areas.mjs --json areas.json   # from an export
 *   node scripts/maps/names-from-areas.mjs --dry-run    # print, write nothing
 *
 * then re-run trace-floors.mjs and build-floor-data.mjs.
 *
 * The drawings themselves carry no names, so this is where real names come
 * from. Each WF-1 area whose centre lies inside a traced room names that room:
 * the script writes a `rooms` entry into scripts/maps/overrides.json, keyed by
 * the room id, with the area's centre as `at` (which is what the trace matches
 * on, so the name survives a re-trace that renumbers ids). The trace then puts
 * it in data-name, sets data-named="1" and adds a label, and the build step
 * carries it into lib/floorPlanMeta.generated.ts.
 *
 * When several areas fall in one room, the smallest footprint wins (the same
 * rule lib/mapAreas.ts uses), and published areas beat unpublished ones.
 * Entries written by hand (no "source") are never touched; entries a previous
 * run wrote ("source": "MapArea #id") are replaced.
 *
 * `--json` reads an array of { id, floor, x, y, name, shape, radius, width,
 * height, isPublished } (a `SELECT ... FROM "MapArea"` exported as JSON).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const OVERRIDES_PATH = join(ROOT, 'scripts/maps/overrides.json')
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const publishedOnly = args.includes('--published')
const jsonAt = args.indexOf('--json')

async function loadAreas() {
  if (jsonAt >= 0) return JSON.parse(readFileSync(args[jsonAt + 1], 'utf8'))
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set (load .env.local, or pass --json <file>)')
  const { Client } = createRequire(join(ROOT, 'package.json'))('pg')
  const client = new Client({ connectionString: url })
  await client.connect()
  try {
    const { rows } = await client.query(
      `SELECT id, floor, x, y, name, shape, radius, width, height, "isPublished"
         FROM "MapArea" WHERE building = 'WF-1' ORDER BY id`,
    )
    return rows
  } finally {
    await client.end()
  }
}

function footprint(a) {
  if (a.shape === 'rect') return a.width * a.height
  if (a.shape === 'pin') return 0
  return Math.PI * a.radius * a.radius
}

function pointInRing(pt, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function roomsOf(floor) {
  const svg = readFileSync(join(ROOT, `public/maps/svg/gg_floor_${floor}.svg`), 'utf8')
  const layer = svg.match(/<g id="rooms">([\s\S]*?)<\/g>/)?.[1] ?? ''
  return [...layer.matchAll(/<polygon\b[^>]*>/g)].map(([tag]) => ({
    id: tag.match(/\sid="([^"]+)"/)[1],
    kind: tag.match(/\sdata-kind="([^"]+)"/)[1],
    ring: tag.match(/\spoints="([^"]+)"/)[1].trim().split(/\s+/).map((p) => p.split(',').map(Number)),
  }))
}

const areas = (await loadAreas())
  .map((a) => ({ ...a, floor: Number(a.floor), x: Number(a.x), y: Number(a.y), name: String(a.name ?? '').trim() }))
  .filter((a) => a.name && (!publishedOnly || a.isPublished))

const overrides = JSON.parse(readFileSync(OVERRIDES_PATH, 'utf8'))
let named = 0
const unplaced = []
for (const floor of [1, 2, 3, 4, 5]) {
  const rooms = roomsOf(floor)
  const best = new Map()
  for (const a of areas.filter((x) => x.floor === floor)) {
    const room = rooms.find((r) => pointInRing([a.x, a.y], r.ring))
    if (!room) { unplaced.push(a); continue }
    const prev = best.get(room.id)
    const better = !prev
      || (a.isPublished && !prev.isPublished)
      || (a.isPublished === prev.isPublished && footprint(a) < footprint(prev))
    if (better) best.set(room.id, a)
  }
  const fl = (overrides.floors[String(floor)] ??= {})
  const kept = Object.fromEntries(Object.entries(fl.rooms ?? {}).filter(([, v]) => !String(v.source ?? '').startsWith('MapArea')))
  const handNamed = new Set(Object.keys(kept))
  for (const [id, a] of [...best.entries()].sort(([x], [y]) => x.localeCompare(y))) {
    if (handNamed.has(id)) continue
    kept[id] = { at: [Math.round(a.x), Math.round(a.y)], name: a.name, source: `MapArea #${a.id}` }
    named++
    console.log(`P${floor} ${id} (${rooms.find((r) => r.id === id).kind}) <- "${a.name}" (MapArea #${a.id})`)
  }
  if (Object.keys(kept).length) fl.rooms = kept
  else delete fl.rooms
}
for (const a of unplaced) console.warn(`skipped MapArea #${a.id} "${a.name}": P${a.floor} (${Math.round(a.x)}, ${Math.round(a.y)}) is not inside a traced room`)
console.log(`${named} room(s) named from ${areas.length} area(s)${dryRun ? ' (dry run, nothing written)' : ''}`)
if (!dryRun) writeFileSync(OVERRIDES_PATH, JSON.stringify(overrides, null, 2) + '\n')
