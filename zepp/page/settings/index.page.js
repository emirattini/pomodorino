// Settings: the lengths, the long break interval, the daily goal and auto-start. A number opens the
// picker, which comes back here (both replace each other, so BACK goes to the menu).
import { replace } from '@zos/router'
import { Timer } from '../../shared/timer.js'
import { store, clock, bumpRev } from '../../shared/store.js'
import { showList } from '../../shared/list.js'
import { t } from '../../shared/text.js'
import { SPECS } from '../../shared/specs.js'


Page({
  build() {
    const timer = new Timer(store, clock)
    const keys = Object.keys(SPECS)
    const items = keys.map((k) => [t(SPECS[k][0]), timer.settings[k] + ' ' + t(SPECS[k][4])])
    items.push([t('AutoStart'), (timer.settings.auto ? '● ' : '○ ') + t('AutoStartSub')])
    showList(items, (index) => {
      if (index < keys.length) {
        replace({ url: 'page/picker/index.page', params: keys[index] })
        return
      }
      timer.setSetting('auto', !timer.settings.auto)
      bumpRev()
      replace({ url: 'page/settings/index.page' })
    })
  },
})
