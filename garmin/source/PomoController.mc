import Toybox.Application;
import Toybox.Attention;
import Toybox.Background;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Timer;
import Toybox.WatchUi;

var gController as PomoController? = null;

function getController() as PomoController {
    if (gController == null) {
        gController = new PomoController();
    }
    return gController as PomoController;
}

// Foreground state holder: timer actions, settings, stats, alerts.
class PomoController {

    var settings as Dictionary;
    var state as Dictionary;
    var stats as Stats;
    // Task session (docs/tasks-spec.md), null when working without a task:
    // id, title, est (estimate min or null), spent (min spent before, or null), sid (session id),
    // start (epoch s of the first start, 0 = not yet), foc (focus seconds of completed
    // pomodoros), pom (completed pomodoros), int (a pomodoro was cut short), day (midnight of the day
    // this time belongs to: each day's time is sent as its own session), last (epoch s of the last
    // focus time added), prev (focus seconds on this task in earlier sessions today), rec (false: a task
    // that doesn't repeat, whose estimate counts every day's time; else today's only, PomoEngine.towardEst),
    // tup (its time has reached the estimate, or it has none: "Time's up" is asked once a day)
    var task as Dictionary? = null;
    // Set on the first open of a new day with a task still selected: MainView asks "Still working on
    // ...?" (StillWorkingView).
    var askContinue as Boolean = false;
    // Set when the task's focus reaches its estimate: "Time's up" (StillWorkingView), right away
    // with the app open, else when it opens.
    var askTimeUp as Boolean = false;
    private var _ticker as Timer.Timer?;

    const KEY_TASK = "task";
    // Focus seconds per task today, from the task sessions already finished: { "day" => midnight,
    // "sec" => { task id => seconds } }, so a task picked again the same day goes on from there.
    const KEY_TASK_DAY = "taskDay";

    function initialize() {
        settings = PomoEngine.loadSettings();
        state = PomoEngine.loadState();
        stats = new Stats();
        var t = Application.Storage.getValue(KEY_TASK);
        task = (t instanceof Dictionary) ? t : null;
    }

    // ---- lifecycle ----

    function onEnter() as Void {
        // While open, we alert ourselves; no background prompt needed.
        Background.deleteTemporalEvent();
        tick(false); // catch up on what happened while closed, silently
        newDay();
        var t = new Timer.Timer();
        t.start(method(:onTick), 1000, true);
        _ticker = t;
        TaskSync.flush(); // sessions finished while the phone was away
    }

    function onExit() as Void {
        var t = _ticker;
        if (t != null) {
            t.stop();
            _ticker = null;
        }
        saveState();
        var k = task;
        PomoEngine.scheduleWake(state, k == null ? null : PomoEngine.timeUpAt(state, settings, k, PomoEngine.towardEst(k)));
    }

    function onTick() as Void {
        tick(true);
        if (askTimeUp) {
            askTimeUp = false;
            alertFor(PomoEngine.FOCUS);
            openTimeUp(self);
        }
        WatchUi.requestUpdate();
    }

    // Rolls the timer forward; returns the phase that just ended, or null.
    function tick(alert as Boolean) as Number? {
        var res = PomoEngine.roll(state, settings, nowSec());
        var done = res[0] as Array;
        var ended = res[1];
        var lengths = res[2] as Array;
        var focusSec = 0;
        for (var i = 0; i < done.size(); i++) {
            stats.record(done[i] as Number, goal(), lengths[i] as Number);
            focusSec += lengths[i] as Number;
        }
        var t = task;
        if (t != null && done.size() > 0) {
            t["pom"] = (t["pom"] as Number) + done.size();
            t["foc"] = (t["foc"] as Number) + focusSec;
            t["last"] = nowSec();
            saveTask();
        }
        if (ended != null) {
            saveState();
            if (alert) {
                alertFor(ended as Number);
            }
        }
        checkTimeUp();
        return ended;
    }

    // The task's focus has just reached its estimate: ask (once a day) whether to go on.
    private function checkTimeUp() as Void {
        var t = task;
        if (t == null || t["tup"] == true || !(t["est"] instanceof Number)) {
            return;
        }
        if (PomoEngine.towardEst(t) + partialFocus() >= (t["est"] as Number) * 60) {
            t["tup"] = true;
            saveTask();
            askTimeUp = true;
        }
    }

    // ---- queries ----

    // The clock, in one place each so the unit tests can set it (tests/ControllerTest.mc).
    function nowSec() as Number {
        return Time.now().value();
    }

    // Midnight starting today, local time (epoch s).
    function today() as Number {
        return Time.today().value();
    }

    function phase() as Number {
        return state["ph"] as Number;
    }

    function isRunning() as Boolean {
        return state["run"] as Boolean;
    }

    function isPaused() as Boolean {
        return !isRunning() && !(state["rdy"] as Boolean) && phase() != PomoEngine.IDLE;
    }

    function isBreak() as Boolean {
        var p = phase();
        return p == PomoEngine.SHORT_BREAK || p == PomoEngine.LONG_BREAK;
    }

    function styleIndex() as Number {
        var i = settings["style"] as Number;
        return (i < 0 || i >= STYLE_COUNT) ? 0 : i;
    }

    function endTime() as Number {
        return state["end"] as Number;
    }

    // Whether a session's end plays a tone besides the vibration ("Alarm sound" in Settings).
    function soundOn() as Boolean {
        return settings["sound"] as Boolean;
    }

    function goal() as Number {
        return settings["goal"] as Number;
    }

    function cycle() as Number {
        return state["cyc"] as Number;
    }

    // Full length of the phase in progress (it keeps the one it started with when a setting changes).
    function total() as Number {
        return PomoEngine.length(state, settings);
    }

    function remaining() as Number {
        if (isRunning()) {
            var r = (state["end"] as Number) - nowSec();
            return r < 0 ? 0 : r;
        }
        if (phase() == PomoEngine.IDLE) {
            return total();
        }
        return state["rem"] as Number;
    }

    // ---- actions ----

    function toggle() as Void {
        if (isRunning()) {
            state["rem"] = remaining();
            state["run"] = false;
            state["rdy"] = false;
        } else {
            if (phase() == PomoEngine.IDLE) {
                PomoEngine.begin(state, settings, PomoEngine.FOCUS, nowSec(), false);
            }
            state["end"] = nowSec() + (state["rem"] as Number);
            state["run"] = true;
            state["rdy"] = false;
            var t = task;
            if (t != null && t["start"] == 0) {
                t["start"] = nowSec();
                saveTask();
            }
        }
        buzz(60);
        saveState();
    }

    function skipBreak() as Void {
        if (isBreak()) {
            PomoEngine.advance(state, settings, nowSec(), true);
            saveState();
        }
    }

    // "Break now": the focus in progress ends early and a short break starts. Its time counts on the task
    // and in the statistics' focus time, but not as a pomodoro.
    function breakNow() as Void {
        if (phase() != PomoEngine.FOCUS || (state["rdy"] as Boolean)) {
            return;
        }
        cutShort(true);
        PomoEngine.breakNow(state, settings, nowSec());
        buzz(60);
        saveState();
    }

    function restartSession() as Void {
        cutShort(true); // focus time already spent still counts
        if (phase() != PomoEngine.IDLE) {
            PomoEngine.begin(state, settings, phase(), nowSec(), false);
            saveState();
        }
    }

    function stopAll() as Void {
        cutShort(false); // the task (if any) has its time already: finishTask counts it
        state["ph"] = PomoEngine.IDLE;
        state["run"] = false;
        state["rdy"] = true;
        state["rem"] = 0;
        state["cyc"] = 0;
        state["len"] = 0;
        saveState();
    }

    // The focus in progress is cut short: its seconds go to the day's focus time and, with `toTask`, to the
    // task as an interrupted pomodoro.
    private function cutShort(toTask as Boolean) as Void {
        var partial = partialFocus();
        if (partial <= 0) {
            return;
        }
        stats.recordPartial(nowSec(), partial);
        var t = task;
        if (toTask && t != null) {
            t["foc"] = (t["foc"] as Number) + partial;
            t["int"] = true;
            t["last"] = nowSec();
            saveTask();
        }
    }

    function setSetting(key as String, value) as Void {
        settings[key] = value;
        Application.Storage.setValue(PomoEngine.KEY_SETTINGS, settings);
        // A session that hasn't started yet picks up the new duration.
        if (!isRunning() && (state["rdy"] as Boolean) && phase() != PomoEngine.IDLE) {
            PomoEngine.begin(state, settings, phase(), nowSec(), false);
            saveState();
        }
        if (key.equals("goal")) {
            stats.setTodayGoal(value as Number);
        }
    }

    // ---- tasks ----

    function hasTask() as Boolean {
        return task != null;
    }

    function taskTitle() as String? {
        var t = task;
        return t == null ? null : t["title"] as String;
    }

    // t: one task from the server's list.
    function startTask(t as Dictionary) as Void {
        var est = t["estimateMin"];
        // A server from before "recurring" sends none: every task is then a daily timebox, as before.
        var rec = t["recurring"] != false;
        var k = {
            "id" => t["id"], "title" => t["title"], "est" => est, "spent" => t["spentMin"],
            "sid" => TaskSync.newId(), "start" => 0, "foc" => 0, "pom" => 0, "int" => false,
            "day" => today(), "prev" => secToday(t["id"] as String), "rec" => rec
        };
        k["tup"] = !reachable(est, PomoEngine.towardEst(k));
        task = k;
        saveTask();
    }

    // Whether "Time's up" can still come: an estimate, not reached yet.
    private function reachable(est, secSoFar as Number) as Boolean {
        return est instanceof Number && est > 0 && secSoFar < (est as Number) * 60;
    }

    // Focus seconds on the task today in sessions already finished.
    private function secToday(id as String) as Number {
        var d = Application.Storage.getValue(KEY_TASK_DAY);
        if (d instanceof Dictionary && d["day"] == today() && d["sec"] instanceof Dictionary) {
            var sec = (d["sec"] as Dictionary)[id];
            return sec instanceof Number ? sec : 0;
        }
        return 0;
    }

    // The selected task's focus seconds today, with the pomodoro in progress.
    function taskSecToday() as Number {
        var t = task;
        return t == null ? 0 : PomoEngine.taskSecToday(t) + partialFocus();
    }

    // The same in minutes, rounded down.
    function taskMinToday() as Number {
        return taskSecToday() / 60;
    }

    // Whether the selected task repeats: its estimate is for each day, not for the whole task.
    function taskRepeats() as Boolean {
        var t = task;
        return t == null || t["rec"] != false;
    }

    // The selected task's minutes toward its estimate (PomoEngine.towardEst), with the pomodoro in
    // progress, rounded down.
    function taskMinTowardEst() as Number {
        var t = task;
        return t == null ? 0 : (PomoEngine.towardEst(t) + partialFocus()) / 60;
    }

    // Seconds of focus in the pomodoro in progress (paused time doesn't count: "rem" stops).
    function partialFocus() as Number {
        if (phase() == PomoEngine.FOCUS && !(state["rdy"] as Boolean)) {
            return total() - remaining();
        }
        return 0;
    }

    // Focus minutes in this task session, rounded down; a cut-short pomodoro over 30 s counts as 1.
    function taskFocusMin() as Number {
        var t = task;
        if (t == null) {
            return 0;
        }
        var sec = (t["foc"] as Number) + partialFocus();
        var min = sec / 60;
        return (min == 0 && sec > 30) ? 1 : min;
    }

    // Ends the task session: queues it for the server (and the completion, if asked), stops the timer.
    function finishTask(complete as Boolean) as Void {
        var t = task;
        if (t == null) {
            return;
        }
        var id = t["id"] as String;
        var min = taskFocusMin();
        rememberToday(id, taskSecToday());
        queueSession(t, min, nowSec(), (t["int"] as Boolean) || partialFocus() > 0);
        if (complete) {
            TaskSync.enqueue({ "k" => "c", "id" => id });
        }
        TaskSync.updateCachedTask(id, min, complete);
        task = null;
        Application.Storage.deleteValue(KEY_TASK);
        stopAll();
        TaskSync.flush();
    }

    private function rememberToday(id as String, sec as Number) as Void {
        var d = Application.Storage.getValue(KEY_TASK_DAY);
        var bySec = (d instanceof Dictionary && d["day"] == today() && d["sec"] instanceof Dictionary) ? d["sec"] as Dictionary : {};
        bySec[id] = sec;
        Application.Storage.setValue(KEY_TASK_DAY, { "day" => today(), "sec" => bySec });
    }

    // First open of a new day with a task still selected: the earlier day's time goes to the server as its
    // own session (one Todoist comment per day), the task stays selected with today's time starting at
    // zero, and MainView asks whether it's still the task to work on. A pomodoro still going counts for
    // today, when it ends.
    function newDay() as Void {
        var t = task;
        if (t == null) {
            return;
        }
        var midnight = today();
        if (!(t["day"] instanceof Number)) {
            t["day"] = midnight; // a task selected before this version: start counting days now
            saveTask();
            return;
        }
        if ((t["day"] as Number) >= midnight) {
            return;
        }
        // Only time already added up: a pomodoro paused overnight counts for today when it ends.
        var sec = t["foc"] as Number;
        var min = (sec / 60 == 0 && sec > 30) ? 1 : sec / 60;
        var last = t["last"] instanceof Number ? t["last"] as Number : nowSec();
        if (queueSession(t, min, last, t["int"] as Boolean)) {
            var spent = t["spent"] instanceof Number ? t["spent"] as Number : 0;
            t["spent"] = spent + min; // so "actual" on the finish screen still counts every day
            TaskSync.updateCachedTask(t["id"] as String, min, false);
        }
        t["sid"] = TaskSync.newId();
        t["start"] = isRunning() ? nowSec() : 0;
        t["foc"] = 0;
        t["pom"] = 0;
        t["int"] = false;
        t["day"] = midnight;
        t["prev"] = 0;
        t["tup"] = !reachable(t["est"], PomoEngine.towardEst(t));
        saveTask();
        askContinue = true;
        askTimeUp = false; // yesterday's: asked again today if the estimate isn't reached yet
        TaskSync.flush();
    }

    // Queues the task's time as one session (docs/tasks-spec.md). Returns false if there was nothing to send.
    private function queueSession(t as Dictionary, min as Number, endSec as Number, interrupted as Boolean) as Boolean {
        var pom = t["pom"] as Number;
        if (min <= 0 && pom <= 0) {
            return false;
        }
        var start = t["start"] as Number;
        TaskSync.enqueue({ "k" => "s", "b" => {
            "sessionId" => t["sid"],
            "taskId" => t["id"],
            "startedAt" => TaskSync.iso(start > 0 ? start : endSec),
            "endedAt" => TaskSync.iso(endSec),
            "focusMin" => min,
            "pomodori" => pom,
            "interrupted" => interrupted
        } });
        return true;
    }

    // Forgets the current task without sending anything (after Disconnect Todoist).
    function dropTask() as Void {
        task = null;
        Application.Storage.deleteValue(KEY_TASK);
    }

    private function saveTask() as Void {
        Application.Storage.setValue(KEY_TASK, task);
    }

    function saveState() as Void {
        Application.Storage.setValue(PomoEngine.KEY_STATE, state);
    }

    // ---- alerts ----

    private function alertFor(ended as Number) as Void {
        if (Attention has :vibrate) {
            var pulses = (ended == PomoEngine.FOCUS) ? 3 : 2;
            var vibe = [] as Array<Attention.VibeProfile>;
            for (var i = 0; i < pulses; i++) {
                vibe.add(new Attention.VibeProfile(100, 450));
                vibe.add(new Attention.VibeProfile(0, 250));
            }
            Attention.vibrate(vibe);
        }
        if (soundOn() && (Attention has :playTone)) {
            playEndTone(ended == PomoEngine.FOCUS);
        }
        if (Attention has :backlight) {
            try {
                Attention.backlight(true);
            } catch (e) {
                // AMOLED may refuse; not important
            }
        }
    }

    // The tone at the end of a phase: a focus (`focusEnded`) or a break. Watches pick one version at build
    // time (monkey.jungle, excludeAnnotations): most play Garmin's built-in tones; the Forerunner 165 plays
    // none of them (playTone stays silent with any TONE_*), only tones made of notes.
    (:builtinTones)
    private function playEndTone(focusEnded as Boolean) as Void {
        Attention.playTone(focusEnded ? Attention.TONE_SUCCESS : Attention.TONE_INTERVAL_ALERT);
    }

    // Notes: [Hz, ms] each. End of a focus: three rising notes; end of a break: two falling ones.
    (:customTones)
    private function playEndTone(focusEnded as Boolean) as Void {
        if (!(Attention has :ToneProfile)) {
            return;
        }
        var notes = focusEnded ? [[2500, 120], [3150, 120], [4000, 280]] : [[4000, 180], [3150, 320]];
        var profile = [] as Array<Attention.ToneProfile>;
        for (var i = 0; i < notes.size(); i++) {
            var n = notes[i] as Array<Number>;
            profile.add(new Attention.ToneProfile(n[0], n[1]));
        }
        Attention.playTone({ :toneProfile => profile });
    }

    private function buzz(ms as Number) as Void {
        if (Attention has :vibrate) {
            Attention.vibrate([new Attention.VibeProfile(50, ms)]);
        }
    }
}
