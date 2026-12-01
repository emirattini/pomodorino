import { local } from './tz.js'

// "$1$ / $2$ today" with the values filled in: the same placeholders as the Garmin app's strings, since
// page/i18n/*.po are made from them (tools/zepp_i18n.py).
export function fill(s, args) {
  let out = s
  args.forEach((a, i) => {
    out = out.split('$' + (i + 1) + '$').join(String(a))
  })
  return out
}

// "05:00"
export function mmss(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s
}

// "14:25" (24 h); `t` in epoch seconds, local time.
export function clockText(t) {
  const d = local(t)
  const m = d.getUTCMinutes()
  return d.getUTCHours() + ':' + (m < 10 ? '0' : '') + m
}
