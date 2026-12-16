import { mkdir, readFile, rename, rmdir, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export const origin = 'https://hq.galfredev.com'
const config = join(homedir(), '.config', 'my-deck')
const session = join(config, 'hq-session.json')
const lock = session + '.lock'

export async function exchange(clientId, params) {
  const response = await fetch(origin + '/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({ ...params, client_id: clientId, resource: origin + '/api/mcp' }),
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  })
  if (!response.ok) throw new Error('HQ OAuth HTTP ' + response.status)
  const data = await response.json()
  if (data.scope !== 'hq:read' || !data.access_token || !data.refresh_token || !(data.expires_in > 0)) {
    throw new Error('Se necesita una conexión de solo lectura.')
  }
  const value = { clientId, access: data.access_token, refresh: data.refresh_token, expires: Date.now() + data.expires_in * 1000 }
  await mkdir(config, { recursive: true, mode: 0o700 })
  const tmp = session + '.' + process.pid
  await writeFile(tmp, JSON.stringify(value), { mode: 0o600, flag: 'wx' })
  await rename(tmp, session)
  return value.access
}

export async function hqToken() {
  const saved = await readFile(session, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })
  if (saved) {
    const current = JSON.parse(saved)
    if (current.expires > Date.now() + 90000) return current.access
    // Refresh tokens rotate on use. A second Deck process must not reuse one.
    try {
      await mkdir(lock, { mode: 0o700 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      const info = await stat(lock).catch(() => null)
      if (info && Date.now() - info.mtimeMs > 30000) await rmdir(lock)
      for (let i = 0; i < 20; i++) {
        await delay(100)
        const updated = JSON.parse(await readFile(session, 'utf8'))
        if (updated.expires > Date.now() + 90000) return updated.access
      }
      throw new Error('HQ refresh pending')
    }
    try {
      const latest = JSON.parse(await readFile(session, 'utf8'))
      if (latest.expires > Date.now() + 90000) return latest.access
      return await exchange(latest.clientId, { grant_type: 'refresh_token', refresh_token: latest.refresh })
    } finally {
      await rmdir(lock)
    }
  }
  if (process.env.HQ_TOKEN) return process.env.HQ_TOKEN.trim()
  const token = await readFile(join(config, 'hq-token'), 'utf8').catch(() => null)
  return token?.trim() || null
}
