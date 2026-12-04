# Next moves

Where Pomodorino stands (1 December 2026) and what to do next, in order.

**Today:** a Connect IQ watch app for 45 round, five-button Garmin watches, with a glance and tasks from
Todoist. Anyone can connect their Todoist through the hosted server (`pomodorino.erattini.workers.dev`,
Rust on Cloudflare Workers + D1). Version 1.1.0 is **approved and in the Connect IQ Store** ([its page](https://apps.garmin.com/apps/66044958-1f08-4716-bb8c-f1d1efbdf841), 1 December 2026).

**Done since the first plan:**
- Server CI: `cargo fmt` / `clippy` / `test` on every change, deploys from `main` after one approval on
  GitHub (`.github/workflows/server.yml`, environment `production`).
- Uptime check twice a day (`.github/workflows/uptime.yml`): GitHub emails you if the server is down or over
  the free plan's daily requests (Cloudflare error 1027).
- 45 watches: fonts per screen size and icons per watch in `garmin/devices/` (see the README's Setup).
- Store listing, screenshots, hero and cover images (`design/store/`); website on GitHub Pages (`site/`).

**The reusable part** is the server and its watch API ([`tasks-spec.md`](tasks-spec.md) §5, pairing in
[`auth-flow.html`](auth-flow.html)). Any watch that can make HTTP requests and open a link on the phone can
use them as they are. Every other platform needs its own watch app.

## The order I'd go in

| # | Move | Why now | Size |
|---|---|---|---|
| 1 | Monitoring on Cloudflare (done: logs on, uptime check) | strangers depend on the server now that the app is in the store | done |
| 2 | Unit tests on the watch (started) | 45 watches and a timer that runs in the background: the logic must not regress | as you go |
| 3 | Now that it's approved: watch reviews and issues | the first users tell you what to do next | ongoing |
| 4 | Translations (done: Italian, French, German, Spanish) | in the next release, 1.2 | |
| 5 | A second task app (TickTick or Microsoft To Do) | the server is built for it (`TaskProvider`); widens who can use it | a few days each |
| 6 | A second watch platform: **Amazfit (Zepp OS), started** (`zepp/`, runs in the simulator; paused), then maybe Wear OS | more users; the server is reused | weeks (new app) |
| – | Phone app, Apple Watch, other sport watch brands | see below: not worth it yet, or not possible | |

---

## 1. Monitoring on Cloudflare

The free plan has no bill to run up: past 100,000 requests a day the Worker answers with error 1027 until
midnight UTC. The uptime check already notices that. What's missing is seeing *why* something fails.

- **Workers Logs:** done: `[observability] enabled = true` in `server/wrangler.toml`. Every request
  and every `console_log!` becomes searchable in the dashboard (Workers → pomodorino → Logs), kept for a few
  days. Included in the free plan.
- **Notifications:** none to set. Cloudflare's notification list (dashboard → Alerts) has nothing for
  Workers or D1 on any plan: no weekly summary, no usage alert. The uptime check covers being down or over
  the daily limit; for the trend, look at the Worker's **Metrics** tab (Workers & Pages → pomodorino) now
  and then.
- **Cleanup:** done: the old KV namespace from before D1 is deleted.

## 2. Unit tests on the watch

**Started:** `garmin/build.sh test` runs 55 tests in the simulator (`garmin/tests/`): the session engine (`PomoEngine`),
the controller (`PomoController`: buttons, settings, what a task session sends, a task across days, with a
clock the test sets), the statistics and streak (`Stats`), the offline queue and cached list (`TaskSync`).
Next: add a test with every bug fix. Running them in CI would need the SDK there (see below).

**The watch app in CI: later, optional.** CI could check that the app compiles and attach the `.iq` to a
GitHub release. That needs the Connect IQ SDK in CI (its download sits behind a license prompt; community
Docker images exist) and your developer key as a secret. Garmin has no upload API, so publishing to the store
stays manual either way.

## 3. Now that it's in the store

- Donations: the Buy Me a Coffee link is in the README; add it to the store description and the server's home
  page if Garmin's store rules allow links there.
- Ask users which task app to support next (store reviews, a GitHub discussion) rather than guessing.
- **More watches** if people ask: touch watches with two buttons (Venu, vivoactive: taps and swipes where the
  buttons are missing), MIP screens with 64 colors, monochrome Instinct, rectangular screens. Test each in
  the simulator (149 device profiles are installed) before adding it to `manifest.xml`.

### Battery (later)

From reading the code, 2 December 2026; not measured yet. With the app closed it costs practically nothing:
one background wake-up at each session end (and one for Time's up). With the app open, a tick every second
redraws the screen; no sensors, no storage writes, no network in it. Two small wastes:

1. **The tick redraws whatever is on top**: menu, statistics, pickers get repainted every second for
   nothing. Fix: tick (or request the redraw) only while the timer screen is showing. A few lines.
2. **The tick probably keeps going with the screen off**, if the app is left open. Connect IQ only tells
   watch faces when the screen sleeps, so there's no clean fix; pressing BACK after START is the habit
   that costs nothing (the timer and its notification keep working).

Measure before changing anything (the simulator has no battery model): on the watch, note the battery %
over 2 quiet hours on the watch face, then over 2 hours with Pomodorino open and a timer running. A
percent or two of difference is nothing to fix; several percent per hour would make the tick worth work.

## 4. Translations

**Done** for 1.2: Italian, French, German and Spanish (`garmin/resources-ita/`, `-fre/`, `-deu/`, `-spa/`), with the
accented letters added to the styles' fonts; checked in all five styles on 390 and 240 px screens. Still in
English: the credits screen and the server's pages (connect, privacy). Before the release, have a native
speaker read each file, including the three Time's up texts added on 2 December (`WakeTimeUp`, `TimeUp`,
`TodayMin`). The store listing could be translated too (`design/store/`).

## 5. Other task apps

**Verdict: yes, one at a time.** The server already has the seams:
- the `TaskProvider` trait in `server/src/providers/`
- a `provider` column on users
- an OAuth module

Per app: register an OAuth app, write the adapter (today's tasks, log the minutes, complete), then add a
provider choice to the connect page ("Connect with Todoist / TickTick / ..."). The watch menu item becomes
"Connect tasks".

| App | Public API + OAuth | Today's list | Log minutes | Complete | Notes | Priority |
|---|---|---|---|---|---|---|
| **TickTick** | yes (Open API) | needs checking | needs checking | yes | popular with Pomodoro users (it has its own timer) | **high**, if the API covers it |
| **Microsoft To Do** | yes (Microsoft Graph) | due-date filter | in the task's notes | yes | large user base, free | **high** |
| **Google Tasks** | yes | due-date filter | in the notes | yes | very few fields; Google requires an app verification for public use | medium |
| **ClickUp, Jira** | yes | via filters | **as real time entries** | yes | for professionals: focus time becomes logged work time | medium |
| **Notion** | yes | depends on each user's database | as a property | as a property | each user would have to map their fields | low |
| **Things, Apple Reminders** | no web API | | | | not possible from a server | no |

Each one also needs a line on the privacy page.

## 6. Other watch brands

**Verdict: Wear OS is the one to do, after Garmin is in good shape.** Each brand is a new app in a new
language. Only the server, the API and the design carry over.

| Platform | Apps from others? | Language | Verdict |
|---|---|---|---|
| **Wear OS** (Pixel Watch, Galaxy Watch, OnePlus, TicWatch) | yes, Google Play | Kotlin, Compose for Wear OS | **next platform**: biggest open one; tiles work like glances; it can open a link on the phone, so the pairing flow works as it is |
| **Apple Watch** | yes, App Store | Swift, SwiftUI | later: needs a Mac and the $99/year developer program, usually with an iPhone companion app |
| **Amazfit (Zepp OS)** | yes, Zepp store | JavaScript | **started** in `zepp/`, paused (see below). Zepp OS has its own built-in Pomodoro app, so tasks and styles are what sets this one apart |
| **Huawei (HarmonyOS)** | yes, AppGallery | ArkTS | not now: mostly regional |
| **Fitbit** | platform winding down in favour of Wear OS | | no |
| **Polar, Coros, Suunto** | no general on-watch apps (Suunto's SuuntoPlus is limited to workouts) | | not possible |

### Amazfit: where it stands (30 Nov 2026)

Version 0.1 runs in the Zepp OS Simulator (Amazfit Balance, round 480 px):

- **Works:** start/pause by tapping the time; the progress ring and countdown; the menu (Break now, restart,
  stop); settings and the −/+ picker (a new length applies to the next phase); the 7-day statistics, with
  focus cut short counted; back by swiping from the left edge; the lower button opens the statistics.
- **Doesn't work yet: the notification when a phase ends with the app closed.** A break left running past
  its end showed nothing, and the notification list stayed empty. Not yet known whether the alarm isn't
  set (leaving with the Home button may skip the page's `onDestroy`), set but not running
  `app-service/alarm.js`, or not supported by the simulator.
- On Balance the upper button is the system Home key: it closes the app, so start/pause is a tap only.

Left to do, in order:

1. The closed-app notification (above).
2. `zepp/README.md`: add the simulator setup notes (below).
3. Try a square screen (Active 2 Square) and a small one.
4. Todoist: a side service on the phone calling the server, a "Connect Todoist" link in the Zepp app's
   settings for Pomodorino, and a "type your code" form on the server's `/connect` in case that link
   doesn't open the phone's browser.
5. The other four screen styles, then the widget (Zepp OS's glance).
6. Before publishing: register the app on the Zepp Open Platform for a real app ID (`app.json` has 20001,
   the Zeus templates' placeholder; 1000001 is reserved by the firmware and silently doesn't install), and
   find a tester with a real Amazfit watch.

Simulator on Manjaro (v2.1.2, unpacked from the .deb to `~/.local/opt/zepp-simulator`, started with
`--no-sandbox`): its QEMU (`resources/firmware/qemu_linux/qemu-system-arm`) needs `chmod +x`, and
`libsasl2.so.2` linked to the system's `libsasl2.so.3` in `qemu_linux/lib/`. In the simulator: log in,
download a watch, pick it in the top-right list, press Emulator; then `npx zeus dev` in `zepp/`.

Before starting Wear OS, freeze the watch API: changes only add fields, never remove or rename. Then every
app version on every platform keeps working against one server.

## A phone app

**Verdict: not now.** Phone Pomodoro timers are a crowded market (TickTick, Forest, Todoist
integrations...). Pomodorino's point is the timer on the wrist with the phone in a drawer. Something worth
considering later instead: a small **web page with your statistics** (focus time per task and per day), built
from data the server already stores.
