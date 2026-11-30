// The timer, as plain functions on plain objects: a port of the Garmin app's source/PomoEngine.mc, kept the
// same on purpose (same state keys, same rules) so both apps behave alike. No Zepp OS API here, so the
// tests run in Node (zepp/tests/).
//
// The timer is based on wall-clock end times, so it keeps "running" while the app is closed: whenever we
// look at it again we roll the state forward.

export const IDLE = 0
export const FOCUS = 1
export const SHORT_BREAK = 2
export const LONG_BREAK = 3

export function defaultSettings() {
  return {
    focus: 25, // minutes
    short: 5, // minutes
    long: 15, // minutes
    every: 4, // long break after N pomodoros
    goal: 8, // daily pomodoro target
    auto: false, // auto-start the next session
    style: 0, // main screen style
  }
}

// ph:  current phase
// run: counting down towards "end" (epoch seconds)
// rem: seconds left when not running
// rdy: not running and not yet started (vs. paused)
// cyc: pomodoros completed in the current set (resets after the long break)
// len: full length of the current phase in seconds, fixed when it starts (0: not known, use the settings).
//      A setting changed mid-phase applies from the next phase, so this one keeps its own length.
export function defaultState() {
  return { ph: IDLE, run: false, end: 0, rem: 0, rdy: true, cyc: 0, len: 0 }
}

// The stored values over the defaults: keys missing from older versions get their default.
export function merge(defaults, stored) {
  if (stored && typeof stored === 'object') {
    for (const k of Object.keys(defaults)) {
      if (stored[k] !== undefined && stored[k] !== null) {
        defaults[k] = stored[k]
      }
    }
  }
  return defaults
}

export function duration(phase, settings) {
  if (phase === SHORT_BREAK) return settings.short * 60
  if (phase === LONG_BREAK) return settings.long * 60
  return settings.focus * 60
}

// Length of the phase in progress: the one it started with, else the settings'.
export function length(state, settings) {
  return state.ph !== IDLE && state.len > 0 ? state.len : duration(state.ph, settings)
}

// Puts `phase` at its full length from the settings: running from `at`, or waiting for START.
export function begin(state, settings, phase, at, run) {
  const dur = duration(phase, settings)
  state.ph = phase
  state.len = dur
  state.rem = dur
  state.run = run
  state.rdy = !run
  if (run) state.end = at + dur
}

// Moves past the current phase, which ended at `endedAt`.
export function advance(state, settings, endedAt, autoStart) {
  const ended = state.ph
  let cyc = state.cyc
  let next = FOCUS
  if (ended === FOCUS) {
    cyc += 1
    next = cyc >= settings.every ? LONG_BREAK : SHORT_BREAK
  } else if (ended === LONG_BREAK) {
    cyc = 0
  }
  state.cyc = cyc
  begin(state, settings, next, endedAt, autoStart)
}

// "Break now": ends the focus early and starts a short break at `now`. The cut-short pomodoro isn't one of
// the set, so the long break still comes after `every` full ones.
export function breakNow(state, settings, now) {
  if (state.ph === FOCUS) begin(state, settings, SHORT_BREAK, now, true)
}

// Rolls the state forward to `now`.
// Returns { done: focus end times, last: last ended phase or null, lengths: their lengths in seconds }.
// Auto-start never chains past a long break, so an ignored timer stops after one full set instead of
// counting pomodoros all night.
export function roll(state, settings, now) {
  const done = []
  const lengths = []
  let last = null
  let guard = 0
  while (state.run && now >= state.end && guard < 20) {
    guard++
    const ended = state.ph
    const endedAt = state.end
    if (ended === FOCUS) {
      done.push(endedAt)
      lengths.push(length(state, settings))
    }
    last = ended
    advance(state, settings, endedAt, settings.auto && ended !== LONG_BREAK)
  }
  return { done, last, lengths }
}

// Which message ends a phase: the key of a string in page/i18n (see shared/text.js).
export function wakeMessage(ended, state) {
  if (ended === FOCUS) {
    if (state.ph === LONG_BREAK) return state.run ? 'WakeLongStarted' : 'WakeLongWaits'
    return state.run ? 'WakeBreakStarted' : 'WakeBreakWaits'
  }
  return state.run ? 'WakeFocusStarted' : 'WakeFocusWaits'
}
