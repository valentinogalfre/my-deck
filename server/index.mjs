import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { networkInterfaces } from 'node:os'
import { readSystem } from './system.mjs'
import { collect, railwayCard } from './collect.mjs'

const PORT = Number(process.env.PORT || 4747)
const ROOT = join(import.meta.dirname, '..', 'public')
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
}

let cache = null
let pending = null
let cachedAt = 0
const TTL = 60_000

async function state() {
  const railway = railwayCard()
  if (cache && Date.now() - cachedAt < TTL) {
    if (!railway) return cache
    return { ...cache, ais: [...cache.ais.slice(0, 3), railway] }
  }
  if (!pending) {
    pending = collect()
      .then((value) => {
        cache = value
        cachedAt = Date.now()
        return value
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

function lanAddresses() {
  const found = []
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) found.push(entry.address)
    }
  }
  return found
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost')
  if (url.pathname === '/api/state' || url.pathname === '/api/system') {
    try {
      const body = JSON.stringify(url.pathname === '/api/system' ? await readSystem() : await state())
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      })
      res.end(body)
    } catch {
      res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: 'Lectura no disponible' }))
    }
    return
  }

  const requested = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, '')
  const rel = requested === '' ? 'index.html' : requested
  const path = join(ROOT, rel)
  if (path !== ROOT && !path.startsWith(ROOT + sep)) {
    res.writeHead(403)
    res.end()
    return
  }
  try {
    const file = await readFile(path)
    res.writeHead(200, {
      'content-type': TYPES[extname(path)] || 'application/octet-stream',
      'cache-control': 'no-cache',
    })
    res.end(file)
  } catch {
    res.writeHead(404)
    res.end()
  }
})

const host = process.env.HOST || '0.0.0.0'
server.listen(PORT, host, () => {
  railwayCard()
  const locals = lanAddresses()
  console.log(`deck en http://127.0.0.1:${PORT}`)
  if (host !== '0.0.0.0') return
  for (const ip of locals) console.log(`tablet en http://${ip}:${PORT}`)
})
