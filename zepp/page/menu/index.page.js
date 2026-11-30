// The menu: what the timer can do now, then statistics and settings. The same items as the Garmin app.
import { back, push } from '@zos/router'
import * as E from '../../shared/engine.js'
import { Timer } from '../../shared/timer.js'
import { store, clock, bumpRev } from '../../shared/store.js'
import { showList } from '../../shared/list.js'
import { t } from '../../shared/text.js'

Page({
  build() {
    const timer = new Timer(store, clock)
    timer.tick()
    const items = []
    const act = (title, sub, run) => items.push({ title, sub, run })
    if (timer.isBreak()) {
      act(t('SkipBreak'), t('SkipBreakSub'), () => timer.skipBreak())
    } else if (timer.partialFocus() > 0) {
      act(t('BreakNow'), t('BreakNowSub'), () => timer.breakNow())
    }
    if (timer.phase() !== E.IDLE) {
      act(t('Restart'), t('RestartSub'), () => timer.restart())
      act(t('Stop'), t('StopSub'), () => timer.stop())
    }
    items.push({ title: t('Statistics'), page: 'page/stats/index.page' })
    items.push({ title: t('Settings'), page: 'page/settings/index.page' })
    showList(items.map((i) => [i.title, i.sub]), (index) => {
      const item = items[index]
      if (item.page) {
        push({ url: item.page })
        return
      }
      item.run()
      bumpRev()
      back()
    })
  },
})
