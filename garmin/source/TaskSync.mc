import Toybox.Application;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.Math;
import Toybox.Time;
import Toybox.Time.Gregorian;

// Talks to the Pomodorino server (docs/tasks-spec.md §5) through the phone.
// The timer never waits for it: finished sessions go into a queue in Storage
// and are sent whenever the phone is reachable.
module TaskSync {

    // The public Pomodorino server. People running their own enter its URL in the phone settings.
    const DEFAULT_SERVER = "https://pomodorino.erattini.workers.dev";

    const KEY_DEVICE = "deviceKey";  // this watch's key, from "Connect Todoist" (PairView.mc)
    const KEY_CACHE = "taskCache";   // last task list: { "tasks" => [...] }
    const KEY_QUEUE = "pending";     // [{ "k" => "s", "b" => session } | { "k" => "c", "id" => taskId }]
    const MAX_QUEUE = 50;

    var _busy as Boolean = false;

    // ---- configuration (Garmin Connect app settings) ----

    function prop(key as String) as String {
        var v = Application.Properties.getValue(key);
        return (v instanceof String) ? v : "";
    }

    // Server: the phone setting (own server), else a personal build's, else the public one.
    function baseUrl() as String {
        var url = prop("serverUrl");
        if (url.equals("")) {
            url = Personal.SERVER_URL.equals("") ? DEFAULT_SERVER : Personal.SERVER_URL;
        }
        while (url.length() > 0 && url.substring(url.length() - 1, url.length()).equals("/")) {
            url = url.substring(0, url.length() - 1) as String;
        }
        return url;
    }

    // Key: from "Connect Todoist", else the phone setting, else a personal build's.
    function apiKey() as String {
        var key = deviceKey();
        if (key.equals("")) {
            key = prop("apiKey");
        }
        return key.equals("") ? Personal.API_KEY : key;
    }

    function deviceKey() as String {
        var k = Application.Storage.getValue(KEY_DEVICE);
        return (k instanceof String) ? k : "";
    }

    // Task mode is on once the watch has a key.
    function enabled() as Boolean {
        return !apiKey().equals("");
    }

    // Saves the key from a finished pairing; the task list starts fresh for the new account.
    function setDeviceKey(key as String) as Void {
        Application.Storage.setValue(KEY_DEVICE, key);
        Application.Storage.deleteValue(KEY_CACHE);
        Application.Storage.deleteValue(KEY_QUEUE);
    }

    // "Disconnect Todoist": tells the server (best effort) and forgets the key, the list and the queue.
    function disconnect() as Void {
        var key = deviceKey();
        if (!key.equals("")) {
            Communications.makeWebRequest(baseUrl() + "/v1/device", null, {
                :method => Communications.HTTP_REQUEST_METHOD_DELETE,
                :headers => { "X-Api-Key" => key },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            }, new Lang.Method(TaskSync, :onIgnored));
        }
        Application.Storage.deleteValue(KEY_DEVICE);
        Application.Storage.deleteValue(KEY_CACHE);
        Application.Storage.deleteValue(KEY_QUEUE);
    }

    function onIgnored(code as Number, data as Dictionary or String or Null) as Void {
    }

    function options(method as Communications.HttpRequestMethod) as Dictionary {
        var headers = { "X-Api-Key" => apiKey() } as Dictionary;
        if (method == Communications.HTTP_REQUEST_METHOD_POST) {
            headers["Content-Type"] = Communications.REQUEST_CONTENT_TYPE_JSON;
        }
        return {
            :method => method,
            :headers => headers,
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
    }

    // ---- task list ----

    function fetchTasks(callback as Method) as Void {
        Communications.makeWebRequest(baseUrl() + "/v1/tasks", { "scope" => "today" },
            options(Communications.HTTP_REQUEST_METHOD_GET), callback);
    }

    function cachedTasks() as Array? {
        var c = Application.Storage.getValue(KEY_CACHE);
        if (c instanceof Dictionary && c["tasks"] instanceof Array) {
            return c["tasks"] as Array;
        }
        return null;
    }

    // "day" (today's midnight) lets the glance tell today's list from an old one.
    function saveTasks(tasks as Array) as Void {
        Application.Storage.setValue(KEY_CACHE, { "tasks" => tasks, "day" => Time.today().value() });
    }

    // A list from the server, with what this watch did that hasn't reached the server yet. A queued
    // "complete" drops its task: without this, a list fetched right after Complete task (while the
    // request is still on its way) would bring the task back. A queued session adds its minutes, so a
    // task's total (and "Time's up" on a task that goes on across days) counts them already.
    function withQueued(tasks as Array) as Array {
        var q = queue();
        for (var i = 0; i < q.size(); i++) {
            var item = q[i] as Dictionary;
            var complete = "c".equals(item["k"]);
            var b = item["b"];
            var id = complete ? item["id"] : (b instanceof Dictionary ? b["taskId"] : null);
            if (!(id instanceof String)) {
                continue;
            }
            for (var j = tasks.size() - 1; j >= 0; j--) {
                var t = tasks[j] as Dictionary;
                if (!id.equals(t["id"])) {
                    continue;
                }
                if (complete) {
                    tasks.remove(t);
                } else {
                    var min = (b as Dictionary)["focusMin"];
                    var spent = t["spentMin"];
                    if (min instanceof Number) {
                        t["spentMin"] = (spent instanceof Number ? spent : 0) + min;
                    }
                }
            }
        }
        return tasks;
    }

    // Keeps the cached list in step with what we just did, so it's right even offline.
    function updateCachedTask(id as String, addMin as Number, remove as Boolean) as Void {
        var cache = Application.Storage.getValue(KEY_CACHE);
        if (!(cache instanceof Dictionary) || !(cache["tasks"] instanceof Array)) {
            return;
        }
        var tasks = cache["tasks"] as Array;
        for (var i = 0; i < tasks.size(); i++) {
            var t = tasks[i] as Dictionary;
            if (id.equals(t["id"])) {
                if (remove) {
                    tasks.remove(t);
                } else {
                    var spent = t["spentMin"];
                    t["spentMin"] = (spent instanceof Number ? spent : 0) + addMin;
                }
                Application.Storage.setValue(KEY_CACHE, cache); // keeps the list's own "day"
                return;
            }
        }
    }

    // A short reason for a failed request, for the screen.
    function errorText(code as Number) as String {
        if (code == Communications.BLE_CONNECTION_UNAVAILABLE || code == Communications.BLE_HOST_TIMEOUT) {
            return Tr.s(Rez.Strings.ErrPhone);
        }
        if (code == 401) {
            return Tr.s(Rez.Strings.ErrAuth);
        }
        if (code == Communications.NETWORK_REQUEST_TIMED_OUT) {
            return Tr.s(Rez.Strings.ErrTimeout);
        }
        if (code == 502 || code == 503) {
            return Tr.s(Rez.Strings.ErrService);
        }
        return Tr.f(Rez.Strings.ErrCode, [code]);
    }

    // ---- outgoing queue ----

    function queue() as Array {
        var q = Application.Storage.getValue(KEY_QUEUE);
        return (q instanceof Array) ? q : [];
    }

    function pendingCount() as Number {
        return queue().size();
    }

    function enqueue(item as Dictionary) as Void {
        var q = queue();
        q.add(item);
        while (q.size() > MAX_QUEUE) {
            q = q.slice(1, null); // drop the oldest
        }
        Application.Storage.setValue(KEY_QUEUE, q);
    }

    // Sends the oldest queued item; on success the callback sends the next one.
    function flush() as Void {
        if (_busy || !enabled()) {
            return;
        }
        var q = queue();
        if (q.size() == 0) {
            return;
        }
        var item = q[0] as Dictionary;
        var post = options(Communications.HTTP_REQUEST_METHOD_POST);
        _busy = true;
        if ("c".equals(item["k"])) {
            Communications.makeWebRequest(baseUrl() + "/v1/tasks/" + item["id"] + "/complete", {}, post,
                new Lang.Method(TaskSync, :onSent));
        } else {
            Communications.makeWebRequest(baseUrl() + "/v1/sessions", item["b"] as Dictionary, post,
                new Lang.Method(TaskSync, :onSent));
        }
    }

    function onSent(code as Number, data as Dictionary or String or Null) as Void {
        _busy = false;
        var q = queue();
        if (q.size() == 0) {
            return;
        }
        // 2xx: done. 400/404: will never succeed (bad data, task deleted), so don't let it block the queue.
        // Anything else (no phone, 401, 5xx): keep it and try again later.
        var done = (code >= 200 && code < 300) || code == 400 || code == 404;
        if (!done) {
            return;
        }
        Application.Storage.setValue(KEY_QUEUE, q.slice(1, null));
        flush();
    }

    // ---- helpers ----

    function newId() as String {
        return Time.now().value().format("%x") + "-" + (Math.rand() & 0xFFFFFF).format("%06x");
    }

    function iso(t as Number) as String {
        var u = Gregorian.utcInfo(new Time.Moment(t), Time.FORMAT_SHORT);
        return Lang.format("$1$-$2$-$3$T$4$:$5$:$6$Z", [
            u.year, (u.month as Number).format("%02d"), u.day.format("%02d"),
            u.hour.format("%02d"), u.min.format("%02d"), u.sec.format("%02d")]);
    }
}
