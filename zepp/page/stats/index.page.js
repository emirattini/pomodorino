// Statistics: the last 7 days as bars (the goal as a line, focus cut short on top in a dimmer gold), the
// streak, and the week's pomodoros and focus time. The Garmin app's StatsView, simplified.
import { createWidget, widget, align } from '@zos/ui'
import { getDeviceInfo } from '@zos/device'
import { Timer } from '../../shared/timer.js'
import { store, clock } from '../../shared/store.js'
import { COLORS } from '../../shared/theme.js'
import { t, n } from '../../shared/text.js'

Page({
  build() {
    const timer = new Timer(store, clock)
    timer.tick()
    const goal = timer.settings.goal
    const focusMin = timer.settings.focus
    const days = timer.stats.lastDays(7, goal)
    const { width: w, height: h } = getDeviceInfo()
    const s = Math.min(w, h) / 480
    const cx = Math.round(w / 2)
    const cy = Math.round(h / 2)
    const label = (y, hh, size, color, text) =>
      createWidget(widget.TEXT, {
        x: 0, y: Math.round(y), w, h: Math.round(hh), text, text_size: Math.round(size * s), color,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
      })
    label(cy - 175 * s, 40 * s, 24, COLORS.DIM, t('Last7Days'))

    // Bars: full pomodoros in gold (dark gold under the goal), focus cut short on top, in pomodoros.
    const chartW = 300 * s
    const chartH = 170 * s
    const base = cy + 40 * s
    const slot = chartW / 7
    const barW = slot * 0.6
    let max = goal
    days.forEach((d) => (max = Math.max(max, d.count + d.partSec / (focusMin * 60))))
    const letters = t('Weekdays')
    days.forEach((d, i) => {
      const x = Math.round(cx - chartW / 2 + i * slot + (slot - barW) / 2)
      const full = (d.count / max) * chartH
      const part = (d.partSec / (focusMin * 60) / max) * chartH
      const rect = (y, hh, color) =>
        hh >= 1 && createWidget(widget.FILL_RECT, { x, y: Math.round(y), w: Math.round(barW), h: Math.round(hh), radius: 3, color })
      rect(base - 2, 2, COLORS.TRACK)
      rect(base - full, full, d.goal > 0 && d.count >= d.goal ? COLORS.GOAL : 0x806010)
      rect(base - full - part, part, COLORS.GOAL_PART)
      createWidget(widget.TEXT, {
        x: x - 10, y: Math.round(base + 6 * s), w: Math.round(barW) + 20, h: Math.round(30 * s),
        text: letters.charAt(d.weekday), text_size: Math.round(22 * s), color: i === 6 ? 0xffffff : COLORS.DIM,
        align_h: align.CENTER_H, align_v: align.CENTER_V,
      })
    })
    // The goal line across the chart
    createWidget(widget.FILL_RECT, {
      x: Math.round(cx - chartW / 2), y: Math.round(base - (goal / max) * chartH), w: Math.round(chartW), h: 2, color: COLORS.DIM,
    })

    const streak = timer.stats.streak(goal)
    label(cy + 95 * s, 44 * s, 30, COLORS.GOAL, n(streak, 'StreakOne', 'StreakMany'))
    const week = days.reduce((a, d) => a + d.count, 0)
    const mins = timer.stats.focusMinLast(7, focusMin)
    const mm = mins % 60
    label(cy + 140 * s, 36 * s, 22, COLORS.DIM, t('WeekTotal', week, Math.floor(mins / 60), (mm < 10 ? '0' : '') + mm))
  },
})
