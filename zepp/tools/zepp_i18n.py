#!/usr/bin/env python3
"""Makes the Amazfit app's translations (zepp/page/i18n/<language>.po) from the Garmin app's strings
(garmin/resources/strings/strings.xml and garmin/resources-<lang>/strings/strings.xml), so both apps share one set of
texts. Strings only the Amazfit app needs are in ZEPP_ONLY below. Run it after changing any strings.xml.

Placeholders stay as they are ($1$, $2$...): zepp/shared/text.js fills them in like the Garmin app does.
A string missing from a translation falls back to English, as on Garmin.
"""
import os
import re
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")  # the repository
LANGS = {"eng": "en-US", "ita": "it-IT", "fre": "fr-FR", "deu": "de-DE", "spa": "es-ES"}

# id -> {Garmin language: text}
ZEPP_ONLY = {
    # START on the timer screen is a tap on Amazfit watches
    "StatusTapStart": {"eng": "tap to start", "ita": "tocca per iniziare", "fre": "touchez pour démarrer",
                       "deu": "zum Starten tippen", "spa": "toca para empezar"},
    # The button in the notification when a phase ends: starts the next one
    "ActionStart": {"eng": "Start", "ita": "Avvia", "fre": "Démarrer", "deu": "Starten", "spa": "Iniciar"},
    # Under the 7-day chart, Sunday first
    "Weekdays": {"eng": "SMTWTFS", "ita": "DLMMGVS", "fre": "DLMMJVS", "deu": "SMDMDFS", "spa": "DLMXJVS"},
}


def strings(lang):
    folder = "resources" if lang == "eng" else f"resources-{lang}"
    tree = ET.parse(os.path.join(ROOT, "garmin", folder, "strings", "strings.xml"))
    return {s.get("id"): s.text or "" for s in tree.getroot().iter("string")}


def po_escape(s):
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")


def main():
    base = strings("eng")
    out_dir = os.path.join(ROOT, "zepp", "page", "i18n")
    os.makedirs(out_dir, exist_ok=True)
    for lang, code in LANGS.items():
        texts = dict(base)
        texts.update(strings(lang))
        for key, by_lang in ZEPP_ONLY.items():
            texts[key] = by_lang.get(lang, by_lang["eng"])
        lines = [f"# Made by zepp/tools/zepp_i18n.py from the Garmin app's strings ({lang}). Don't edit by hand.", ""]
        for key in sorted(texts):
            if not re.fullmatch(r"\w+", key):
                raise SystemExit(f"bad id {key!r}")
            lines += [f'msgid "{key}"', f'msgstr "{po_escape(texts[key])}"', ""]
        with open(os.path.join(out_dir, f"{code}.po"), "w", encoding="utf-8") as f:
            f.write("\n".join(lines))
        print(f"{code}.po: {len(texts)} strings")


main()
