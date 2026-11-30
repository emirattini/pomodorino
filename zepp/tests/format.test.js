import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fill, mmss } from '../shared/format.js'

test('placeholders filled in, in any order and repeated', () => {
  assert.equal(fill('$1$ / $2$ today', [3, 8]), '3 / 8 today')
  assert.equal(fill('$2$ de $1$, $2$', ['a', 'b']), 'b de a, b')
  assert.equal(fill('no args', []), 'no args')
})

test('minutes and seconds', () => {
  assert.equal(mmss(0), '00:00')
  assert.equal(mmss(1500), '25:00')
  assert.equal(mmss(5999), '99:59')
})
