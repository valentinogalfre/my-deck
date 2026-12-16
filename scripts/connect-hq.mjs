import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { exchange, origin } from '../server/hq-auth.mjs'

const verifier = randomBytes(48).toString('base64url')
const state = randomBytes(32).toString('base64url')
let done = false
const server = createServer(async (request, response) => {
  const url = URL.canParse(request.url, redirect) ? new URL(request.url, redirect) : null
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('Content-Type', 'text/plain; charset=utf-8')
  if (done || url?.pathname !== '/callback' || url.searchParams.get('state') !== state ||
    url.searchParams.get('iss') !== origin) {
    response.writeHead(400).end('HQ no autorizó el acceso. Podés cerrar esta pestaña.')
    return
  }
  done = true
  if (url.searchParams.has('error') || !url.searchParams.get('code')) {
    response.writeHead(400).end('Se canceló la conexión con HQ.')
    process.stderr.write('HQ no autorizó el acceso.\n')
    process.exitCode = 1
    server.close()
    return
  }
  try {
    await exchange(client.client_id, {
      grant_type: 'authorization_code', code: url.searchParams.get('code'),
      redirect_uri: redirect, code_verifier: verifier,
    })
    response.end('Deck conectado a HQ en modo de solo lectura. Ya podés cerrar esta pestaña.')
    process.stdout.write('HQ conectado en modo de solo lectura.\n')
  } catch {
    response.writeHead(502).end('No se pudo completar la conexión de solo lectura.')
    process.exitCode = 1
  } finally {
    server.close()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const address = server.address()
if (!address || typeof address === 'string') throw new Error('No hay puerto local')
const redirect = 'http://127.0.0.1:' + address.port + '/callback'
const registration = await fetch(origin + '/oauth/register', {
  method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ client_name: 'galfredev Deck', redirect_uris: [redirect], scope: 'hq:read' }),
  signal: AbortSignal.timeout(10000),
})
if (!registration.ok) throw new Error('Registro de HQ HTTP ' + registration.status)
const client = await registration.json()
if (!client.client_id) throw new Error('Registro de HQ inválido')
const authorize = new URL('/oauth/authorize', origin)
authorize.search = new URLSearchParams({
  client_id: client.client_id, redirect_uri: redirect, response_type: 'code',
  resource: origin + '/api/mcp', scope: 'hq:read', state,
  code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url'),
}).toString()
execFile('open', [authorize.href], error => {
  if (error) {
    process.stderr.write('No se pudo abrir la pantalla de autorización.\n')
    server.close()
    process.exitCode = 1
  }
})
process.stdout.write('Esperando la autorización de HQ en el navegador de la Mac.\n')
setTimeout(() => {
  if (!done) {
    server.close()
    process.exitCode = 1
  }
}, 10 * 60_000).unref()
