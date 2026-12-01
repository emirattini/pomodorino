# Pomodorino for Amazfit (Zepp OS)

The Garmin app's timer for Amazfit watches with Zepp OS 3.0 or later (Balance, Active, T-Rex 3, Cheetah,
Bip 6, GTR 4 / GTS 4, Falcon...). **Version 0.1: runs in the simulator (Balance), not yet tried on a watch.** The notification when a
phase ends with the app closed doesn't show yet; see docs/next-moves.md.

What's in 0.1: focus, short and long breaks with the same rules as on Garmin (`shared/engine.js` is a port
of `source/PomoEngine.mc`), Break now, restart, stop, the settings, the daily goal, streak and 7-day chart,
a notification when a phase ends with the app closed (with a Start button for the next one), and the
five languages. Not yet: Todoist tasks, the other four screen styles, the glance (a widget on Zepp OS).

## Setup

```
cd zepp
npm install --ignore-scripts   # Zeus CLI, ZML, type definitions (in node_modules/)
npm test                        # the timer, statistics and text logic, in Node
npx zeus build                  # dist/*.zab, for every Zepp OS screen (no account needed)
```

To run it: `npx zeus dev` with the Zepp OS Simulator open (Linux .deb on
[docs.zepp.com](https://docs.zepp.com/docs/guides/tools/simulator/download/)), or `npx zeus preview` and
scan the QR code in the Zepp app (Profile → your watch → Developer Mode). Both need a Zepp developer account
(`npx zeus login`). Publishing needs an app ID from the Zepp Open Platform in `app.json` (now a
placeholder, 20001, as in Zeus's templates: 1000001 is reserved by the watch firmware and silently doesn't
install).

Texts: `page/i18n/*.po` are made from the Garmin app's strings by `tools/zepp_i18n.py`; run it after
changing a `strings.xml`. Strings only this app uses are in that script.

## Layout

```
app.json                 targets (round and square screens), permissions, pages, the background service
shared/engine.js         timer rules (port of source/PomoEngine.mc), no Zepp OS API: tested in Node
shared/stats.js          history, streak, focus time (port of source/Stats.mc)
shared/timer.js          the timer's actions (port of the timer part of source/PomoController.mc)
shared/store.js          storage (JSON in localStorage) and clock for the above
shared/wake.js           the alarm for the end of the running phase
page/timer/              the timer screen; tap the time (or SELECT / UP where the watch has them) to start or pause
page/menu/, settings/, picker/, stats/
app-service/alarm.js     runs when a phase ends with the app closed: notification, next alarm
tests/                   node --test
```
