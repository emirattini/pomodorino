# Connect IQ Store listing

Copy the parts below into the fields of the upload form at https://apps.garmin.com/developer/.

## App name

Pomodorino

## Type / category

Watch App, Productivity (or Tools)

## Devices

45 watches, all round with five buttons (the list in `manifest.xml`):

- **Forerunner**: 70, 165, 165 Music, 170, 170 Music, 255, 255 Music, 265, 265S, 570 (42 and 47 mm), 955 / Solar,
  965, 970
- **fēnix**: 7S, 7, 7X (also quatix 7, quatix 7X Solar, tactix 7, Enduro 2), 7S Pro, 7 Pro, 7X Pro (also the
  Solar Editions without Wi-Fi), 8 (43, 47, 51 mm, Pro, Solar; also tactix 8, quatix 8), 9 (43, 47, 51 mm, Pro,
  Pro Solar), fēnix E
- **epix**: Gen 2, Pro Gen 2 (42, 47, 51 mm; also quatix 7 Pro, D2 Mach 1 Pro, tactix 7 AMOLED)
- **Enduro**: 3, 4
- **Instinct**: 3 AMOLED (45 and 50 mm)
- **MARQ**: Gen 2 (all editions, Aviator), Gen 3

## Description

A pomodoro timer for your wrist, with your Todoist tasks. Focus for 25 minutes, take a short break, and after four rounds a long one. All the times can be changed on the watch.

Work on your tasks (optional, needs a free Todoist account)
- Connect Todoist once from your phone: no typing on the watch.
- Pick one of today's tasks and the timer runs on it. The time you focus is added to the task as a comment.
- At the end, see estimated vs actual time, then complete the task or keep it for later. Write an estimate in the task title, like "Report ~1h30", or use Todoist's duration.
- Time's up: when your focus on a task reaches its estimate, the watch tells you, even with the app closed. A task can take several days: the estimate counts every day's time.
- Left a task open overnight? Each day's time goes to Todoist separately, and the next morning the app asks if you're still on it.
- No phone nearby? Sessions wait on the watch and are sent later.

The timer
- Keeps running after you leave the app. When a session ends, the watch buzzes and asks you to open Pomodorino again.
- A daily pomodoro goal, a streak of days you reached it, and a chart of the last 7 days.
- Five watch-face styles to choose from: Ember, Drain, Mono, Liquid and Classic.
- Optional auto-start of the next session.
- Break now: end a focus early and take a break. The time still counts.
- Alarm sound can be turned off, for vibration only.
- In English, Italian, French, German and Spanish, following the watch's language.
- START is button-only. Taps on the screen are ignored, so a stray touch can't pause your timer.

Controls: START starts, pauses and resumes. UP opens the menu (tasks, skip break, restart, settings, Connect Todoist). DOWN shows the statistics.

Privacy: tasks go through Pomodorino's server, which keeps only what Todoist can't store (minutes spent per task). Details: https://pomodorino.erattini.workers.dev/privacy
Pomodorino is not created by, affiliated with, or supported by Doist.

Keep cooking!

Enjoying it? Buy me a coffee: https://buymeacoffee.com/emileroutin

Credits
Made by emileroutin. Source code (PolyForm Noncommercial 1.0.0, free for noncommercial use): https://github.com/emirattini/pomodorino
Icon and store image: tomato photo by Luc Viatour / https://Lucnix.be (Wikimedia Commons), licensed CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Changes: background removed, cropped and resized. The icon is shared under the same licence.
Fonts (SIL Open Font License 1.1, https://openfontlicense.org): Bebas Neue © 2010 Dharma Type; JetBrains Mono © 2020 The JetBrains Mono Project Authors; Outfit © 2021 The Outfit Project Authors; Playfair Display © 2017 The Playfair Display Project Authors; Noto Sans © 2022 The Noto Project Authors.

## Short description

The same, for skimmers (about 750 characters). Use this one or the full one above.

A pomodoro timer for your wrist, with your Todoist tasks.

• Focus 25 minutes, break 5, a long break every four. All times can be changed on the watch.
• Connect Todoist from your phone, pick one of today's tasks, and your focus time is added to it.
• Give a task an estimate ("Report ~1h30"): the watch tells you when you reach it, and at the end shows estimated vs actual.
• Keeps running in the background: the watch buzzes when it's break time.
• Daily goal, streaks, a 7-day chart, and five styles to choose from.
• In English, Italian, French, German and Spanish.

START starts and pauses, UP opens the menu, DOWN shows your stats.

Todoist is optional and works with a free account. Privacy: https://pomodorino.erattini.workers.dev/privacy
Pomodorino is not created by, affiliated with, or supported by Doist.

Keep cooking! Enjoying it? Buy me a coffee: https://buymeacoffee.com/emileroutin

## What's new (version 1.2.1)

- Forerunner 165 and 165 Music: the end of a session now beeps too (before, it only vibrated).
- Alarm sound: turn it off in Settings for vibration only. Thanks to carsio for this one!
- Time's up now counts a task's time across days: start "Report ~2h" today, finish it tomorrow. A repeating
  task still counts only today's.

Version 1.2.0: in Italian, French, German and Spanish; Time's up when a task's focus reaches its estimate;
Break now; the statistics with DOWN.

Version 1.1.0: 45 watches, and Todoist tasks on the watch with the time spent added to each task.

Version 1.0.0: first release (Forerunner 165).

## Files

- App package: `garmin/bin/Pomodorino.iq` (build with `garmin/build.sh release`)
- Hero image (1440x720): `design/store/hero_task.jpg` (Drain timing a task, the finish screen with estimated
  vs actual behind; made with `design/tools/hero.py OUT.jpg --task`; JPEG to stay under 150 KB). Before it:
  `design/store/hero_tasks.png` (today's tasks + Drain, 1.1.0; `design/tools/hero.py OUT --tasks`). Earlier: `design/store/hero.png` (Ember + Liquid) or
  `design/store/hero_drain_mono.png`, made with `design/tools/hero.py OUT [FRONT BACK]`
- Cover image (500x500): one of `design/store/covers/cover_<style>.png` (comparison: `cover_sheet.png`),
  made with `design/tools/cover.py design/store/covers`
- Icons for the store on the watch ("App Store on Device", optional, 128x128): `design/store/device_icons/`:
  `icon_128_full.png` in the 24-bit color slot, `icon_128_64colors.png` in the 64 color slot. Made with
  `design/tools/store_icons.py`.
- Icon: the store takes it from the app package. If the form asks for a bigger image, the original photo is on
  Wikimedia Commons (File:Tomates_cerises_Luc_Viatour.jpg) and can be cut out again with `design/tools/photo_icon.py`.
- **Screenshots, the 5 the store allows (500x500, uploaded 4 December 2026):** `design/store/framed/shot_<n>_<name>.jpg` (JPEG: the store takes images under 150 KB), the
  app's screens inside a drawn Forerunner 165 (no logo) on a deep red background, with an English caption: the timer on a task
  (Ember), three styles (Liquid, Drain, Classic), today's tasks, estimated vs actual, the statistics. Made
  with `design/tools/mockups.py design/store/framed` from the screens below.
- Screenshots (390x390): `design/store/screens/screen_<n>_<name>.png`.
  - 1-6: one per style plus the statistics screen, made with `design/tools/screens.py design/store/screens` from a
    port of the styles' drawing code and the app's own fonts.
  - 7-11, the Todoist features: today's tasks, the timer on a task, estimate vs actual at the end, "Still
    working on" on a new day, connecting from the phone. Real captures from the simulator
    (`garmin/tools/sim.sh`, Forerunner 165) with the server's demo tasks.
