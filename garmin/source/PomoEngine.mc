import Toybox.Application;
import Toybox.Background;
import Toybox.Lang;
import Toybox.Time;

// Pure timer logic, shared by the foreground app and the background service.
// The timer is based on wall-clock end times, so it keeps "running" while the
// app is closed: whenever we look at it again we roll the state forward.
(:background)
module PomoEngine {

    const IDLE = 0;
    const FOCUS = 1;
    const SHORT_BREAK = 2;
    const LONG_BREAK = 3;

    const KEY_STATE = "state";
    const KEY_SETTINGS = "settings";

    function merge(defaults as Dictionary, key as String) as Dictionary {
        var stored = Application.Storage.getValue(key);
        if (stored instanceof Dictionary) {
            var keys = defaults.keys();
            for (var i = 0; i < keys.size(); i++) {
                var v = stored.get(keys[i]);
                if (v != null) {
                    defaults.put(keys[i], v);
                }
            }
        }
        return defaults;
    }

    function loadSettings() as Dictionary {
        return merge({
            "focus" => 25,   // minutes
            "short" => 5,    // minutes
            "long" => 15,    // minutes
            "every" => 4,    // long break after N pomodoros
            "goal" => 8,     // daily pomodoro target
            "auto" => false, // auto-start next session
            "sound" => true, // a tone with the vibration when a session ends (off: vibration only)
            "style" => 0     // main screen style (see Styles.mc)
        }, KEY_SETTINGS);
    }

    // ph:  current phase
    // run: counting down towards "end" (epoch seconds)
    // rem: seconds left when not running
    // rdy: not running and not yet started (vs. paused)
    // cyc: pomodoros completed in the current set (resets after long break)
    // len: full length of the current phase in seconds, fixed when it starts (0: not known, use the settings).
    //      A setting changed mid-phase applies from the next phase, so this one keeps its own length.
    function loadState() as Dictionary {
        return merge({
            "ph" => IDLE,
            "run" => false,
            "end" => 0,
            "rem" => 0,
            "rdy" => true,
            "cyc" => 0,
            "len" => 0
        }, KEY_STATE);
    }

    function duration(phase as Number, settings as Dictionary) as Number {
        if (phase == SHORT_BREAK) {
            return (settings["short"] as Number) * 60;
        }
        if (phase == LONG_BREAK) {
            return (settings["long"] as Number) * 60;
        }
        return (settings["focus"] as Number) * 60;
    }

    // Length of the phase in progress: the one it started with, else the settings' (states saved before "len").
    function length(state as Dictionary, settings as Dictionary) as Number {
        var len = state["len"];
        var ph = state["ph"] as Number;
        return (ph != IDLE && len instanceof Number && len > 0) ? len : duration(ph, settings);
    }

    // Puts `phase` at its full length from the settings: running from `at`, or waiting for START.
    function begin(state as Dictionary, settings as Dictionary, phase as Number, at as Number, run as Boolean) as Void {
        var dur = duration(phase, settings);
        state["ph"] = phase;
        state["len"] = dur;
        state["rem"] = dur;
        state["run"] = run;
        state["rdy"] = !run;
        if (run) {
            state["end"] = at + dur;
        }
    }

    // Moves past the current phase, which ended at `endedAt`.
    function advance(state as Dictionary, settings as Dictionary, endedAt as Number, autoStart as Boolean) as Void {
        var ended = state["ph"] as Number;
        var cyc = state["cyc"] as Number;
        var next = FOCUS;
        if (ended == FOCUS) {
            cyc += 1;
            next = (cyc >= (settings["every"] as Number)) ? LONG_BREAK : SHORT_BREAK;
        } else if (ended == LONG_BREAK) {
            cyc = 0;
        }
        state["cyc"] = cyc;
        begin(state, settings, next, endedAt, autoStart);
    }

    // "Break now": ends the focus early and starts a short break at `now`. The cut-short pomodoro isn't one
    // of the set, so the long break still comes after `every` full ones.
    function breakNow(state as Dictionary, settings as Dictionary, now as Number) as Void {
        if (state["ph"] == FOCUS) {
            begin(state, settings, SHORT_BREAK, now, true);
        }
    }

    // Rolls the state forward to `now`.
    // Returns [completed focus end times (Array<Number>), last ended phase or null,
    //          their lengths in seconds (Array<Number>, same order)].
    // Auto-start never chains past a long break, so an ignored timer stops
    // after one full set instead of counting pomodoros all night.
    function roll(state as Dictionary, settings as Dictionary, now as Number) as Array {
        var done = [] as Array<Number>;
        var lengths = [] as Array<Number>;
        var last = null;
        var guard = 0;
        while ((state["run"] as Boolean) && now >= (state["end"] as Number) && guard < 20) {
            guard++;
            var ended = state["ph"] as Number;
            var endedAt = state["end"] as Number;
            if (ended == FOCUS) {
                done.add(endedAt);
                lengths.add(length(state, settings));
            }
            last = ended;
            var auto = (settings["auto"] as Boolean) && ended != LONG_BREAK;
            advance(state, settings, endedAt, auto);
        }
        return [done, last, lengths];
    }

    // Schedules the background wake-up for the end of the running phase, or for `upAt` (timeUpAt) if sooner.
    function scheduleWake(state as Dictionary, upAt as Number?) as Void {
        if (state["run"] as Boolean) {
            var at = state["end"] as Number;
            if (upAt != null && upAt < at) {
                at = upAt;
            }
            Background.registerForTemporalEvent(new Time.Moment(at));
        } else {
            Background.deleteTemporalEvent();
        }
    }

    // When the selected task's focus reaches its estimate, if that happens in the focus in progress
    // (else null). `before`: the task's seconds toward the estimate before this focus (towardEst). `task`
    // as PomoController stores it: "est" minutes, "tup" once it was reached (it's asked once a day).
    function timeUpAt(state as Dictionary, settings as Dictionary, task as Dictionary?, before as Number) as Number? {
        if (task == null || task["tup"] == true || !(task["est"] instanceof Number) || state["ph"] != FOCUS
                || !(state["run"] as Boolean)) {
            return null;
        }
        var need = (task["est"] as Number) * 60 - before;
        var len = length(state, settings);
        if (need <= 0 || need > len) {
            return null;
        }
        return (state["end"] as Number) - len + need;
    }

    // The task's focus seconds today, as stored: earlier sessions today ("prev") and this one's ("foc").
    function taskSecToday(task as Dictionary) as Number {
        var prev = task["prev"] instanceof Number ? task["prev"] as Number : 0;
        return prev + (task["foc"] as Number);
    }

    // The task's seconds that count toward its estimate, as stored. A repeating task ("rec") is a daily
    // timebox: today's focus. Any other task goes on across days: the minutes logged before this session
    // ("spent", today's earlier sessions included) plus this one's ("foc").
    function towardEst(task as Dictionary) as Number {
        if (task["rec"] != false) {
            return taskSecToday(task);
        }
        var spent = task["spent"] instanceof Number ? task["spent"] as Number : 0;
        return spent * 60 + (task["foc"] as Number);
    }

    function wakeMessage(ended as Number, state as Dictionary) as String {
        var running = state["run"] as Boolean;
        if (ended == FOCUS) {
            if (state["ph"] == LONG_BREAK) {
                return Tr.s(running ? Rez.Strings.WakeLongStarted : Rez.Strings.WakeLongWaits);
            }
            return Tr.s(running ? Rez.Strings.WakeBreakStarted : Rez.Strings.WakeBreakWaits);
        }
        return Tr.s(running ? Rez.Strings.WakeFocusStarted : Rez.Strings.WakeFocusWaits);
    }
}
