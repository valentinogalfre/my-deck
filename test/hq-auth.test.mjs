import test from 'node:test'
import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('concurrent HQ readers rotate a grant once and keep the session private', async t => {
  const home = await mkdtemp(join(tmpdir(), 'deck-hq-'))
  const previous = process.env.HOME
  t.after(async () => {
    process.env.HOME = previous
    await rm(home, { recursive: true, force: true })
  })
  process.env.HOME = home
  const directory = join(home, '.config', 'my-deck')
  await mkdir(directory, { recursive: true })
  const path = join(directory, 'hq-session.json')
  await writeFile(path, JSON.stringify({ expires: 0, clientId: 'fixture', refresh: 'fixture' }))
  await chmod(path, 0o600)
  const { hqToken } = await import('../server/hq-auth.mjs')
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests++
    assert.equal(options.body.get('grant_type'), 'refresh_token')
    return Response.json({ scope: 'hq:read', access_token: 'fixture', refresh_token: 'updated', expires_in: 3600 })
  })
  const results = await Promise.all([hqToken(), hqToken()])
  assert.ok(results.every(value => value === 'fixture'))
  assert.equal(requests, 1)
  assert.equal((await stat(path)).mode & 0o777, 0o600)
})
