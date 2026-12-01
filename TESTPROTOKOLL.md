# Testprotokoll / Abnahmematrix
Stand 01.12.2026; Baseline V0.5 (Code 57). Ergebnisse aus bisherigen Nutzerberichten/ADB-Ausgaben; keine neuen Gerätetests bei Paketerstellung. P = im bisherigen Umfang praktisch bestätigt, O = offen, F = bekannter Fehler, Z = bewusst zurückgestellt. P ist keine umfassende Sicherheits- oder Kombinationsprüfung. Für neue Builds Regressionen prüfen, nicht stillschweigend Ergebnisse übertragen.

| Test-ID | Bezug | Prüfgegenstand | V0.5 |
|---|---|---|---|
| T01 | 001,020 | APK installiert, Code 57, signierter Build | P |
| T02 | 001,013 | Alter Owner entfernt, neuer Owner aktiv, alte App deinstalliert, ohne Werksreset | P |
| T03 | 013 | Accessibility, MainActivity als HOME, Kinderoberfläche nach Reboot, Hintergrunddienste | P |
| T04 | 011,012 | HA erkennt neues Gerät; MQTT nach Reboot online, Lautstärke/Helligkeit | P |
| T05 | 012 | WLAN aus/an, MQTT verbindet sich wieder | P |
| T06 | 010 | Voice Play/Pause/Stopp, Titel, Position, Status | P |
| T07 | 010 | Voice Limit, Bonus über MQTT, individuelle Sperre | P |
| T08 | 010 | Pocket Casts, ARD, Amazon Music Mediensteuerung (Nutzer allgemein bestätigt; Einzelbefehle/Metadaten je App nicht separat nachgewiesen) | P |
| T09 | 011 | Globale Wiedergabesperre, globales Limit über MQTT einstellen | P |
| T10 | 003,005 | App-Limit 1 min, Hauptschalter aus: spielt weiter; an: Limit wirkt | P |
| T11 | 006,014,015 | Bei global unbegrenzt 15 min Bonus korrekt angezeigt; Bonus/Overlay/Sprachwarnungen im getesteten Szenario funktionieren | P |
| T12 | 005,019 | Hörzeit bleibt nach Reboot erhalten | P |
| T13 | 005,019 | Hörzeitbegrenzung ohne WLAN; Erfassung bei ausgeschaltetem Display | P |
| T14 | 013 | Nutzer bestätigt sonstige Kiosk-Punkte der vorgelegten Liste: Home/Back/Recents, nicht freigegebene Apps, Browser, PIN, Installation/Links, Neustart, keine Umgehung durch App-Neustart (keine detaillierte Einzelbeweislage; ADB absichtlich aktiv) | P* |
| T15 | 013a | Android-Einstellungen über Benachrichtigungsleiste/Zahnrad erreichbar | F |
| T16 | 004 | Automatischer Tageswechsel, Bonusreset | O |
| T17 | 005 | Separater Test globales Limit, Kombination global/App-Limit | O |
| T18 | 007 | Wochenplan, auch bei Hauptschalter aus, offline, über Mitternacht | Z |
| T19 | 003,005,006 | Manuelle Sperren bei Limits aus, Pausen/Parallelwiedergabe, Bonus-Idempotenz, DST/Rollover/Reboot-Grenzfälle | O |
| T20 | 011 | HA Bildschirm an/aus, Reboot, TTS, globaler Bonus, Hauptschalter via MQTT separat | O |
| T21 | 012,023 | Zwei Geräte gleichzeitig, eindeutige Namen, IDs/Topics/Discovery, isolierte Befehle und Zustände | O |
| T22 | 008–010 | Neue globale Steuerung, media_player, App-öffnen-Buttons, fehlende MediaSession, Sperren/Fehler | O |
| T23 | 013a | Einstellungen auch über Long-Press, Links/Intents gesperrt; WLAN und Benachrichtigungen weiter bedienbar; Elternmodus erlaubt | O |
| T24 | 020 | Nächstes Update über V0.5, Erhalt Owner/Rechte/IDs/Settings/Daten | O |
| T25 | 024 | Mehrseitige UI, Original-Icons, Uhr/Datum, Kamera/Galerie/Kalender, Weiterhören, zwei Designs, Persistenz | O |
| T26 | 022 | HA → Voice, Datei/Ordner, Offline-Playback, beide Ziele, Abbruch, Speicher, Hash/Pfad/Retry, Position bleibt | O |
| T27 | 025 | HA-TTS/Audio/Beep, Spracheingabe → Text → TTS, Ziel 1/2/beide, Limits, Fokus/Resume, Display aus, Offlinefehler | O |
| T28 | 026 | Anrufen/Annehmen/Ablehnen/Auflegen, Display aus, lokale Verbindung, Ruhezeiten, Datenschutz/Audio-Fokus, optionale Nachrichten | O |

## Praktische Testanweisungen (offene Kernfälle)
- **T16**: Verbrauch und Bonus vor 00:00 notieren, nach 00:00 lokale Gerätezeit prüfen (kein Uhrstellen auf Produktivgerät). Verbrauch/Bonus des Vortags weg, Limits erhalten. Wiederholen offline, Display aus, bei Wiedergabe über Mitternacht und nach Reboot; DST per automatisierten Zeittests.
- **T17/T19**: Andere Sperren/Pläne ausschließen, kleine Limits wählen. Global 1 min/App unbegrenzt → Stopp. Global unbegrenzt/App 1 min → Stopp. Beide Limits → jeweils kleineres Restbudget begrenzt; Bonus nur auf eine Ebene darf andere nicht umgehen. Beide erweitern → erwartete zusätzliche Dauer. Pausieren zählt nicht; parallel global nicht doppelt. Hauptschalter aus → kein Tageslimit, manuelle Sperre bleibt. MQTT-Play gegen Sperre versuchen.
- **T18** (zurückgestellt): Erlaubtes Zeitfenster mit Start/Ende in wenigen Minuten definieren; innerhalb Wiedergabe, außerhalb keine bzw. Stopp. Hauptschalter aus und offline wiederholen. Keine ungefragte Autowiedergabe beim Öffnen des Fensters. Nach Test alte Konfiguration wiederherstellen.
- **T23**: Im Kindermodus Benachrichtigungsleiste öffnen; WLAN aus/an, Bluetooth/Kopfhörer und Helligkeit soweit freigegeben. Zahnrad, Long-Press auf Tiles, Links aus Apps und andere Settings-Intents testen. Kein Zugriff auf geschützte Settings. PIN-Elternmodus erlaubt Settings, nach Rückkehr wieder gesperrt. Kein ungeschützter Moment nach Boot/Crash. Wenn native Leiste nicht sicher separierbar, Ersatzbedienung mit Nutzer abstimmen.
- **T21**: Beide Geräte online, gleiche APK, unterschiedliche Namen. Discovery/unique_id/Client-ID/Topics prüfen. Lautstärke, App öffnen, Sperre, globales/App-Limit und Bonus nur auf Gerät 1 ändern; Gerät 2 bleibt unverändert. Umgekehrt wiederholen. Beide gleichzeitig spielen, separate Metadaten/Statistiken. WLAN-Ausfall/Reboot eines Geräts lässt anderes unberührt. Rename/Update/Restore ohne Duplikate oder Identitätsübernahme. Tests auch bei zeitgleichen Befehlen.
- **T24**: Vor Update Version, Owner, Home, Accessibility, MQTT-IDs, Hörzeit/Limits/PIN/Freigaben sichern/notieren. Signatur/Code prüfen, `adb install -r` nur mit verifiziertem Release und Nutzerzustimmung. Nach Update und Reboot alle unverändert, Daten/Medien vorhanden, keine zweite Produktiv-App.
- **T26/T27/T28**: Konkrete Akzeptanzfälle in HW-022/025/026; erst mit eigenen Testmedien und freigegebenen Geräten prüfen. Reale Tests am zweiten Gerät sind zwingend für V1.0.

## Automatisierte Nachweise zum Ausgangsstand

| Ebene | Befund | Quelle |
|---|---|---|
| JavaScript, früherer lokaler Lauf | 36/36 in sieben Suiten mit 30 s Einzeltest-Timeout. Erster Lauf mit 5 s brach beim bestehenden `CloudPromoBanner`-Test wegen Timeout ab. | Lokale V0.5-Projektnotiz, in Phase A nicht erneut ausgeführt |
| Kotlin/JUnit, früherer lokaler Lauf | 6/6 gemeldet. Die sechs Tests im Quellstand decken Tagesanteil, parallele Wiedergabe, Limitwerte, Discovery-Kennung, beobachtete Intervalle und manuelle Sperre ab. | Lokale V0.5-Projektnotiz und `HoerweltTimeTest.kt` |
| GitHub Actions | JS-Tests, Prüfung des dauerhaften Schlüssels, Android-Release-Unit-Tests, signierter Build, APK-Prüfung und Upload erfolgreich. | [Lauf 46504386986](https://github.com/4meinereiner/freekiosk/actions/runs/46504386986), Commit `04dca383c87afb242598c7c01b2b3382150dfc9c` |
| Phase A | Quellbaum und vorhandene CI-Ergebnisse geprüft. Die lokale `app-release.apk` stimmt mit ihrer SHA-256-Datei überein (`0daa0364ecf7db4941402d896e5505af29be0c1d413c37faf29fc84103b26df2`). | Lokaler Dateihash und GitHub-Metadaten. Kein neuer Geräte- oder App-Test. |

Historischer Nutzerbericht zu V0.4 (Code 56): Voice-Overlay und Sprachansage mit Medienabsenkung bzw. Pause funktionierten; bei +15 Minuten erschienen 13 Minuten. T11 erfasst das später bestätigte V0.5-Szenario bei global unbegrenzt. Die Prüfung mit beiden Limits, bereits überzogenem Budget und den getrennten lokalen und MQTT-Freigaben bleibt offen.

## Ergebnisvorlage je Build
Datum, Commit, VersionCode, Gerät/Android-Version, Test-ID, Voraussetzungen, Aktion, Soll, Ist, Ergebnis, Nachweis (Log/Screenshot/Nutzerbericht), Regression/Blocker. Für automatisierte Tests zusätzlich Befehl, Exitcode und relevante Ausgabe. Kein pauschales „alles bestanden“.
