// The same cases as the Garmin app's tests/PomoEngineTest.mc.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../shared/engine.js'

const settings = (auto) => ({ ...E.defaultSettings(), auto })
const focusRunning = (end, cyc) => ({ ph: E.FOCUS, run: true, end, rem: 0, rdy: false, cyc, len: 0 })

test('durations in seconds', () => {
  const s = settings(false)
  assert.equal(E.duration(E.FOCUS, s), 1500)
  assert.equal(E.duration(E.SHORT_BREAK, s), 300)
  assert.equal(E.duration(E.LONG_BREAK, s), 900)
  assert.equal(E.duration(E.IDLE, s), 1500)
})

test('focus, then a short break waiting for START', () => {
  const st = focusRunning(1000, 0)
  E.advance(st, settings(false), 1000, false)
  assert.deepEqual([st.ph, st.cyc, st.run, st.rdy, st.rem], [E.SHORT_BREAK, 1, false, true, 300])
})

test('the fourth focus brings the long break, which starts a new set', () => {
  const st = focusRunning(1000, 3)
  E.advance(st, settings(false), 1000, false)
  assert.deepEqual([st.ph, st.cyc, st.rem], [E.LONG_BREAK, 4, 900])
  st.run = true
  E.advance(st, settings(false), 2000, false)
  assert.deepEqual([st.ph, st.cyc], [E.FOCUS, 0])
})

test('a short break keeps the count', () => {
  const st = { ph: E.SHORT_BREAK, run: true, end: 1000, rem: 0, rdy: false, cyc: 2 }
  E.advance(st, settings(false), 1000, false)
  assert.deepEqual([st.ph, st.cyc], [E.FOCUS, 2])
})

test('auto-start counts from the end, not from now', () => {
  const st = focusRunning(1000, 0)
  E.advance(st, settings(true), 1000, true)
  assert.deepEqual([st.run, st.rdy, st.end], [true, false, 1300])
})

test('roll leaves a paused timer alone', () => {
  const st = { ph: E.FOCUS, run: false, end: 0, rem: 600, rdy: false, cyc: 1 }
  const r = E.roll(st, settings(true), 999999)
  assert.deepEqual([r.done, r.last, st.ph, st.rem], [[], null, E.FOCUS, 600])
})

test('roll before the end changes nothing; the end second itself counts as ended', () => {
  const st = focusRunning(1000, 0)
  assert.deepEqual(E.roll(st, settings(false), 999).done, [])
  const r = E.roll(st, settings(false), 1000)
  assert.deepEqual([r.done, r.last, st.ph, st.run], [[1000], E.FOCUS, E.SHORT_BREAK, false])
})

test('without auto-start, hours later, only the running focus is done', () => {
  const st = focusRunning(1000, 0)
  const r = E.roll(st, settings(false), 1000 + 8 * 3600)
  assert.deepEqual([r.done, st.ph, st.rdy], [[1000], E.SHORT_BREAK, true])
})

test('an ignored timer with auto-start runs one full set, then stops', () => {
  const st = focusRunning(1000, 0)
  const r = E.roll(st, settings(true), 1000 + 24 * 3600)
  assert.deepEqual(r.done, [1000, 2800, 4600, 6400]) // each focus ends 1500 + 300 s after the previous
  assert.deepEqual([r.last, st.ph, st.run, st.rdy, st.cyc, st.rem], [E.LONG_BREAK, E.FOCUS, false, true, 0, 1500])
})

test('opened in the middle of a later phase: rolled up to it, and it keeps running', () => {
  const st = focusRunning(1000, 0)
  const r = E.roll(st, settings(true), 2000) // the short break runs 1000..1300, then focus to 2800
  assert.deepEqual([r.done, r.last, st.ph, st.run, st.end], [[1000], E.SHORT_BREAK, E.FOCUS, true, 2800])
})

test('each focus is reported with its own length', () => {
  const st = { ...focusRunning(1000, 0), len: 1200 } // started as a 20-minute focus, the setting is now 25
  const r = E.roll(st, settings(true), 1000 + 1500 + 300 + 1)
  assert.deepEqual([r.lengths, st.len], [[1200, 1500], 300])
})

test('the length falls back to the settings', () => {
  const st = focusRunning(1000, 0)
  assert.equal(E.length(st, settings(false)), 1500)
  st.len = 600
  assert.equal(E.length(st, settings(false)), 600)
})

test('break now starts a short break and keeps the set', () => {
  const st = focusRunning(5000, 3)
  E.breakNow(st, settings(false), 4000)
  assert.deepEqual([st.ph, st.run, st.end, st.cyc], [E.SHORT_BREAK, true, 4300, 3])
  const brk = { ph: E.LONG_BREAK, run: true, end: 9000, rem: 0, rdy: false, cyc: 4 }
  E.breakNow(brk, settings(false), 4000)
  assert.equal(brk.end, 9000)
})

test('wake messages', () => {
  assert.equal(E.wakeMessage(E.FOCUS, { ph: E.SHORT_BREAK, run: false }), 'WakeBreakWaits')
  assert.equal(E.wakeMessage(E.FOCUS, { ph: E.LONG_BREAK, run: true }), 'WakeLongStarted')
  assert.equal(E.wakeMessage(E.SHORT_BREAK, { ph: E.FOCUS, run: false }), 'WakeFocusWaits')
  assert.equal(E.wakeMessage(E.LONG_BREAK, { ph: E.FOCUS, run: true }), 'WakeFocusStarted')
})

test('stored values over the defaults', () => {
  const s = E.merge(E.defaultSettings(), { focus: 50, extra: 1, goal: null })
  assert.deepEqual([s.focus, s.goal, s.extra], [50, 8, undefined])
  assert.equal(E.merge(E.defaultSettings(), undefined).focus, 25)
})
