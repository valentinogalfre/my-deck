import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from '../public/connection.js'

const assistants = ['claude', 'codex', 'grok', 'cursor'].map(id => ({ id, name: id, meters: [] }))

test('the tablet requests both readings without AbortSignal.timeout', async (t) => {
  t.mock.method(AbortSignal, 'timeout', () => { throw new Error('unsupported') })
  const payload = { ais: assistants, hq: {}, updatedAt: new Date().toISOString(), uptime: 1 }
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    assert.ok(options.signal instanceof AbortSignal)
    return Response.json(payload)
  })
  for (const path of ['state', 'system']) assert.deepEqual(await read(path, 1000), payload)
})

test('a stalled request releases its slot by aborting the fetch', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason))
  }))
  await assert.rejects(read('state', 5), { name: 'AbortError' })
})

test('a partial state response cannot replace good readings', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ais: [{}], hq: {}, updatedAt: new Date().toISOString() }))
  await assert.rejects(read('state', 1000), /Respuesta inválida/)
})

test('a broken meter cannot take down the four assistant cards', async (t) => {
  const ais = structuredClone(assistants)
  ais[1].meters.push(null)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ais, hq: {}, updatedAt: new Date().toISOString() }))
  await assert.rejects(read('state', 1000), /Respuesta inválida/)
})

test('Railway can take the fourth slot without invalidating the tablet connection', async t => {
  const ais = [...assistants.slice(0, 3), { id: 'railway', name: 'Railway', meters: [] }]
  const state = { ais, hq: {}, updatedAt: new Date().toISOString() }
  t.mock.method(globalThis, 'fetch', async () => Response.json(state))
  assert.deepEqual(await read('state', 1000), state)
  ais.pop()
  await assert.rejects(read('state', 1000), /Respuesta inválida/)
})

test('the tablet accepts a separate unmetered Railway workspace and rejects malformed thresholds', async t => {
  const secondary = { id: 'railway', name: 'Railway', spent: 5, meters: [] }
  const primary = {
    id: 'railway', name: 'Railway', spent: 50, soft: 60, hard: 150,
    meters: [{ label: 'Alerta', percent: 83.3 }], others: [secondary],
  }
  const state = { ais: [...assistants.slice(0, 3), primary], hq: {}, updatedAt: new Date().toISOString() }
  t.mock.method(globalThis, 'fetch', async () => Response.json(state))
  assert.deepEqual(await read('state', 1000), state)
  secondary.meters.push({ label: 'Tope', percent: 50 })
  await assert.rejects(read('state', 1000), /Respuesta inválida/)
})
