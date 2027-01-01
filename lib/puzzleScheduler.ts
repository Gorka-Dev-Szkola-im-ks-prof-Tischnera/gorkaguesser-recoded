/**
 * Keep a daily puzzle in the ground before anybody asks for one.
 *
 * `scripts/generatePuzzle.ts` has always carried a comment telling you to run it
 * from a cron a few minutes before UTC midnight. There was no cron. The only
 * thing that ever ran it was an admin pressing a button, so a day nobody
 * remembered was a day the puzzle page said "dziś bez puzzli".
 *
 * ── Why a child process, not a function call ────────────────────────────────
 * The generator decodes multi-megapixel equirectangular JPEGs through libvips,
 * and `server.ts` deliberately pins that to a single worker with
 * `sharp.concurrency(1)` to keep native memory off the heap of a process that
 * also runs socket.io. `lib/panoramaImage.ts` says in its header that nothing in
 * it may run on a request path. Spawning `npx tsx scripts/generatePuzzle.ts` —
 * exactly what `app/api/admin/puzzle/route.ts` already does — gives the decode
 * its own process, its own libvips and its own RSS, which is then returned to
 * the OS when it exits. There is one way to invoke the generator, not two.
 *
 * ── Why 23:50 UTC ──────────────────────────────────────────────────────────
 * Every daily thing in this app rolls over at 00:00 UTC (`lib/dayUtils.ts`), so
 * that is when tomorrow's puzzle becomes today's. Running ten minutes before
 * means the row is already there the moment the day flips. Note for anyone
 * reading this from Poland: that is 01:50 or 02:50 local, and the puzzle day
 * changes at 01:00/02:00 local, not at local midnight — moving that would mean
 * changing `utcDayKey`, which the shop, chest, quests and streak all share.
 *
 * ── Why --ahead 7 ──────────────────────────────────────────────────────────
 * A week is built every night, so a run that fails, a deploy that eats the
 * window, or a box that was asleep costs nothing. The generator skips a day it
 * has already generated unless `--force`, so re-running is cheap and several
 * replicas racing each other is harmless.
 */

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { prisma } from '@/lib/prisma'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'

const exec = promisify(execFile)

/** How long before UTC midnight to build the next batch. */
const RUN_BEFORE_MIDNIGHT_MS = 10 * 60_000

const DAY_MS = 24 * 60 * 60_000

/** Days to build in each nightly run. */
const DAYS_AHEAD = 7

/** Never schedule closer than this, so a boot at 23:49:59 cannot spin. */
const MIN_DELAY_MS = 30_000

let timer: NodeJS.Timeout | null = null
let running = false
/** The UTC day whose nightly run is done. The run takes seconds, not ten minutes, so without this it would start again every 30 s until midnight. */
let doneFor: string | null = null

/** True when the generator finished without an error. */
async function runGenerator(args: string[]): Promise<boolean> {
  // Serialised on purpose: two concurrent decodes is the memory spike this
  // whole arrangement exists to avoid.
  if (running) {
    console.log('[puzzle-cron] a run is already in flight, skipping')
    return false
  }
  running = true
  const started = Date.now()
  try {
    const { stdout, stderr } = await exec('npx', ['tsx', 'scripts/generatePuzzle.ts', ...args], {
      env: process.env,
      cwd: process.cwd(),
      maxBuffer: 8 * 1024 * 1024,
    })
    const out = [stdout, stderr].filter(Boolean).join('\n').trim()
    console.log(`[puzzle-cron] ${args.join(' ')} finished in ${Date.now() - started}ms${out ? `\n${out}` : ''}`)
    return true
  } catch (err) {
    // A failed generation is an operational problem, not a crash. Log it and
    // let the next scheduled run try again; the admin panel can force one.
    const e = err as { stdout?: string; stderr?: string; message?: string }
    console.error(`[puzzle-cron] ${args.join(' ')} FAILED:`,
      [e.stdout, e.stderr, e.message].filter(Boolean).join('\n').trim())
    return false
  } finally {
    running = false
  }
}

/**
 * Build today's puzzle now if it is missing.
 *
 * A redeploy at nine in the morning must not leave the day empty, and a box
 * that was down through the scheduled window has no other chance to catch up.
 */
async function catchUp(): Promise<void> {
  const date = utcDayKey()
  try {
    const today = await prisma.dailyPuzzle.findUnique({
      where: { date },
      select: { generatedAt: true },
    })
    if (today?.generatedAt) return
    console.log(`[puzzle-cron] ${date} is missing, generating now`)
  } catch (err) {
    console.error('[puzzle-cron] could not check today:', err instanceof Error ? err.message : err)
    return
  }
  await runGenerator([utcDayKey(), '--ahead', String(DAYS_AHEAD)])
}

function scheduleNext(): void {
  const tonight = nextUtcMidnight().getTime() - RUN_BEFORE_MIDNIGHT_MS
  const delay = Math.max(MIN_DELAY_MS, (doneFor === utcDayKey() ? tonight + DAY_MS : tonight) - Date.now())
  // At most a day and ten minutes, so there is no setTimeout 32-bit overflow to guard.
  timer = setTimeout(() => {
    const day = utcDayKey()
    void runGenerator([day, '--ahead', String(DAYS_AHEAD)])
      .then((ok) => {
        if (ok) doneFor = day
      })
      .finally(scheduleNext)
  }, delay)
  timer.unref?.()
  console.log(`[puzzle-cron] next run in ${Math.round(delay / 60_000)} min`)
}

/**
 * Start the scheduler. Idempotent, and a no-op when `PUZZLE_CRON=off` — which
 * is what a second process, a one-off container or a local shell wants.
 */
export function startPuzzleScheduler(): void {
  if (process.env.PUZZLE_CRON === 'off') {
    console.log('[puzzle-cron] disabled by PUZZLE_CRON=off')
    return
  }
  if (timer) return
  void catchUp().finally(scheduleNext)
}

export function stopPuzzleScheduler(): void {
  if (timer) clearTimeout(timer)
  timer = null
}
