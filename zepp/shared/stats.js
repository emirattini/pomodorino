// Daily history and streak: a port of the Garmin app's source/Stats.mc.
//   hist:  day key (YYYYMMDD, as a string) -> count * 100 + goal of that day
//   focus: day key -> full pomodoros' minutes * 100000 + seconds of focus cut short ("Break now", restart,
//          stop): those count in the time, not in the goal or the streak.
// `store` keeps JSON values ({ get(key), set(key, value) }, see shared/store.js); `clock` gives the epoch
// seconds now, so the tests can set both.

import { local, fromLocal } from './tz.js'

const KEY = 'hist'
const KEY_FOCUS = 'focus'
const KEEP_DAYS = 370
const DAY = 86400
const PART = 100000

// YYYYMMDD of the local day containing epoch second `t`.
export function dayKey(t) {
  const d = local(t)
  return String(d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate())
}

// Noon of the local day containing `t`: stepping back whole days from here is safe across DST changes.
export function noonOf(t) {
  const d = local(t)
  return fromLocal(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12, 0, 0)
}

export class Stats {
  constructor(store, clock) {
    this.store = store
    this.clock = clock
    this.hist = store.get(KEY) || {}
    this.focus = store.get(KEY_FOCUS) || {}
  }

  todayNoon() {
    return noonOf(this.clock())
  }

  countOn(key) {
    const v = this.hist[key]
    return v === undefined ? 0 : Math.floor(v / 100)
  }

  goalOn(key) {
    const v = this.hist[key]
    return v === undefined ? 0 : v % 100
  }

  todayCount() {
    return this.countOn(dayKey(this.todayNoon()))
  }

  // Seconds of focus cut short on that day.
  partialOn(key) {
    const v = this.focus[key]
    return v === undefined ? 0 : v % PART
  }

  // All focus minutes of that day.
  focusMinOn(key, focusMin) {
    const v = this.focus[key]
    if (v === undefined) return this.countOn(key) * focusMin
    return Math.floor(v / PART) + Math.floor((v % PART) / 60)
  }

  // A finished pomodoro of `lenSec` seconds at `t`.
  record(t, goal, lenSec) {
    const k = dayKey(t)
    this.hist[k] = (this.countOn(k) + 1) * 100 + goal
    this.addFocus(k, Math.floor(lenSec / 60), 0)
    this.prune()
    this.save()
  }

  // `sec` seconds of a focus cut short at `t`.
  recordPartial(t, sec) {
    if (sec <= 0) return
    this.addFocus(dayKey(t), 0, sec)
    this.prune()
    this.save()
  }

  addFocus(k, min, sec) {
    const v = this.focus[k]
    const fullMin = v === undefined ? 0 : Math.floor(v / PART)
    const part = (v === undefined ? 0 : v % PART) + sec
    this.focus[k] = (fullMin + min) * PART + Math.min(part, PART - 1)
  }

  setTodayGoal(goal) {
    const k = dayKey(this.todayNoon())
    if (this.hist[k] !== undefined) {
      this.hist[k] = this.countOn(k) * 100 + goal
      this.save()
    }
  }

  // Consecutive days the goal was met. Today counts once reached, but not reaching it (yet) doesn't break
  // the streak.
  streak(goal) {
    const noon = this.todayNoon()
    let n = this.countOn(dayKey(noon)) >= goal ? 1 : 0
    let t = noon - DAY
    for (let i = 0; i < KEEP_DAYS; i++) {
      const k = dayKey(t)
      const g = this.goalOn(k)
      if (g > 0 && this.countOn(k) >= g) {
        n++
        t -= DAY
      } else {
        break
      }
    }
    return n
  }

  // Oldest first, today last: { count, goal, weekday (0 = Sunday), partSec } per day.
  lastDays(n, todayGoal) {
    const out = []
    const noon = this.todayNoon()
    for (let i = n - 1; i >= 0; i--) {
      const t = noon - i * DAY
      const k = dayKey(t)
      out.push({
        count: this.countOn(k),
        goal: i === 0 ? todayGoal : this.goalOn(k),
        weekday: local(t).getUTCDay(),
        partSec: this.partialOn(k),
      })
    }
    return out
  }

  // All focus minutes in the last `n` days, today included.
  focusMinLast(n, focusMin) {
    const noon = this.todayNoon()
    let total = 0
    for (let i = 0; i < n; i++) total += this.focusMinOn(dayKey(noon - i * DAY), focusMin)
    return total
  }

  prune() {
    if (Object.keys(this.hist).length <= KEEP_DAYS && Object.keys(this.focus).length <= KEEP_DAYS) return
    const cutoff = Number(dayKey(this.todayNoon() - KEEP_DAYS * DAY))
    for (const h of [this.hist, this.focus]) {
      for (const k of Object.keys(h)) {
        if (Number(k) < cutoff) delete h[k]
      }
    }
  }

  save() {
    this.store.set(KEY, this.hist)
    this.store.set(KEY_FOCUS, this.focus)
  }
}
