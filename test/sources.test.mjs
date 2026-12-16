import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm, mkdir, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fetchCursorQuota, readCodex, readGrok, recentJsonl } from '../server/collect.mjs'

async function temporaryDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'deck-test-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  return directory
}

test('Grok keeps the measured quota when optional plan settings time out', async (t) => {
  const original = process.env.GROK_HOME
  t.after(() => {
    if (original == null) delete process.env.GROK_HOME
    else process.env.GROK_HOME = original
  })
  const directory = await temporaryDirectory(t)
  process.env.GROK_HOME = directory
  await writeFile(join(directory, 'auth.json'), JSON.stringify({ test: { key: '' } }))
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/settings')) throw new Error('timeout')
    return Response.json({ creditUsagePercent: 42 })
  })
  const result = await readGrok()
  assert.equal(result.meters[0].percent, 42)
  assert.equal(result.plan, null)
})

test('Codex selects the newest modified rollout across folders, ignoring unrelated JSONL files', async (t) => {
  const directory = await temporaryDirectory(t)
  const recent = join(directory, 'later', 'rollout-recent.jsonl')
  await mkdir(join(directory, 'later'))
  const event = (used) => JSON.stringify({ payload: { rate_limits: { primary: { used_percent: used } } } })
  for (let i = 0; i < 42; i++) {
    const file = join(directory, 'rollout-' + i + '.jsonl')
    await writeFile(file, event(50))
    await utimes(file, 1, 1)
  }
  await writeFile(recent, event(1))
  await writeFile(join(directory, 'ignored.jsonl'), event(99))
  const files = await recentJsonl(directory, 5, 'rollout-')
  assert.equal(files.length, 6)
  assert.equal(files[0].path, recent)
  const result = await readCodex(files)
  assert.equal(result.meters[0].percent, 1)
})

test('Cursor still tries the summary endpoint when the first source times out', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === 'primary') throw new DOMException('Timeout', 'TimeoutError')
    return Response.json({ individualUsage: { plan: { autoPercentUsed: 42 } } })
  })
  const quota = await fetchCursorQuota([{ url: 'primary' }, { url: 'summary' }], null)
  assert.equal(quota.meters[0].percent, 42)
  assert.equal(quota.detail, null)
})
