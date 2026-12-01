// The timer screen: a ring for the phase's progress, the time left, the phase, and the day's goal.
// Tap the time (or press SELECT / UP, on watches that have them) to start or pause; the button below the
// time opens the menu; the lower button opens the statistics. On Balance the upper button is the system's
// Home key, which apps don't get.
// While it's open it alerts by itself; when it closes it sets an alarm for the end of the running phase
// (app-service/alarm.js notifies then).
import { createWidget, deleteWidget, widget, align, prop, event } from '@zos/ui'
import { getDeviceInfo } from '@zos/device'
import { onKey, offKey, KEY_SELECT, KEY_UP, KEY_DOWN, KEY_SHORTCUT, KEY_EVENT_CLICK } from '@zos/interaction'
import { push } from '@zos/router'
import { setWakeUpRelaunch } from '@zos/display'
import { Vibrator, VIBRATOR_SCENE_DURATION } from '@zos/sensor'
import * as E from '../../shared/engine.js'
import { Timer } from '../../shared/timer.js'
import { store, clock, syncZone } from '../../shared/store.js'
import { cancelWake, scheduleWake } from '../../shared/wake.js'
import { mmss, clockText } from '../../shared/format.js'
import { t, n } from '../../shared/text.js'
import { COLORS, phaseColor, phaseTitle } from '../../shared/theme.js'

let timer = null
let ui = null
let ticker = null
let seenRev = 0
let ticks = 0

// The texts the background service shows: it can't read page/i18n, so they're kept in storage for it.
function keepWakeTexts() {
  const keys = ['WakeBreakWaits', 'WakeBreakStarted', 'WakeLongWaits', 'WakeLongStarted', 'WakeFocusWaits',
    'WakeFocusStarted', 'ActionStart']
  const texts = {}
  keys.forEach((k) => (texts[k] = t(k)))
  store.set('texts', texts)
}

function buzz() {
  const v = new Vibrator()
  v.start({ mode: VIBRATOR_SCENE_DURATION })
}

function layout() {
  const { width: w, height: h } = getDeviceInfo()
  const cx = Math.round(w / 2)
  const cy = Math.round(h / 2)
  const size = Math.min(w, h)
  const ring = Math.round(size * 0.035) // line width
  const r = Math.round(size / 2 - ring * 1.5) // ring radius, to the middle of the line
  return { w, h, cx, cy, size, ring, r }
}

function build() {
  const L = layout()
  const arc = (color, end) =>
    createWidget(widget.ARC, {
      x: L.cx - L.r,
      y: L.cy - L.r,
      w: L.r * 2,
      h: L.r * 2,
      start_angle: -90,
      end_angle: end,
      line_width: L.ring,
      color,
    })
  const text = (y, hgt, size, color) =>
    createWidget(widget.TEXT, {
      x: 0,
      y: Math.round(y - hgt / 2),
      w: L.w,
      h: hgt,
      text: '',
      text_size: size,
      color,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
    })
  const s = L.size / 480
  ui = {
    track: arc(COLORS.TRACK, 270),
    progress: arc(COLORS.FOCUS, -90),
    phase: text(L.cy - 105 * s, 44 * s, Math.round(30 * s), COLORS.FOCUS),
    time: text(L.cy - 10 * s, 120 * s, Math.round(104 * s), 0xffffff),
    status: text(L.cy + 70 * s, 40 * s, Math.round(28 * s), COLORS.DIM),
    goal: text(L.cy + 120 * s, 40 * s, Math.round(26 * s), COLORS.GOAL),
  }
  // The time is the START button for touch.
  ui.time.addEventListener(event.CLICK_UP, () => startPause())
  ui.menu = createWidget(widget.BUTTON, {
    x: L.cx - Math.round(60 * s),
    y: Math.round(L.cy + 150 * s),
    w: Math.round(120 * s),
    h: Math.round(56 * s),
    radius: Math.round(28 * s),
    normal_color: 0x222222,
    press_color: 0x444444,
    text: '...',
    text_size: Math.round(28 * s),
    click_func: () => push({ url: 'page/menu/index.page' }),
  })
}

function draw() {
  const ph = timer.phase()
  const col = phaseColor(ph)
  const running = timer.isRunning()
  ui.progress.setProperty(prop.MORE, { end_angle: -90 + Math.round(360 * timer.progress()), color: col })
  ui.phase.setProperty(prop.MORE, { text: (timer.isPaused() ? t('Paused') : phaseTitle(ph)).toUpperCase(), color: col })
  ui.time.setProperty(prop.MORE, { text: mmss(timer.remaining()), color: running || ph === E.IDLE ? 0xffffff : 0xbbbbbb })
  let status = t('StatusTapStart')
  if (running) status = t('StatusUntil', clockText(timer.endsAt()))
  else if (timer.isPaused()) status = t('StatusPaused')
  ui.status.setProperty(prop.TEXT, status)
  const goal = timer.settings.goal
  let line = t('GoalToday', timer.stats.todayCount(), goal)
  const streak = timer.stats.streak(goal)
  if (streak > 0) line += '  ·  ' + n(streak, 'DayStreakOne', 'DayStreakMany')
  ui.goal.setProperty(prop.TEXT, line)
}

function startPause() {
  timer.toggle()
  buzz()
  draw()
}

function onTick() {
  if (++ticks % 60 === 0) syncZone() // the zone can change while the screen stays open (DST, travel)
  // The menu and the settings change the timer through their own copy: then start again from storage.
  const rev = store.get('rev') || 0
  if (rev !== seenRev) {
    seenRev = rev
    timer = new Timer(store, clock)
  }
  if (timer.tick() !== null) buzz()
  draw()
}

Page({
  onInit() {
    setWakeUpRelaunch({ relaunch: true }) // the screen comes back to the timer, not the watch face
    timer = new Timer(store, clock)
    seenRev = store.get('rev') || 0
    timer.tick() // catch up on what happened while closed, silently
    cancelWake(store) // while open, the page alerts by itself
    keepWakeTexts()
  },

  build() {
    build()
    draw()
    ticker = setInterval(onTick, 1000)
    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent !== KEY_EVENT_CLICK) return false
        if (key === KEY_SELECT || key === KEY_UP) {
          startPause()
          return true
        }
        if (key === KEY_DOWN || key === KEY_SHORTCUT) {
          push({ url: 'page/stats/index.page' })
          return true
        }
        return false
      },
    })
  },

  onDestroy() {
    if (ticker !== null) clearInterval(ticker)
    offKey()
    timer.save()
    scheduleWake(store, timer)
    if (ui) Object.values(ui).forEach((wd) => deleteWidget(wd))
    ui = null
  },
})
