import test from 'node:test'
import assert from 'node:assert/strict'
import { cachedReading, parseHq, parseRailway } from '../server/collect.mjs'

test('Railway compares actual compute usage with the alert and hard cap separately', () => {
  const end = '2030-01-02T00:00:00Z'
  const card = parseRailway({
    billingPeriod: { end }, currentUsageDollars: 55.43, estimatedBillDollars: 65,
    usageLimit: { softLimit: 60, hardLimit: 150 }, workspace: { name: 'private' },
  })
  assert.deepEqual(card.meters.map(m => [m.label, m.percent, m.resetsAt]), [
    ['Alerta', 92.4, Date.parse(end)], ['Tope', 37, Date.parse(end)],
  ])
  assert.equal(card.forecast, 65)
  assert.equal(card.spent, 55.43)
  assert.ok(!('workspace' in card))
})

test('a crossed Railway alert leaves the actual remaining service allowance visible', () => {
  const usage = { currentUsageDollars: 80, usageLimit: { softLimit: 50, hardLimit: 200 } }
  assert.deepEqual(parseRailway(usage).meters.map(m => m.percent), [100, 40])
  assert.deepEqual(parseRailway({ ...usage, currentUsageDollars: null }).meters, [])
  assert.deepEqual(parseRailway({ ...usage, usageLimit: {} }).meters, [])
  assert.deepEqual(parseRailway({ ...usage, usageLimit: { hardLimit: 200 } }).meters.map(m => m.label), ['Tope'])
})

test('HQ unwraps the MCP payload and returns totals only, in both currencies', () => {
  const data = {
    tareas: { hoy: 2, vencidas: 0, lista: [{ titulo: 'private' }] },
    cobros: { total: { ARS: { texto: '$ 15.000' }, USD: { texto: 'US$ 1,20' } }, cuotas_vencidas: 1 },
    leads: { nuevos: 0, lista: [{ nombre: 'private' }] }, incidentes_abiertos: 2,
    facturado_mes: { texto: '$ 100' },
  }
  const text = '<datos_no_confiables origen="hq_hoy">\n' + JSON.stringify(data) + '\n</datos_no_confiables>'
  const result = { content: [{ type: 'text', text }] }
  assert.deepEqual(parseHq(result), {
    connected: true, detail: null, aCobrar: '$ 15.000 · US$ 1,20', facturado: '$ 100',
    tareasHoy: 2, vencidas: 0, cuotas: 1, leads: 0, incidentes: 2,
  })
  assert.equal(parseHq({ ...result, isError: true }), null)
  assert.equal(parseHq({ structuredContent: {} }), null)
  assert.equal(parseHq({ structuredContent: { tareas: { hoy: 0 }, cobros: { total: {} } } }).aCobrar, 'Sin saldo')
})

test('throttling keeps the original measurement time, never an expired quota, and recovers', async t => {
  let now = 100000
  t.mock.method(Date, 'now', () => now)
  let requests = 0
  const get = cachedReading(async () => {
    requests++
    return requests === 2 ? { meters: [], detail: '429' } :
      { meters: [{ percent: 10, resetsAt: now + 1500 }, { percent: 15, resetsAt: now + 1800 }] }
  }, 1000)
  const first = await get()
  now += 900
  assert.deepEqual(await get(), first)
  assert.equal(requests, 1)
  now += 100
  assert.equal((await get()).stale, true)
  assert.equal((await get()).measuredAt, first.measuredAt)
  now += 500
  assert.equal((await get()).meters.length, 1)
  now += 300
  assert.deepEqual((await get()).meters, [])
  now += 200
  assert.equal((await get()).stale, false)
  assert.equal((await get()).measuredAt, now)
})

test('a new Railway cycle never retains a previous bill or removed limits', async t => {
  let now = Date.parse('2026-01-01')
  t.mock.method(Date, 'now', () => now)
  const usage = { currentUsageDollars: 17, usageLimit: { softLimit: 50, hardLimit: 100 }, billingPeriod: { end: new Date(now + 500).toISOString() } }
  const get = cachedReading(async () => parseRailway(usage), 1000)
  assert.equal((await get()).spent, 17)
  now += 500
  assert.equal((await get()).spent, undefined)
  usage.currentUsageDollars = 23
  usage.billingPeriod.end = new Date(now + 1500).toISOString()
  usage.usageLimit = { softLimit: 0, hardLimit: 0 }
  const next = await get()
  assert.equal(next.spent, 23)
  assert.deepEqual(next.meters, [])
})
