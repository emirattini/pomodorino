// The timer parts of the Garmin app's tests/ControllerTest.mc.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../shared/engine.js'
import { Timer } from '../shared/timer.js'
import { dayKey } from '../shared/stats.js'
import { fakeStore, fakeClock } from './fakes.js'

const T0 = Date.UTC(2026, 10, 30, 9) / 1000

function timer(settings = {}) {
  const clock = fakeClock(T0)
  const store = fakeStore({ settings: { ...E.defaultSettings(), ...settings } })
  return { t: new Timer(store, clock), clock, store }
}

test('START starts a focus, pauses and resumes it', () => {
  const { t, clock } = timer()
  assert.deepEqual([t.phase(), t.remaining()], [E.IDLE, 1500])
  t.toggle()
  assert.deepEqual([t.phase(), t.isRunning(), t.endsAt()], [E.FOCUS, true, T0 + 1500])
  clock.now += 100
  t.toggle()
  assert.deepEqual([t.isPaused(), t.remaining(), t.endsAt()], [true, 1400, 0])
  clock.now += 1000 // paused time doesn't count
  t.toggle()
  assert.equal(t.endsAt(), clock.now + 1400)
})

test('a finished focus is recorded once, with its length', () => {
  const { t, clock, store } = timer()
  t.toggle()
  clock.now += 1500
  assert.equal(t.tick(), E.FOCUS)
  assert.equal(t.tick(), null)
  assert.deepEqual([t.phase(), t.stats.todayCount()], [E.SHORT_BREAK, 1])
  assert.equal(store.get('focus')[dayKey(clock.now)], 25 * 100000)
})

test('the state is kept across reopening', () => {
  const { t, clock, store } = timer()
  t.toggle()
  clock.now += 60
  const again = new Timer(store, clock)
  assert.deepEqual([again.phase(), again.remaining()], [E.FOCUS, 1440])
})

test('break now: the focus time counts, the pomodoro doesn\'t', () => {
  const { t, clock } = timer()
  t.toggle()
  clock.now += 600
  t.breakNow()
  assert.deepEqual([t.phase(), t.isRunning(), t.remaining()], [E.SHORT_BREAK, true, 300])
  assert.deepEqual([t.stats.todayCount(), t.stats.partialOn(dayKey(clock.now))], [0, 600])
})

test('break now only during a focus that has started', () => {
  const { t, clock } = timer()
  t.breakNow()
  assert.equal(t.phase(), E.IDLE)
  t.toggle()
  clock.now += 1500
  t.tick()
  t.breakNow() // in a break
  assert.deepEqual([t.phase(), t.isRunning()], [E.SHORT_BREAK, false])
})

test('restart and stop count the focus time', () => {
  const { t, clock } = timer()
  t.toggle()
  clock.now += 300
  t.restart()
  assert.deepEqual([t.phase(), t.isRunning(), t.remaining()], [E.FOCUS, false, 1500])
  t.toggle()
  clock.now += 200
  t.stop()
  assert.deepEqual([t.phase(), t.state.cyc], [E.IDLE, 0])
  assert.equal(t.stats.partialOn(dayKey(clock.now)), 500)
})

test('a focus length changed mid-pomodoro applies from the next one', () => {
  const { t, clock } = timer()
  t.toggle()
  clock.now += 600
  t.setSetting('focus', 50)
  assert.deepEqual([t.total(), t.remaining()], [1500, 900])
  clock.now += 900
  t.tick()
  assert.equal(t.stats.focusMinOn(dayKey(clock.now), 50), 25)
  t.skipBreak()
  assert.equal(t.total(), 3000)
})

test('a setting changed before START applies at once', () => {
  const { t, clock } = timer()
  t.toggle()
  clock.now += 1500
  t.tick() // the short break waits for START
  t.setSetting('short', 10)
  assert.equal(t.remaining(), 600)
})

test('skip break starts the next focus at once', () => {
  const { t, clock } = timer()
  t.toggle()
  clock.now += 1500
  t.tick()
  t.skipBreak()
  assert.deepEqual([t.phase(), t.isRunning(), t.endsAt()], [E.FOCUS, true, clock.now + 1500])
})

test('progress', () => {
  const { t, clock } = timer()
  assert.equal(t.progress(), 0)
  t.toggle()
  clock.now += 375
  assert.equal(t.progress(), 0.25)
})
