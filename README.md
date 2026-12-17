# Pomodorino 🍅

A Pomodoro watch app for Garmin watches, built with Connect IQ. It runs on 45 round, five-button watches:
Forerunner 70 to 970, fēnix 7 / 8 / 9 / E, epix Gen 2, Enduro 3 / 4, Instinct 3 AMOLED and MARQ (the list is in
[`design/store/listing.md`](design/store/listing.md)). Made on a Forerunner 165.

**Get it on the [Connect IQ Store](https://apps.garmin.com/apps/66044958-1f08-4716-bb8c-f1d1efbdf841).**

Free, and it stays free. If it helps you focus, you can [buy me a coffee ☕](https://buymeacoffee.com/emileroutin).

## Features

- **Pomodoro sessions**: focus, short break, and a long break every N pomodoros. Defaults are 25 / 5 / 15 min with a long break every 4.
- **Runs in the background**: the timer is based on wall-clock time. You can exit the app and when a session ends the watch prompts *"Pomodoro done! Break time."*. Tap it to reopen the app. With the app open you get vibration, a tone, and the backlight instead (turn off Settings → Alarm sound for vibration only).
- **Daily goal**: an outer gold ring fills as you complete pomodoros. You also get a streak of consecutive goal days and a 7-day bar chart.
- **Break now**: in the menu during a focus, ends it early and starts a short break. Focus cut short (Break now,
  restart, stop) still counts as time: on the task, in the week's total, and as a dimmer part of the next goal
  segment and chart bar. Only full pomodoros count toward the goal, the streak and the long break.
- **Auto-start (optional)**: the next session starts by itself. It stops after a long break so a forgotten timer doesn't run all night.
- **5 screen styles**: Ember, Drain, Mono, Liquid, Classic. Pick one in Settings → Style, which shows a live preview of each.
- **Glance**: in the watch's widget list: *Pomodorino*, a progress bar in the session's color (red focus, green break, blue long break), and the task being worked on or the most urgent task of the day, with its minutes done out of the estimate (`20/50'`).
- **In 5 languages**: English, Italian, French, German and Spanish, following the watch's language.
- **On-watch settings**: style, focus, short break, long break, long break interval, daily goal, auto-start, alarm sound.
- **Tasks (optional)**: work on today's tasks from Todoist. Pick a task when the app opens and see its title on
  the timer. When you finish, you get *estimated vs actual* time, can complete the task, and the focus time is
  logged on it. A task with an estimate tells you when your focus on it reaches the estimate (*Time's
  up*, also with the app closed) and asks whether to continue or finish. A task that spans several days
  counts every day's time: do 60 minutes of "Write report ~2h" today and the other 60 tomorrow. A
  repeating task counts only today's: handy for a daily timebox like "Study Rust ~90 min". Sessions are queued on the watch while the phone is away. It goes through a small server
  that is already running at `pomodorino.erattini.workers.dev`: users just choose **Connect Todoist**, nothing
  to install. Its code is in [`server/`](server/README.md) (Rust, Cloudflare Workers), for anyone who wants
  to run their own. Spec: [`docs/tasks-spec.md`](docs/tasks-spec.md).

## Controls

| Button | Action |
|---|---|
| START (top right) | Start / pause / resume (button only: screen taps are ignored so a stray touch can't stop the timer) |
| UP (or swipe down) / hold UP | Menu: choose / finish task (task mode), skip break / break now, restart session, stop, settings, connect / disconnect Todoist, credits |
| DOWN (or swipe up) | Statistics (last 7 days, streak): the small arrow at the bottom of the timer points to them |
| BACK | Exit. The timer keeps running and you'll get a prompt when the session ends |

In number pickers and the style picker: UP/DOWN to change, START to save, BACK to cancel.
On the task summary: UP/DOWN to choose *Complete task* or *Continue later*, START to confirm, BACK to go back to the timer.

To work on tasks, choose **Connect Todoist** in the menu. Your phone gets a notification from Garmin Connect:
open it, log in to Todoist, and the watch shows today's tasks a few seconds later. **Disconnect Todoist** in
the same menu removes the link and everything the server stored. How it works, and how to run your own
server instead (optional): [server/README.md](server/README.md).

## Setup (Manjaro / Arch)

The Garmin app is in `garmin/`: the commands and paths in this section are run from there (`cd garmin`).

1. Install the SDK Manager: `yay -S connectiq-sdk-manager`
2. Run `connectiq-sdk-manager` and log in with your Garmin account. Download the latest **SDK**, then under **Devices** download the watches you build for (Forerunner 165, Fenix 7, ...).
3. Build: `./build.sh`. The first run creates a developer key (`developer_key.der`). Keep it, because future builds must be signed with the same key.
4. Try it in the simulator: `./build.sh sim`. For another watch: `./build.sh build fenix7`, `./build.sh sim fenix7`.
   On Manjaro / Arch the simulator doesn't start (it needs `libwebkit2gtk-4.0`, which is no longer packaged).
   Run it in Docker instead, on a hidden screen: `tools/sim.sh image` once, then `tools/sim.sh start`,
   `tools/sim.sh run fenix7`, `tools/sim.sh shot out.png` (see the script for keys and taps).
5. Unit tests: `./build.sh test` (or `./build.sh test fenix7`) builds the tests in `tests/` and runs them in that
   simulator, about 10 seconds. They cover the timer (phases, auto-start, catching up after the app was
   closed), the buttons' actions, what a task session sends (also across days), the statistics and streak,
   and the offline queue. Test builds have no personal server key, so
   they never reach a real server. Test-only code is added by `tests.jungle` and never ships in the app.

Each screen size has its own bitmap fonts: `resources/fonts/` for 390 px, `devices/round-<W>x<W>/` for the
others (240, 260, 280, 360, 416, 454), all made by `tools/build_fonts.sh`. Watches whose launcher icon differs
from their screen size's get their own `devices/<watch>/`. Connect IQ only looks for these folders at the
project root by itself, so `monkey.jungle` lists each one (written by `tools/launcher_icons.py`). To add a watch: add it to
`manifest.xml`, add its screen size to `tools/build_fonts.sh` if it's new, then run `tools/build_fonts.sh` and
`tools/launcher_icons.py` (icons at the size each watch expects).

**Text and translations:** every text the watch shows is in `resources/strings/strings.xml` (English), read
in the code with `Tr.s(Rez.Strings.Id)` (`source/Tr.mc`). The translations are `resources-ita/`, `-fre/`,
`-deu/`, `-spa/` with the same ids; Connect IQ picks one by the watch's language and falls back to English for
a missing id. The styles' own fonts only contain the letters of these languages: a language with other
letters needs them added to `UPPER_X` / `LOWER_X` in `tools/build_fonts.sh`, then `tools/build_fonts.sh`.
Check that longer text fits in the simulator (Settings → Language), on a small screen (`fenix7s`) too.

## Install on the watch (sideload)

1. Connect the watch via USB. On Linux it shows up as an MTP device (via your file manager / gvfs, or `jmtpfs`).
2. Copy `garmin/bin/Pomodorino.prg` to `GARMIN/APPS/` on the watch.
3. Unplug. The app appears in the watch's apps list (START → scroll to *Pomodorino*). You can also add it to your favorites/apps loop.

## Notes & limitations

- Garmin lets background events fire at most **once every 5 minutes**. With a short break under 5 min, the notification for its end may arrive a little late when the app is closed. While the app is open, alerts are always exact.
- The background prompt depends on your watch's notification and Do Not Disturb settings. Alarm sound only applies while the app is open.
- Pomodoros are counted on the day they finish. Changing the daily goal updates today but not past days.
- Task mode needs the phone connected to fetch tasks. Without it, the last list is shown and finished sessions wait
  in a queue (up to 50) until the phone is back. The app asks for the *Communications* permission for this.
- The credits screen and the server's web pages (connecting Todoist) are in English only.
- Settings and history are stored on the watch. Reinstalling the app with a different developer key or app ID will reset them.

## Project layout

```
garmin/                       the Garmin (Connect IQ) app: build.sh, manifest.xml, monkey.jungle
server/                       Rust proxy for task managers (Cloudflare Workers), see server/README.md
zepp/                         the Amazfit (Zepp OS) app, started: see zepp/README.md
site/                         the website (GitHub Pages)
design/                       icons, mockups, store listing and images, and the scripts that make them
docs/                         notes: next moves, the task integration spec (Italian), the auth flow
```

Inside `garmin/`:

```
source/PomoEngine.mc          timer state machine (shared with background)
source/PomoServiceDelegate.mc background service: wake prompt at session end
source/PomoController.mc      foreground state, actions, alerts
source/Stats.mc               daily history, streak
source/MainView.mc            main screen (draws the chosen style) + button handling
source/Styles.mc              style registry, frame data, shared drawing helpers
source/styles/                the 5 styles
source/StylePicker.mc         live style preview picker
source/Theme.mc               colors and text helpers
source/Tr.mc                  text in the watch's language (resources/strings, resources-<lang>/)
source/StatsView.mc           7-day chart
source/Menus.mc               main & settings menus
source/NumberPicker.mc        number picker for settings
source/CreditsView.mc         credits for the icon photo and fonts
source/TaskSync.mc            server requests, offline queue of finished sessions, task list cache
source/PairView.mc            "Connect Todoist": pairing code, phone notification, waiting for the login
source/Glance.mc              the glance in the widget list (runs in 64 KB, reads Storage only)
source/TaskViews.mc           task list, loading screen, estimated-vs-actual summary
resources/settings/           phone settings (own server URL and key, optional)
resources/strings/            every text the watch shows, in English; translations in resources-ita/,
                              resources-fre/, resources-deu/, resources-spa/
resources/fonts/              bitmap fonts, generated by tools/build_fonts.sh from tools/fonts/ (all SIL OFL)
devices/                      fonts per screen size and launcher icons per watch (generated, see Setup)
tests/                        unit tests, (:test) functions run in the simulator (./build.sh test)
tools/                        fonts, launcher icons, the simulator in Docker (sim.sh)
```

Inside `design/`: `icons/`, `variants/` (animated style mockups), `store/` (Connect IQ Store listing text,
screenshots, hero and cover images), and `tools/` with the scripts that make them (`variants.py`,
`photo_icon.py`, `screens.py`, `hero.py`, `cover.py`, `store_icons.py`).

## Credits

- **Made by** emileroutin. Source: [github.com/emirattini/pomodorino](https://github.com/emirattini/pomodorino).
- **Launcher icon:** photo by Luc Viatour / https://Lucnix.be, from
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tomates_cerises_Luc_Viatour.jpg),
  licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
  Changes: background removed, cropped and resized. The icon (`garmin/resources/drawables/launcher_icon.png`,
  `design/icons/photo/vine_single_*`) is therefore also licensed CC BY-SA 3.0.
- **Fonts** (all [SIL Open Font License 1.1](https://openfontlicense.org), licence texts in `garmin/tools/fonts/OFL-*.txt`):
  Bebas Neue © 2010 Dharma Type; JetBrains Mono © 2020 The JetBrains Mono Project Authors;
  Outfit © 2021 The Outfit Project Authors; Playfair Display © 2017 The Playfair Display Project Authors
  (Reserved Font Name "Playfair Display"); Noto Sans © 2022 The Noto Project Authors.
  The app bundles bitmap versions of these fonts under the names Timer*/Label*/Small*.


## License

The code is under the [PolyForm Noncommercial License 1.0.0](LICENSE): you're free to use, study, change
and share it for any noncommercial purpose (personal use, learning, hobby projects, nonprofits). Selling it,
or using it in a commercial product or service, isn't allowed. For anything commercial, open an issue and ask.

Versions published before this change (up to commit `791f9f5`) were under the MIT License and stay so.
Photos, the icon and the fonts keep their own licenses, listed in Credits above and in
`design/icons/photo/credits.json`.
