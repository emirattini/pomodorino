// The same cases as the Garmin app's tests/StatsTest.mc.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Stats, dayKey, noonOf } from '../shared/stats.js'
import { fakeStore, fakeClock } from './fakes.js'

const DAY = 86400
const NOW = noonOf(Date.UTC(2026, 10, 30, 12) / 1000) + 3600 // 30 Nov 2026, 13:00 local
const clock = fakeClock(NOW)
const daysAgo = (n) => dayKey(noonOf(NOW) - n * DAY)

// A Stats over this history: { day key: [count, goal] }.
function statsWith(days, store = fakeStore()) {
  const hist = {}
  for (const [k, [c, g]] of Object.entries(days)) hist[k] = c * 100 + g
  store.set('hist', hist)
  return new Stats(store, clock)
}

test('record counts and keeps the latest goal', () => {
  const store = fakeStore()
  const stats = statsWith({}, store)
  stats.record(NOW, 8, 1500)
  stats.record(NOW + 60, 6, 1500)
  const today = daysAgo(0)
  assert.deepEqual([stats.countOn(today), stats.goalOn(today), stats.todayCount()], [2, 6, 2])
  assert.equal(new Stats(store, clock).countOn(today), 2, 'kept after reopening')
  assert.equal(stats.countOn(daysAgo(1)), 0)
})

test('the streak counts back from yesterday; today counts once reached', () => {
  const days = { [daysAgo(1)]: [8, 8], [daysAgo(2)]: [9, 8], [daysAgo(3)]: [5, 8], [daysAgo(4)]: [8, 8] }
  assert.equal(statsWith(days).streak(8), 2)
  days[daysAgo(0)] = [8, 8]
  assert.equal(statsWith(days).streak(8), 3)
})

test('each day is judged by its own goal; a day without pomodoros breaks the streak', () => {
  assert.equal(statsWith({ [daysAgo(1)]: [4, 4], [daysAgo(2)]: [6, 6] }).streak(10), 2)
  assert.equal(statsWith({ [daysAgo(1)]: [8, 8], [daysAgo(3)]: [8, 8] }).streak(8), 1)
})

test('setting the goal only changes a day that has pomodoros', () => {
  let stats = statsWith({})
  stats.setTodayGoal(5)
  assert.equal(stats.goalOn(daysAgo(0)), 0)
  stats = statsWith({ [daysAgo(0)]: [3, 8] })
  stats.setTodayGoal(5)
  assert.deepEqual([stats.goalOn(daysAgo(0)), stats.countOn(daysAgo(0))], [5, 3])
})

test('the last 7 days for the chart, oldest first, today with today\'s goal', () => {
  const days = statsWith({ [daysAgo(6)]: [3, 4], [daysAgo(1)]: [7, 8], [daysAgo(0)]: [2, 8] }).lastDays(7, 10)
  assert.equal(days.length, 7)
  assert.deepEqual([days[0].count, days[0].goal], [3, 4])
  assert.deepEqual([days[1].count, days[1].goal], [0, 0])
  assert.deepEqual([days[6].count, days[6].goal, days[6].partSec], [2, 10, 0])
  assert.equal(days[6].weekday, 1) // 30 Nov 2026 is a Monday
})

test('past a year the oldest days go', () => {
  const store = fakeStore()
  const hist = { 19991231: 101 }
  for (let i = 1; i <= 370; i++) hist[daysAgo(i)] = 101
  store.set('hist', hist)
  store.set('focus', { 19991231: 25 * 100000 })
  const stats = new Stats(store, clock)
  stats.record(NOW, 1, 1500)
  assert.equal(stats.countOn('19991231'), 0)
  assert.equal(stats.focusMinOn('19991231', 25), 0)
  assert.equal(stats.countOn(daysAgo(370)), 1)
})

test('focus time: full pomodoros with their length, focus cut short adds its seconds', () => {
  const store = fakeStore()
  const stats = statsWith({}, store)
  stats.record(NOW, 8, 1500)
  stats.record(NOW + 1800, 8, 3000)
  stats.recordPartial(NOW + 3600, 600)
  stats.recordPartial(NOW + 4000, 45)
  stats.recordPartial(NOW + 4100, 0)
  const today = daysAgo(0)
  assert.deepEqual([stats.countOn(today), stats.partialOn(today), stats.focusMinOn(today, 25)], [2, 645, 85])
  assert.equal(new Stats(store, clock).partialOn(today), 645)
  assert.equal(stats.lastDays(7, 8)[6].partSec, 645)
  assert.equal(stats.streak(2), 1)
})

test('days without focus time count their pomodoros at the focus length', () => {
  const stats = statsWith({ [daysAgo(1)]: [4, 8], [daysAgo(8)]: [6, 8] })
  stats.recordPartial(NOW, 300)
  assert.equal(stats.focusMinOn(daysAgo(1), 25), 100)
  assert.equal(stats.focusMinLast(7, 25), 105)
})
