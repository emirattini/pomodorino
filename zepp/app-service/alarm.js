// Runs for a moment when the alarm set by the timer screen (shared/wake.js) goes off at the end of a phase
// while the app is closed, or when the notification's Start button is pressed (param "start").
// It rolls the timer forward, notifies, and sets the alarm for the next end if a phase is running.
// Services can't read page/i18n: the timer screen keeps the texts in storage ("texts") for it.
import { notify } from '@zos/notification'
import { exit } from '@zos/app-service'
import * as E from '../shared/engine.js'
import { Timer } from '../shared/timer.js'
import { store, clock, bumpRev } from '../shared/store.js'
import { scheduleWake } from '../shared/wake.js'

AppService({
  onInit(e) {
    const param = typeof e === 'string' ? e : (e && e.param) || ''
    const timer = new Timer(store, clock)
    const texts = store.get('texts') || {}
    if (param.indexOf('start') >= 0) {
      timer.tick()
      if (!timer.isRunning()) timer.toggle()
    } else {
      const ended = timer.tick()
      if (ended !== null) {
        const key = E.wakeMessage(ended, timer.state)
        notify({
          title: 'Pomodorino',
          content: texts[key] || key,
          // The next phase waits for START: offer it right in the notification
          actions: timer.isRunning() ? [] : [{ text: texts.ActionStart || 'Start', file: 'app-service/alarm', param: 'start' }],
          vibrate: 5,
        })
      }
    }
    scheduleWake(store, timer)
    bumpRev()
    exit()
  },

  onDestroy() {},
})
