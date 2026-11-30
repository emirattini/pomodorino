// Colors and phase names, the same as the Garmin app's source/Theme.mc.
import * as E from './engine.js'
import { t } from './text.js'

export const COLORS = {
  FOCUS: 0xff5544,
  SHORT: 0x44dd88,
  LONG: 0x44aaff,
  GOAL: 0xffb000,
  GOAL_PART: 0x8c6100,
  TRACK: 0x2a2a2a,
  DIM: 0x8a8a8a,
}

export function phaseColor(ph) {
  if (ph === E.SHORT_BREAK) return COLORS.SHORT
  if (ph === E.LONG_BREAK) return COLORS.LONG
  return COLORS.FOCUS
}

export function phaseTitle(ph) {
  if (ph === E.FOCUS) return t('Focus')
  if (ph === E.SHORT_BREAK) return t('ShortBreak')
  if (ph === E.LONG_BREAK) return t('LongBreak')
  return 'Pomodorino'
}
