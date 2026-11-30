// A scrolling list of [title, line below] items for the menu and the settings, sized to the screen.
import { createWidget, widget } from '@zos/ui'
import { getDeviceInfo } from '@zos/device'

export function showList(items, onClick) {
  const { width, height } = getDeviceInfo()
  const s = Math.min(width, height) / 480
  const x = Math.round(width * 0.1) // keeps the items inside a round screen's edge
  const w = width - 2 * x
  const pad = Math.round(24 * s)
  return createWidget(widget.SCROLL_LIST, {
    x,
    y: 0,
    w,
    h: height,
    item_space: Math.round(10 * s),
    item_config: [
      {
        type_id: 1,
        item_height: Math.round(100 * s),
        item_bg_color: 0x1c1c1c,
        item_bg_radius: Math.round(24 * s),
        text_view: [
          { x: pad, y: Math.round(12 * s), w: w - 2 * pad, h: Math.round(44 * s), key: 'title', color: 0xffffff, text_size: Math.round(32 * s) },
          { x: pad, y: Math.round(56 * s), w: w - 2 * pad, h: Math.round(34 * s), key: 'sub', color: 0x8a8a8a, text_size: Math.round(24 * s) },
        ],
        text_view_count: 2,
      },
    ],
    item_config_count: 1,
    // A first, empty row of space so the first item isn't cut by a round screen's top
    data_array: [{ title: '', sub: '' }, ...items.map((i) => ({ title: i[0], sub: i[1] || '' }))],
    data_count: items.length + 1,
    item_click_func: (list, index) => {
      if (index > 0) onClick(index - 1)
    },
  })
}
