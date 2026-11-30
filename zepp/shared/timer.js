// The timer's actions and queries: a port of the timer part of the Garmin app's source/PomoController.mc.
// No Zepp OS API: `store` keeps JSON values and `clock` gives the epoch seconds now (shared/store.js on the
// watch, fakes in the tests). The pages draw it and call its actions; app-service/alarm.js rolls it
// forward when a phase ends while the app is closed.

import * as E from './engine.js'
import { Stats } from './stats.js'

const KEY_STATE = 'state'
const KEY_SETTINGS = 'settings'

export class Timer {
  constructor(store, clock) {
    this.store = store
    this.clock = clock
    this.settings = E.merge(E.defaultSettings(), store.get(KEY_SETTINGS))
    this.state = E.merge(E.defaultState(), store.get(KEY_STATE))
    this.stats = new Stats(store, clock)
  }

  save() {
    this.store.set(KEY_STATE, this.state)
  }

  // Rolls the timer forward to now and records the pomodoros that ended. Returns the phase that just
  // ended (the last one, if several did while the app was closed), or null.
  tick() {
    const { done, last, lengths } = E.roll(this.state, this.settings, this.clock())
    done.forEach((t, i) => this.stats.record(t, this.settings.goal, lengths[i]))
    if (last !== null) this.save()
    return last
  }

  // ---- queries ----

  phase() {
    return this.state.ph
  }

  isRunning() {
    return this.state.run
  }

  isPaused() {
    return !this.state.run && !this.state.rdy && this.state.ph !== E.IDLE
  }

  isBreak() {
    return this.state.ph === E.SHORT_BREAK || this.state.ph === E.LONG_BREAK
  }

  // Full length of the phase in progress (it keeps the one it started with when a setting changes).
  total() {
    return E.length(this.state, this.settings)
  }

  remaining() {
    if (this.state.run) return Math.max(0, this.state.end - this.clock())
    if (this.state.ph === E.IDLE) return this.total()
    return this.state.rem
  }

  // 0..1 of the phase done.
  progress() {
    const total = this.total()
    if (total <= 0 || this.state.ph === E.IDLE) return 0
    return Math.min(1, Math.max(0, (total - this.remaining()) / total))
  }

  // Seconds of focus in the pomodoro in progress (paused time doesn't count: "rem" stops).
  partialFocus() {
    return this.state.ph === E.FOCUS && !this.state.rdy ? this.total() - this.remaining() : 0
  }

  // When the running phase ends (epoch s), or 0: what the alarm is set for.
  endsAt() {
    return this.state.run ? this.state.end : 0
  }

  // ---- actions ----

  // START: start or pause.
  toggle() {
    const now = this.clock()
    if (this.state.run) {
      this.state.rem = this.remaining()
      this.state.run = false
      this.state.rdy = false
    } else {
      if (this.state.ph === E.IDLE) E.begin(this.state, this.settings, E.FOCUS, now, false)
      this.state.end = now + this.state.rem
      this.state.run = true
      this.state.rdy = false
    }
    this.save()
  }

  skipBreak() {
    if (this.isBreak()) {
      E.advance(this.state, this.settings, this.clock(), true)
      this.save()
    }
  }

  // "Break now": the focus in progress ends early and a short break starts. Its time counts in the
  // statistics' focus time, but not as a pomodoro.
  breakNow() {
    if (this.state.ph !== E.FOCUS || this.state.rdy) return
    this.cutShort()
    E.breakNow(this.state, this.settings, this.clock())
    this.save()
  }

  restart() {
    this.cutShort() // focus time already spent still counts
    if (this.state.ph !== E.IDLE) {
      E.begin(this.state, this.settings, this.state.ph, this.clock(), false)
      this.save()
    }
  }

  stop() {
    this.cutShort()
    Object.assign(this.state, { ph: E.IDLE, run: false, rdy: true, rem: 0, cyc: 0, len: 0 })
    this.save()
  }

  cutShort() {
    this.stats.recordPartial(this.clock(), this.partialFocus())
  }

  setSetting(key, value) {
    this.settings[key] = value
    this.store.set(KEY_SETTINGS, this.settings)
    // A session that hasn't started yet picks up the new duration.
    if (!this.state.run && this.state.rdy && this.state.ph !== E.IDLE) {
      E.begin(this.state, this.settings, this.state.ph, this.clock(), false)
      this.save()
    }
    if (key === 'goal') this.stats.setTodayGoal(value)
  }
}
