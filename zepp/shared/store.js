// The watch's storage and clock for shared/timer.js: JSON values in localStorage, epoch seconds.
import { localStorage } from '@zos/storage'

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

// After changing the timer or the settings outside the timer screen: it reloads them on its next second.
export function bumpRev() {
  store.set('rev', (store.get('rev') || 0) + 1)
}
