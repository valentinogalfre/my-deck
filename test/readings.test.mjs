import test from 'node:test'
import assert from 'node:assert/strict'
import { parseClaudeLimits } from '../server/collect.mjs'
import { batteryInfo, memoryInfo } from '../server/system.mjs'

test('one percent used stays one percent instead of triggering a full quota', () => {
  const [session, week] = parseClaudeLimits({ five_hour: { utilization: 1 }, seven_day: { utilization: 0.5 } })
  assert.equal(session.percent, 1)
  assert.equal(week.percent, 0.5)
})

test('a missing limit is distinct from an unused one', () => {
  const limits = parseClaudeLimits({ limits: [{ kind: 'session' }, { kind: 'weekly_all', percent: 0 }] })
  assert.deepEqual(limits, [{ label: 'semana', percent: 0, reset: null }])
})

test('desktops without a battery do not report zero charge', () => {
  assert.equal(batteryInfo("Now drawing from 'AC Power'"), null)
  assert.deepEqual(batteryInfo("'Battery Power' 51%; discharging"), { percent: 51, plugged: false })
})

test('memory counts active, wired and compressed pages at the host page size', () => {
  const output = 'page size of 4096 bytes\nPages active: 10.\nPages wired down: 4.\nPages occupied by compressor: 1.'
  assert.deepEqual(memoryInfo(output, 65536), { used: 61440, total: 65536 })
  assert.equal(memoryInfo('', 65536), null)
})
