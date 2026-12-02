import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

// Draws the main screen with the style chosen in Settings.
class MainView extends WatchUi.View {

    private var _ctrl as PomoController;
    private var _style as Style? = null;
    private var _styleIdx as Number = -1;
    private var _offered as Boolean = false;
    private var _later as Timer.Timer?;

    function initialize(ctrl as PomoController) {
        View.initialize();
        _ctrl = ctrl;
    }

    // In task mode, the app opens on today's task list (once per launch, and only with no timer going).
    // On the first open of a new day with a task still selected, it asks whether to go on with it first;
    // when the task's time today was up while the app was closed, it asks that.
    function onShow() as Void {
        if (_offered) {
            return;
        }
        _offered = true;
        if (_ctrl.askContinue && _ctrl.hasTask()) {
            _ctrl.askContinue = false;
            later(method(:askStillWorking));
        } else if (_ctrl.askTimeUp && _ctrl.hasTask()) {
            _ctrl.askTimeUp = false;
            later(method(:askTimeUp));
        } else if (TaskSync.enabled() && !_ctrl.hasTask() && _ctrl.phase() == PomoEngine.IDLE) {
            later(method(:offerTasks));
        }
    }

    // Pushing a view from inside onShow isn't allowed: do it right after.
    private function later(action as Method) as Void {
        var t = new Timer.Timer();
        t.start(action, 50, false);
        _later = t; // kept in a field so the timer isn't freed before it fires
    }

    private function done() as Void {
        var t = _later;
        if (t != null) {
            t.stop();
            _later = null;
        }
    }

    function offerTasks() as Void {
        done();
        openTaskList(_ctrl, false);
    }

    function askStillWorking() as Void {
        done();
        if (_ctrl.hasTask()) {
            var view = new StillWorkingView(_ctrl, false);
            WatchUi.pushView(view, new StillWorkingDelegate(view, _ctrl), WatchUi.SLIDE_UP);
        }
    }

    function askTimeUp() as Void {
        done();
        openTimeUp(_ctrl);
    }

    function onUpdate(dc as Dc) as Void {
        var idx = _ctrl.styleIndex();
        if (idx != _styleIdx) {
            _style = null; // free the old style's fonts first
            _style = createStyle(idx);
            _styleIdx = idx;
        }
        (_style as Style).draw(dc, buildFrame(_ctrl, false));
        drawMoreBelow(dc, (_style as Style).arrowRise());
    }

    // A small chevron at the bottom: DOWN (or swipe up) shows the statistics. `rise` is its distance from the
    // bottom edge, from the style (sizes for a 390 px screen, scaled).
    private function drawMoreBelow(dc as Dc, rise as Number) as Void {
        var w = dc.getWidth();
        var s = w / 390.0;
        var cx = w / 2;
        var half = (9 * s).toNumber();
        var y = dc.getHeight() - (rise * s).toNumber();
        dc.setColor(0x777777, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(w > 300 ? 3 : 2);
        dc.drawLine(cx - half, y - half / 2, cx, y + half / 2);
        dc.drawLine(cx, y + half / 2, cx + half, y - half / 2);
        dc.setPenWidth(1);
    }
}

// START button: start/pause. Screen taps are ignored on purpose, so a stray
// touch can't stop the timer.
// UP / swipe down: menu   DOWN / swipe up: stats   BACK: exit
class MainDelegate extends WatchUi.BehaviorDelegate {

    private var _ctrl as PomoController;

    function initialize(ctrl as PomoController) {
        BehaviorDelegate.initialize();
        _ctrl = ctrl;
    }

    // Taps arrive as onSelect, which we leave unhandled; START is handled as a raw key.
    function onKey(evt as WatchUi.KeyEvent) as Boolean {
        if (evt.getKey() == WatchUi.KEY_ENTER) {
            _ctrl.toggle();
            WatchUi.requestUpdate();
            return true;
        }
        return false;
    }

    function onMenu() as Boolean {
        openMainMenu(_ctrl);
        return true;
    }

    function onPreviousPage() as Boolean {
        openMainMenu(_ctrl);
        return true;
    }

    function onNextPage() as Boolean {
        WatchUi.pushView(new StatsView(_ctrl), new StatsDelegate(), WatchUi.SLIDE_UP);
        return true;
    }
}
