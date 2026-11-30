// The number settings, for page/settings and page/picker.
// key -> [title, min, max, step, unit] (string ids), as in the Garmin app's settingSpec (source/Menus.mc)
export const SPECS = {
  focus: ['Focus', 5, 90, 5, 'UnitMin'],
  short: ['ShortBreak', 1, 30, 1, 'UnitMin'],
  long: ['LongBreak', 5, 60, 5, 'UnitMin'],
  every: ['LongEvery', 2, 8, 1, 'UnitPomodoros'],
  goal: ['DailyGoal', 1, 30, 1, 'UnitPomodoros'],
}
