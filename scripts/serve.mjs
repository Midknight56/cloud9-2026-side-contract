import { createServer } from 'node:http'
import { open, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))
const host = '127.0.0.1'
const port = Number(process.argv[2] ?? 4173)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Provide a port from 1 to 65535.')
try {
  await stat(resolve(root, 'index.html'))
} catch {
  throw new Error('Build the app first with npm run build.')
}

const type = {
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://' + host).pathname)
    const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname))
    if (!path.startsWith(root + sep) || !type[extname(path)]) {
      response.writeHead(404).end()
      return
    }
    const file = await open(path, 'r')
    const info = await file.stat()
    if (!info.isFile()) {
      await file.close()
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, {
      'Content-Type': type[extname(path)],
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    })
    if (request.method === 'HEAD') {
      await file.close()
      response.end()
      return
    }
    const body = file.createReadStream()
    response.on('close', () => body.destroy())
    body.on('error', () => response.destroy())
    body.pipe(response)
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : 404).end()
  }
})
// A parent running the portable release check owns this pipe and closes it on exit.
if (process.env.SIDE_CONTRACT_STOP_ON_EOF === '1') {
  process.stdin.resume()
  process.stdin.once('end', () => {
    server.close()
    server.closeAllConnections()
  })
}
server.listen(port, host, () => process.stdout.write('Side Contract at http://' + host + ':' + port + '/\n'))
