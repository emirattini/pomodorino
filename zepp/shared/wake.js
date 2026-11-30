// The alarm that wakes app-service/alarm.js when the running phase ends while the app is closed.
// The page cancels it while it's open (it alerts by itself) and sets it again when it closes.
import { set, cancel } from '@zos/alarm'

const KEY = 'alarm'

export function cancelWake(store) {
  const id = store.get(KEY)
  if (id) cancel(id)
  store.remove(KEY)
}

export function scheduleWake(store, timer) {
  cancelWake(store)
  const end = timer.endsAt()
  if (end > 0) {
    const id = set({ url: 'app-service/alarm', time: end, store: true, param: 'end' })
    if (id) store.set(KEY, id)
  }
}
