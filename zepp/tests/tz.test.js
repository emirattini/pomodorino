// Local days and clock times follow the offset set from the watch's Time sensor, not the machine's zone.
import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { setOffset, getOffset } from '../shared/tz.js'
import { dayKey, noonOf } from '../shared/stats.js'
import { clockText } from '../shared/format.js'

const saved = getOffset()
afterEach(() => setOffset(saved))

// 2026-11-30 23:30 UTC
const T = Date.UTC(2026, 10, 30, 23, 30, 0) / 1000

test('the day changes at local midnight', () => {
  setOffset(0)
  assert.equal(dayKey(T), '20261130')
  setOffset(3600) // UTC+1: already 00:30 on 1 December
  assert.equal(dayKey(T), '20261201')
  setOffset(-6 * 3600)
  assert.equal(dayKey(T), '20261130')
})

test('clock times are local', () => {
  setOffset(3600)
  assert.equal(clockText(T), '0:30')
  setOffset(-6 * 3600)
  assert.equal(clockText(T), '17:30')
})

test('noon is local noon of the same local day', () => {
  setOffset(3600)
  const noon = noonOf(T)
  assert.equal(dayKey(noon), '20261201')
  assert.equal(clockText(noon), '12:00')
})
