# Hörwelt C2 · Geräteabnahme

Code 63 auf beiden Galaxy A15 erst nach Freigabe prüfen. Ergebnisse getrennt je Gerät dokumentieren.

| Bereich | Prüfpunkte |
|---|---|
| Aktualisierung | Update von Code 62, PIN, Device Owner, Accessibility, Lock Task, MQTT-IDs, Apps, Designs, Zeitbudgets und Zusatzzeiten vor und nach Neustart vergleichen. |
| Kinderwelt | Neun Apps bei Standardschrift, Insets und lange Namen, große Schrift, Uhr/Akku ohne Doppelung, frei stehende Originalsymbole, Schloss, aktive und pausierte Medien, Seiten per Wisch- und Tastenbedienung. |
| Zeiten und Medien | 100/50/0 %, unbegrenzt, unbekannt, Sekunden, manueller Block, Zeitplan, Zusatzzeit, Dauer und Kapitel ohne falsche Gesamtdauer. |
| Elternwelt | PIN, echte Live-/Vollbildvorschau ohne Medienbefehle, Zuschnitt, Palette, Design-Import, Verwerfen/Speichern und gerätegetrennte Persistenz. |
| Schnellmenü/B1 | WLAN ohne Systemdialog, Helligkeit und Lautstärke mit schnellen Bewegungen, MQTT-Änderungen nachvollziehen, Benachrichtigungen zugänglich, native Android-Schnelleinstellungen gesperrt. |
| B2–E | Mediensteuerung, Nutzungsregeln, Offline-Betrieb, Phase-E-Durchsagen, Fokus und sichere Wiederaufnahme. |

**Download:** [Signierter Code 63 als ZIP mit Prüfsumme](https://github.com/4meinereiner/freekiosk/actions/runs/48424425753/artifacts/16345101967)

1. Auf Hörwelt 1 zuerst das Update ohne Deinstallation vorbereiten. Danach PIN, Owner/Accessibility, WLAN und Benachrichtigungen prüfen. Die nativen Android-Schnelleinstellungen müssen gesperrt bleiben.
2. Mit mindestens neun freigegebenen Apps bei Standard- und großer Schrift testen. Zwischen App-Seiten wechseln und Ausschnitt, Text und Touch-Ziele vergleichen.
3. In der Elternwelt Bildausschnitt, Palette und Symbolgröße ändern. Vorschau und gespeicherten Launcher vergleichen. Verwerfen und einen Neustart getrennt prüfen.
4. Voice pausieren und abspielen, anschließend eine Durchsage während des Hörens auslösen. Wiedergabestatus, Zeitregeln und zulässige Wiederaufnahme prüfen.
5. Regler schnell bewegen und danach über HA gegensteuern. Helligkeits-Mindestwert und Android-Lautstärkestufen berücksichtigen. Ausschalten über Seiten- und Leiser-Taste, wieder einschalten und die Einstellungen kontrollieren. Auf Hörwelt 2 wiederholen und gerätespezifische Einstellungen und MQTT-Identitäten vergleichen.
