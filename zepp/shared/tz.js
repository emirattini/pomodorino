// Local time. Zepp OS documents its Time sensor as the source of the watch's local time, and says nothing
// about time zones in JavaScript's Date, so the pages and the service read the zone's offset from the
// sensor (syncZone in shared/store.js) and every local date here is UTC + that offset, read with getUTC*.
// Where Date does know the zone, both give the same result. In Node (the tests) the offset starts as the
// machine's own.

let offset = -new Date().getTimezoneOffset() * 60 // seconds east of UTC

export function setOffset(sec) {
  offset = sec
}

export function getOffset() {
  return offset
}

// A Date whose getUTC* fields are the local time at epoch second `t`.
export function local(t) {
  return new Date((t + offset) * 1000)
}

// Epoch second of a local wall-clock time (month 0..11, as in Date).
export function fromLocal(year, month, day, h, m, s) {
  return Date.UTC(year, month, day, h, m, s) / 1000 - offset
}
