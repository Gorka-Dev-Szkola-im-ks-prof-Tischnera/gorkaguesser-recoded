import { createServer } from 'http'
import next from 'next'
import { getSocketIO } from './lib/socket'

const port = parseInt(process.env.PORT ?? '3000', 10)
const dev = process.env.NODE_ENV !== 'production'

const app = next({ dev, port })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res)
  })

  getSocketIO(httpServer)

  httpServer.listen(port, dev ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`> Ready on http://localhost:${port} [${dev ? 'development' : 'production'}]`)
  })
})
