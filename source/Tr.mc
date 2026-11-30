import Toybox.Application;
import Toybox.Lang;

// Text in the watch's language: resources/strings/strings.xml, or its translation in resources-ita/,
// resources-fre/, resources-deu/ or resources-spa/ (Connect IQ picks the folder by the watch's language).
// Strings are kept once loaded, since the timer screens draw theirs every second.
// (:background) so the background timer and the glance can use it too, for their scoped strings.
(:background)
module Tr {

    var _cache as Dictionary = {};

    // Tr.s(Rez.Strings.Focus) -> "Focus"
    function s(id as ResourceId) as String {
        var v = _cache[id];
        if (v == null) {
            v = Application.loadResource(id) as String;
            _cache[id] = v;
        }
        return v as String;
    }

    // Tr.f(Rez.Strings.GoalToday, [3, 8]) -> "3 / 8 today"
    function f(id as ResourceId, args as Array) as String {
        return Lang.format(s(id), args);
    }

    // The singular string for 1, the plural one otherwise, with n in it.
    function n(count as Number, one as ResourceId, many as ResourceId) as String {
        return Lang.format(s(count == 1 ? one : many), [count]);
    }
}
