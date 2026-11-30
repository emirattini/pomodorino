// Text in the watch's language: page/i18n/<language>.po, made from the Garmin app's strings
// (tools/zepp_i18n.py). t('GoalToday', 3, 8) -> "3 / 8 today".
import { getText } from '@zos/i18n'
import { fill } from './format.js'

export function t(key, ...args) {
  return fill(getText(key), args)
}

// The singular string for 1, the plural one otherwise, with n in it.
export function n(count, one, many) {
  return t(count === 1 ? one : many, count)
}
