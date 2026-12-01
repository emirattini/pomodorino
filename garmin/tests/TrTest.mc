import Toybox.Lang;
import Toybox.Test;

// Tr: strings from resources, filled in, singular or plural. The simulator runs in English.
module TrTest {

    (:test)
    function fillsInAndPicksThePlural(logger as Logger) as Boolean {
        return Check.eq(logger, "plain", Tr.s(Rez.Strings.ShortBreak), "Short break")
            && Check.eq(logger, "kept", Tr.s(Rez.Strings.ShortBreak), "Short break")
            && Check.eq(logger, "filled in", Tr.f(Rez.Strings.GoalToday, [3, 8]), "3 / 8 today")
            && Check.eq(logger, "one", Tr.n(1, Rez.Strings.StreakOne, Rez.Strings.StreakMany), "Streak 1 day")
            && Check.eq(logger, "many", Tr.n(4, Rez.Strings.StreakOne, Rez.Strings.StreakMany), "Streak 4 days")
            && Check.eq(logger, "phase in capitals", Theme.phaseName(PomoEngine.LONG_BREAK), "LONG BREAK");
    }
}
