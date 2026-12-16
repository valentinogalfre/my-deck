import test from 'node:test'
import assert from 'node:assert/strict'
import { percentText, remainingTime, duration } from '../public/format.js'

test('remaining and used quotas complement each other at a fractional percentage', () => {
  assert.equal(percentText(0.5, true), '99,5%')
  assert.equal(percentText(0.5, false), '0,5%')
  assert.equal(percentText(100, true), '0%')
})

test('a passed reset waits for a fresh reading and never promises a renewed quota', () => {
  assert.equal(remainingTime(0, 1000), 'Esperando lectura')
  assert.equal(remainingTime(1000, 0), 'En 1 min')
  assert.equal(remainingTime(3660000, 0), 'En 1 h 1 min')
})

test('uptime uses full days instead of rounding up', () => {
  assert.equal(duration(90000), '1 d 1 h')
})
