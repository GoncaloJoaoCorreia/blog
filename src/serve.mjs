import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { dirname, extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const port = Number(process.env.PORT || 4173)

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.xml': 'application/rss+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(req.url.split('?')[0])
    let filePath = normalize(join(dist, urlPath))
    if (filePath !== dist && !filePath.startsWith(dist + sep)) {
      res.writeHead(403).end('forbidden')
      return
    }
    const info = await stat(filePath).catch(() => null)
    if (info?.isDirectory()) {
      filePath = join(filePath, 'index.html')
    }
    try {
      const data = await readFile(filePath)
      res.writeHead(200, { 'content-type': mimeTypes[extname(filePath)] || 'application/octet-stream' })
      res.end(data)
    } catch {
      const notFound = await readFile(join(dist, '404.html')).catch(() => null)
      if (notFound) {
        res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' })
        res.end(notFound)
      } else {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('not found')
      }
    }
  } catch {
    res.writeHead(400).end('bad request')
  }
}).listen(port, () => {
  console.log(`serving ${dist} at http://localhost:${port}`)
})
