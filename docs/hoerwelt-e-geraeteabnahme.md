# Hörwelt · Geräteabnahme T27

**Praxis für Code 62 auf beiden Galaxy A15 offen.** HA 0.2.0 als [Teststand](https://github.com/4meinereiner/hoerwelt-ha/tree/259bfdebc864fec24a57be3cd0657d20b7fcfd5e) in isolierter HA-Umgebung verwenden. Produktive Geräte und HA nur nach separater Freigabe verändern.

| Reihenfolge | Prüfung und erwartetes Ergebnis |
|---|---|
| 1 · Update-Erhalt | Code 61 → 62 auf dem ersten A15 als Update über den bestehenden PIN-Wartungsweg. Paket, Owner, Accessibility, Lock Task, PIN, Apps, Nutzungswerte, Designs und MQTT-ID prüfen. |
| 2 · Ziele und Auth | Pro Gerät eigenen Schlüssel koppeln. 1/2/beide über Dashboard wählen. Gerät ohne Auftrag bleibt still. Falscher Schlüssel, fremdes Präfix, abgelaufene Nachricht, retained Replay nach Reconnect und dieselbe ID vor/nach Neustart dürfen keine zweite Ausgabe auslösen. Bereits laufende Ausgabe beim WLAN-Abbruch und anschließendem Reconnect beobachten. |
| 3 · Doppelter Zeitcheck | Globales Hörlimit eines Geräts aufbrauchen. Normale URL, Legacy-TTS und Beep, HA-Mediaplayer und HTTP prüfen. Gekoppelte Elternansage hören; Verbrauch vor/nach vergleichen. Bei erlaubtem URL-Start zur Laufzeit Limit erreichen lassen und Stoppen beobachten. Globalen Verbrauch einer überlappenden Voice-Sitzung kontrollieren. |
| 4 · Audio, Stopp und Rückkehr | Voice und Pocket Casts in je einem Test. Signalton, Ansage, Pegel einzeln, Display aus ohne Aufwecken, Bluetooth, laufendes Spiel und Sprachwarnung prüfen. Nach Stopp/Ende nur dieselbe vorher laufende und weiterhin erlaubte Session fortsetzen. Während Ansage sperren, App wechseln und Fokus stören. Vorher schon pausierte oder fremde App darf nicht starten. |
| 5 · Fehler und Assist | Stimmdatei fehlt, Fokus abgewiesen, Gerät offline und verlorene Antwort prüfen. Dashboard zeigt gesendet, empfangen, gestartet, abgeschlossen bzw. Fehler. Lokales HA-Mikrofon und Whisper mit freiem deutschem Text testen. Erstes und zweites Gerät separat mit B1–C-Resten abnehmen. |

Geräte- und HA-Uhr müssen für HMAC-Gültigkeit ausreichend übereinstimmen. MQTT-Schreibrechte und Status-Leserechte je Präfix begrenzen. Gerät 1 darf keine Befehle an Gerät 2 veröffentlichen. Der HA-Broker-Client soll Audiorechte nur für die gewählten Geräte bekommen. Der native Code meldet gerätespezifische Fehler ohne Durchsagetext.

Häufige Fehlercodes: `not_paired` (Geräteschlüssel fehlt), `unauthorized` (Schlüssel oder Ziel stimmt nicht), `voice_missing` (deutsche Offline-Stimme fehlt), `focus_denied` (Android verweigert Audio-Fokus), `device_timeout` (keine rechtzeitige Geräterückmeldung). Bei `focus_lost` oder einer nicht eindeutig beobachteten Pause startet Hörwelt keine Sitzung selbst neu.
