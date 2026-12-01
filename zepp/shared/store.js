// The watch's storage and clock for shared/timer.js: JSON values in localStorage, epoch seconds.
import { localStorage } from '@zos/storage'
import { Time } from '@zos/sensor'
import { setOffset } from './tz.js'

export const store = {
  get(key) {
    const v = localStorage.getItem(key, '')
    if (v === undefined || v === null || v === '') return undefined
    try {
      return typeof v === 'string' ? JSON.parse(v) : v
    } catch (e) {
      return undefined
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value))
  },
  remove(key) {
    localStorage.removeItem(key)
  },
}

export const clock = () => Math.floor(Date.now() / 1000)

// The time zone's offset for shared/tz.js, from the watch's local clock.
// Rounded to 15 minutes: zones like +5:45 exist, and the two readings below can be a second apart.
export function syncZone() {
  const tm = new Time()
  const utc = tm.getTime() / 1000
  const wall = Date.UTC(tm.getFullYear(), tm.getMonth() - 1, tm.getDate(), tm.getHours(), tm.getMinutes(), tm.getSeconds()) / 1000
  setOffset(Math.round((wall - utc) / 900) * 900)
}

syncZone()

// After changing the timer or the settings outside the timer screen: it reloads them on its next second.
export function bumpRev() {
  store.set('rev', (store.get('rev') || 0) + 1)
}
