import { createServer } from 'http'
import next from 'next'
import sharp from 'sharp'
import { getSocketIO } from './lib/socket'
import { startPuzzleScheduler } from './lib/puzzleScheduler'

// Tame sharp/libvips native memory. The default 50 MB operation cache lives in
// off-heap RSS and never shrinks once filled, and default concurrency = CPU
// cores lets several large image decodes allocate big native buffers at once —
// both show up as RAM that climbs and never returns to baseline.
sharp.cache(false)
sharp.concurrency(1)

const port = parseInt(process.env.PORT ?? '3000', 10)
const dev = process.env.NODE_ENV !== 'production'

const app = next({ dev, port })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res)
  })

  getSocketIO(httpServer)

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`> Ready on http://localhost:${port} [${dev ? 'development' : 'production'}]`)
    // Builds the daily jigsaw a week ahead, in a child process so the decode
    // never lands on the single libvips worker pinned above.
    startPuzzleScheduler()
  })
})
