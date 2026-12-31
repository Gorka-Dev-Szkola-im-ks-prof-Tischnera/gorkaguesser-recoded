import { createServer } from 'http'
import next from 'next'
import sharp from 'sharp'
import { hangCurtain } from './lib/curtain'
import { getSocketIO, drainSockets } from './lib/socket'
import { closeFinishedMonths } from './lib/monthly'
import { startPuzzleScheduler } from './lib/puzzleScheduler'
import { currentSeasonSafe } from './lib/season'
import { warmExploreVariants } from './app/api/lern-map/_lib/warmVariants'

// Tame sharp/libvips native memory. The default 50 MB operation cache lives in
// off-heap RSS and never shrinks once filled, and default concurrency = CPU
// cores lets several large image decodes allocate big native buffers at once:
// both show up as RAM that climbs and never returns to baseline.
sharp.cache(false)
sharp.concurrency(1)

const port = parseInt(process.env.PORT ?? '3000', 10)
const dev = process.env.NODE_ENV !== 'production'

/*
 * How long a deploy may wait for running versus matches to finish. Railway
 * sends SIGTERM and kills the process `drainingSeconds` later (railway.json),
 * which is set a little above this. In development the watcher restarts on
 * every save, so there is nothing to wait for.
 */
const DRAIN_MS = dev ? 0 : Math.max(0, Number(process.env.SHUTDOWN_DRAIN_MS ?? 60_000) || 0)

/** How often to look whether a season or a month has ended. */
const CALENDAR_MS = 10 * 60_000

/**
 * A new season puts everybody back to level 1 and a finished month gets its
 * winner on the first visit that needs it (lib/seasonRoll.ts, lib/monthly.ts).
 * This is for the night nobody comes. A failure waits for the next round.
 */
async function turnTheCalendar(): Promise<void> {
  await currentSeasonSafe()
  await closeFinishedMonths().catch((e) => console.error('[month]', e instanceof Error ? e.message : e))
}

const app = next({ dev, port })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  // Before LAUNCH_AT everybody gets the countdown, after it the game.
  const curtain = hangCurtain()
  const httpServer = createServer((req, res) => {
    if (!curtain(req, res)) handle(req, res)
  })

  getSocketIO(httpServer)

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`> Ready on http://localhost:${port} [${dev ? 'development' : 'production'}]`)
    // Builds the daily jigsaw a week ahead, in a child process so the decode
    // never lands on the single libvips worker pinned above.
    startPuzzleScheduler()
    void turnTheCalendar()
    setInterval(turnTheCalendar, CALENDAR_MS).unref()
    // The 640 and 2048 copies of every Eksploruj 360: a deploy empties the
    // temp directory they live in, and a phone should not wait for them (or
    // get no smaller fallback) on the first visit. Off with PANO_WARM_EXPLORE=off.
    if (!dev && process.env.PANO_WARM_EXPLORE !== 'off') {
      setTimeout(() => {
        warmExploreVariants()
          .then(({ made, skipped }) => console.log(`> Eksploruj copies: ${made} ready, ${skipped} skipped`))
          .catch((e) => console.error('[warm explore] failed', e))
      }, 20_000).unref()
    }
  })

  /*
   * Graceful shutdown. All versus state lives in this process, so a restart
   * used to end every match mid-round without a word. Now: warn the clients
   * (`server_restarting`, shown as a toast), refuse new rooms, let running
   * matches finish for up to DRAIN_MS, then close.
   */
  let shuttingDown = false
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return
    shuttingDown = true
    console.log(`> ${signal}: draining versus matches for up to ${Math.round(DRAIN_MS / 1000)} s`)
    drainSockets(DRAIN_MS)
      .catch((e) => console.error('[shutdown] drain failed', e))
      .finally(() => {
        httpServer.close()
        process.exit(0)
      })
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
})
