// A store that keeps JSON text, like the watch's (shared/store.js), and a clock the test sets.
export function fakeStore(init = {}) {
  const m = new Map(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]))
  return {
    get: (k) => (m.has(k) ? JSON.parse(m.get(k)) : undefined),
    set: (k, v) => m.set(k, JSON.stringify(v)),
    remove: (k) => m.delete(k),
  }
}

export function fakeClock(t) {
  const c = () => c.now
  c.now = t
  return c
}
