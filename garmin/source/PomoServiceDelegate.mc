import Toybox.Application;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Runs while the app is closed, at the moment a session ends, or a task's focus today reaches its estimate.
// It only reads storage: the foreground app recomputes the same state from
// the stored end times the next time it opens.
(:background)
class PomoServiceDelegate extends System.ServiceDelegate {

    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        var settings = PomoEngine.loadSettings();
        var state = PomoEngine.loadState();
        var now = Time.now().value() + 2;
        var res = PomoEngine.roll(state, settings, now);
        var ended = res[1];

        // A task with an estimate: the moment its focus reaches it (PomoEngine.towardEst), if that's in the
        // focus now going. Storage still holds the task as the app left it, so the focus completed since
        // then is added here.
        var upAt = null;
        var stored = Application.Storage.getValue("task");
        var task = (stored instanceof Dictionary) ? stored as Dictionary : null;
        if (task != null && task["day"] instanceof Number && (task["day"] as Number) >= Time.today().value()) {
            var before = PomoEngine.towardEst(task);
            var lengths = res[2] as Array;
            for (var i = 0; i < lengths.size(); i++) {
                before += lengths[i] as Number;
            }
            upAt = PomoEngine.timeUpAt(state, settings, task, before);
        }

        var message = null;
        if (upAt != null && upAt <= now) {
            // This wake is the estimate's (it falls after any phase that ended): next, the focus's end.
            message = Tr.f(Rez.Strings.WakeTimeUp, [(task as Dictionary)["title"]]);
            upAt = null;
        } else if (ended != null) {
            message = PomoEngine.wakeMessage(ended as Number, state);
        }

        // With auto-start the next session is already running: wake again at its end.
        PomoEngine.scheduleWake(state, upAt);

        if (message != null && (Background has :requestApplicationWake)) {
            Background.requestApplicationWake(message);
        }
        Background.exit(null);
    }
}
