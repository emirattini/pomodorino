// One number setting: − and + (or the UP and DOWN buttons), then OK (or the middle button) saves it.
import { createWidget, widget, align, prop } from '@zos/ui'
import { getDeviceInfo } from '@zos/device'
import { replace } from '@zos/router'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { Timer } from '../../shared/timer.js'
import { store, clock, bumpRev } from '../../shared/store.js'
import { t } from '../../shared/text.js'
import { SPECS } from '../../shared/specs.js'


let key = 'focus'
let value = 0
let timer = null
let valueText = null

function step(dir) {
  const [, min, max, inc] = SPECS[key]
  value = Math.min(max, Math.max(min, value + dir * inc))
  valueText.setProperty(prop.TEXT, String(value))
}

function save() {
  timer.setSetting(key, value)
  bumpRev()
  replace({ url: 'page/settings/index.page' })
}

Page({
  onInit(params) {
    key = typeof params === 'string' && SPECS[params] ? params : 'focus'
    timer = new Timer(store, clock)
    value = timer.settings[key]
  },

  build() {
    const { width: w, height: h } = getDeviceInfo()
    const s = Math.min(w, h) / 480
    const cx = Math.round(w / 2)
    const cy = Math.round(h / 2)
    const label = (y, hh, size, color, text) =>
      createWidget(widget.TEXT, {
        x: 0, y: Math.round(y), w, h: Math.round(hh), text, text_size: Math.round(size * s), color,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
      })
    label(cy - 150 * s, 50 * s, 30, 0xffffff, t(SPECS[key][0]))
    valueText = label(cy - 80 * s, 120 * s, 100, 0xffffff, String(value)) // centred on the −/+ buttons
    label(cy + 22 * s, 40 * s, 26, 0x8a8a8a, t(SPECS[key][4]))
    const button = (x, y, bw, text, color, click) =>
      createWidget(widget.BUTTON, {
        x: Math.round(x), y: Math.round(y), w: Math.round(bw), h: Math.round(80 * s), radius: Math.round(40 * s),
        normal_color: color, press_color: 0x555555, text, text_size: Math.round(40 * s), click_func: click,
      })
    button(cx - 170 * s, cy - 60 * s, 90 * s, '−', 0x2a2a2a, () => step(-1))
    button(cx + 80 * s, cy - 60 * s, 90 * s, '+', 0x2a2a2a, () => step(1))
    button(cx - 80 * s, cy + 70 * s, 160 * s, 'OK', 0xffb000, save)
    onKey({
      callback: (k, e) => {
        if (e !== KEY_EVENT_CLICK) return false
        if (k === KEY_UP) step(1)
        else if (k === KEY_DOWN) step(-1)
        else if (k === KEY_SELECT) save()
        else return false
        return true
      },
    })
  },

  onDestroy() {
    offKey()
  },
})
