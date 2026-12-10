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
| T29 | 029 | Universelle App-Zeitverwaltung, getrennte Budgets, Kiosk-Durchsetzung und MQTT auf zwei Geräten | O |
| T30 | 027 | Teams Free: Konto/Update, Familienkontakte, Anrufe und Audio in One UI/Lock Task | O |
| T31 | 028 | Familienkalender: selektive HA-Daten, Offline-Cache, Änderungen, Erinnerungen, zwei Geräte und Wanddisplay-Profil | O |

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

## Phase B1 · Samsung Galaxy A15 (HW-013a, T03/T14/T15/T23/T24)

Ausgangsstand V0.5, Code 57. Testkandidat `2.0.0-hoerwelt.6-b1`, Code 58 ([Buildlauf 46596758506](https://github.com/4meinereiner/freekiosk/actions/runs/46596758506)). Die bisherigen V0.5-Ergebnisse in der Tabelle bleiben gültig für V0.5. T23/T24 für den Kandidaten sind teilweise praktisch geprüft; siehe Gerätebefund unten.

| Schritt | Aktion und erwartetes Ergebnis |
|---|---|
| 1 · Update | Vorher Owner, MQTT-Gerät/IDs, Hörzeit/Limits, App-Freigaben und Medien notieren. Den [signierten Testkandidaten](https://github.com/4meinereiner/freekiosk/actions/runs/46596758506/artifacts/15462871360) aus dem verlinkten Lauf verwenden. Das ZIP enthält `app-release.apk` und die Prüfsumme. Der historische Artefaktname im Workflow lautet `hoerwelt-v05-arm64`. ZIP entpacken und nach Freigabe am Testgerät `adb install -r app-release.apk` ausführen. Kein Werksreset oder erneutes Provisionieren. Bei zwei angeschlossenen Geräten `adb -s SERIENNUMMER …` verwenden. Mit `adb shell dumpsys package com.freekiosk.hoerwelt.v03` den neuen Versionscode 58 prüfen. Bisheriger Owner, Daten und MQTT-Gerät müssen erhalten bleiben. |
| 2 · Lock Task und Leiste | Im Kindermodus und in Voice von oben wischen, bei ausgeblendeter Statusleiste zweimal. Die Benachrichtigungsliste muss sich öffnen und eine erwartete Testbenachrichtigung anzeigen. Für diesen Versuch in den PIN-geschützten Kiosk-Optionen „Benachrichtigungen zulassen“ einschalten. Bei Diagnose per USB: `adb shell dumpsys activity activities` auf `LOCKED` und `adb shell dpm list-owners` auf den bestehenden Hörwelt-Owner prüfen. |
| 3 · Einstellungen blockiert | Zahnrad, langen Druck auf WLAN/Bluetooth und Einstellungen-Verweise aus einer erlaubten App oder Benachrichtigung prüfen, soweit die Elemente auf dem Samsung angeboten werden. Android-Einstellungen dürfen im Kindermodus nie erscheinen. Den Test auf der Hörwelt-Startseite und nach Wechsel in mindestens eine Medien-App durchführen. |
| 4 · WLAN und Medien | Im Hörwelt-Mehrfach-App-Raster „WLAN“ antippen. WLAN ausschalten, lokale Voice-Wiedergabe und Hörzeitlimit prüfen, WLAN wieder einschalten. Das bekannte WLAN sowie MQTT in Home Assistant sollen wieder verbinden. Benachrichtigungsleiste, Uhr/Akku (bei freigegebenen Systeminfos), vorhandene Bluetooth-Kopfhörer und Medienregelung prüfen. Neu-Pairing separat prüfen, da One UI dafür einen Settings-Dialog verwenden kann. |
| 5 · Elternzugang | Am Elternzugang falschen PIN ausprobieren, danach mit gültigem PIN die Hörwelt-Einstellungen und dort die System-Einstellungen öffnen. Mit Zurück oder Home zu Hörwelt zurückkehren, Elternbereich verlassen und Schritt 3 wiederholen. Die Sperre muss erneut gelten. |
| 6 · Neustart | Samsung mit WLAN an und anschließend einmal mit WLAN aus neu starten. Sobald die Bedienoberfläche verfügbar ist, Schritte 2–4 wiederholen. Während des Startens ebenfalls beobachten, ob sich Einstellungen über die Leiste öffnen lassen. Sicherstellen, dass HOME und Hörwelt-Dienste wieder aktiv sind. |

Für jeden Fehler Android-/One-UI-Version, App/Ansicht, beobachtetes Verhalten und tatsächlichen Lock-Task-Status notieren. Falls One UI native Schnellkacheln ausblendet, zählt der Hörwelt-WLAN-Schalter als vorgesehener Bedienweg. Eine fehlende Benachrichtigungsleiste, ein nicht schaltbares WLAN oder ein erreichbares Settings-Fenster ist ein offen zu dokumentierender Befund.

Automatisierter Stand dieses Kandidaten: 38/38 JavaScript-Tests (acht Suiten), einschließlich beider WLAN-Schalter-Tests. `:app:testReleaseUnitTest` erfolgreich, einschließlich Tests der Settings-Allowlist und der API-abhängigen Lock-Task-Flags. CI hat APK-Signatur, Produktivpaket und Kiosk-Komponenten bestätigt. Im Buildprotokoll ist VersionCode 58 belegt.


### Gerätebefund 01.12.2026 · Code 58

Nutzerbericht und ADB, erstes Galaxy A15. Version, Device Owner und Accessibility bestätigt. Erste Settings-Tests mit `mLockTaskModeState=NONE` nicht als gültige Kindermodusprüfung werten; Lock Mode und Benachrichtigungsfreigabe waren aus. Nach Aktivierung ADB `LOCKED`. Benachrichtigungen sichtbar (zunächst im Formular offen, anschließend nach Reboot ausdrücklich bestanden); Zahnrad und native WLAN/Bluetooth-Kacheln ausgeblendet, daher kein Settings-Zugang darüber, Long-Press nicht separat ausführbar. Nicht freigegebene Apps über Mitteilungen nicht startbar; erlaubte Hörspiel-Apps, Ton und eigener WLAN-Schalter funktionieren. PIN-geschützter Settings-Zugang über Advanced funktioniert. Nach Reboot acht von acht Nutzerprüfungen bestanden: automatischer Start, Lock Task, Settings-Sperre, Hörzeit/Limits erhalten, HA online, Lautstärke/Mediensteuerung, Benachrichtigungsleiste, Hörspielwiedergabe. Native Schnellkacheln einschließlich Helligkeit und Taschenlampe fehlen erwartungsgemäß im Lock Task; sichere eigene Schnellfunktionen als späterer UI-Ansatz, Bluetooth/Taschenlampe technisch noch zu prüfen.

T23/T24: Kernbefunde positiv. Ergänzende Geräteprüfungen: falscher Eltern-PIN wird abgewiesen; Benachrichtigungsleiste und Settings-Sperre auch in Voice; Voice und Hörzeitlimit ohne WLAN; Neustart ohne WLAN mit aktivem Kindermodus und Hörzeitlimit; MQTT-Wiederverbindung nach WLAN an; MQTT-Lautstärke auch in Voice. Alle sechs genannten Fälle bestanden. Bluetooth-Kopfhörer bleiben offen. Vollständiger Update-Erhalt (insbesondere Freigaben, Medien und sonstige Einstellungen) und zweites Gerät noch nicht vollständig belegt. Einstellungen-Verweise soweit angeboten geprüft; Bluetooth/Pairing und vollständige Update-Abnahme offen. Kein neuer automatisierter Gerätetest ausgeführt.

**B2 · Offener Gerätefehler HW-011 (MQTT-Helligkeit), 01.12.2026:** Auf dem Galaxy A15 mit Code 58 und aktivem Lock Task reagiert der HA-Helligkeitsregler auf der Hörwelt-Startseite schnell und korrekt, in Voice dagegen nicht zuverlässig (Nutzervergleich). ADB-Log: neun native MQTT-Dispatches für `setBrightness` zwischen 22:17:38 und 22:19:13; neun JS-Empfangseinträge gebündelt um 22:22:56. Der MQTT-Empfang funktioniert; der JS-abhängige Verarbeitungspfad ist im Hintergrund verzögert. Quellstand `d6eddce`: `KioskMqttClient` → `MqttModule` → `onApiCommand` → `KioskScreen`/Brightness-Modul; Lautstärke wird bereits nativ behandelt. `DisplayTab` blendet Helligkeitsoptionen im Modus `external_app` aus. Die genaue Ursache der JS-Verzögerung ist noch nicht nachgewiesen; ein Fenster-Override kann zusätzlich von der tatsächlich sichtbaren App abhängen.

**F im B1-Teststand (Code 58).** T20a · HW-011: HA-Helligkeit 20/80 % auf Hörwelt-Startseite und in Voice bei aktivem Lock Task, sichtbare Änderung und Istwert getrennt prüfen; weitere freigegebene App, rasche Sollwertfolge (letzter Wert bleibt), App-Wechsel, Rückkehr, Display aus/an ohne unbeabsichtigtes Aufwecken, Neustart, MQTT-Reconnect, fehlendes System-Schreibrecht, unzulässige Payloads und zwei getrennte Geräte. Lokalen Regler bei späterer UI-Integration gegen denselben Zustand prüfen. Keine Regression bei T23, Lautstärke und Mediensteuerung.

## T25 · Kinderoberfläche und Themes (HW-024)

**Erste Gerätevermessung 01.12.2026:** ADB am ersten Galaxy A15: `wm size` Physical size 1080x2340, `wm density` Physical density 450, kein Override gemeldet; `font_scale` 1.0; `ro.build.version.release` 17, `ro.build.version.oneui` 90000 (als One UI 9.0 interpretiert). Daraus rechnerisch 384 × 832 dp bei Faktor 450/160 = 2,8125, vor Insets. Tatsächliche Fenstergröße, Kamera-/Systemleisten-Insets, Navigation und große Schrift noch messen; T25a nur teilweise erfüllt.

**Uhr/Statusleiste:** Nutzerentscheidung 01.12.2026 (Variante B): eigene gut lesbare Uhr als gestalterischer Bestandteil der Hörwelt-Startseite, kleiner und weniger dominant als im bisherigen Entwurf, mit Wochentag und Datum. Keine zweite sichtbare Systemuhr gleichzeitig. Native Statusleiste nur auf der Hörwelt-Oberfläche ausblenden, soweit Android/One UI das mit weiterhin erreichbaren Benachrichtigungen und aktivem Lock Task sicher unterstützt. WLAN und Akku über eigene kompakte Anzeige, WLAN-Kurzweg beibehalten; auf Folgeseiten maximal eine kompakte eigene Uhr. Kein globaler Eingriff in System-UI fremder Apps und keine Lockerung von HW-013a. Wenn die Kombination technisch nicht möglich ist, Alternative mit einer einzigen sichtbaren Uhr und erhaltenem Benachrichtigungszugang mit Nutzer abstimmen. Vorhandener SVG-Entwurf ist historisch und für diese Uhrentscheidung nicht maßgeblich.

T25a: erste Displayvermessung erfolgt, siehe unten; übrige Fälle offen. Die Geräteabnahme setzt beide Samsung und den entsprechenden Zielbuild voraus. [Entwurf und Umsetzungsplan](docs/hoerwelt-c-kinderoberflaeche.md)

| Fall | Abnahmekriterium |
|---|---|
| T25a · A15-Geometrie | Entwurfsrahmen in 9:19,5. Auf dem Gerät tatsächlich genutzte Fläche samt Insets, Auflösung und Schriftgröße dokumentieren. Mit Standard- und großer Schrift sowie Gesten-/Tastennavigation bleiben Uhr, Status, App-Namen, Zeit und Navigation lesbar und erreichbar. |
| T25b · Seiten | Kind findet eine zusätzliche App und kehrt per sichtbarem Ziel zur Startseite zurück. Wischen funktioniert ebenfalls. Leere Zusatzseiten fehlen. Bei null oder einer App bleibt der neue Launcher bedienbar. |
| T25c · App-Lebenszyklus | Original-Icons, Kamera, Kalender und Galerie prüfen. Neue freigegebene Audio- und Nicht-Medien-Apps erscheinen automatisch. Austausch zweier Pakete bei unveränderter Anzahl, Update und Deinstallation aktualisieren Anzeige und Icon. Keine entfernte Freigabe wird implizit wieder erteilt. |
| T25d · Zeiten und Sperre | 12 Minuten App und 5 Minuten global erscheinen als „Noch 5 Min.“. Außerdem unbegrenzt, ausgenommen mit/ohne Einzellimit, unter einer Minute, abgelaufen, manuell, Wochenplan und fehlender Status prüfen. Sperrgrund ist ohne Rückgriff auf Farbe erkennbar. |
| T25e · Weiterhören | Titel/App öffnet genau das gewählte erlaubte Paket. Geeignete Session unterstützt getrenntes Play/Pause. Fehlende Session, Titel, Cover oder Dauer, Mehrdeutigkeit und gesperrte App testen. Keine unerwartete Wiedergabe. |
| T25f · Theme-Unabhängigkeit | Zwei Farben × zwei Bilder kreuzweise prüfen. Palettenwechsel erhält Bild/Zuschnitt, Bildwechsel erhält Palette. Auswahl ohne Bild sowie ungültiges oder fehlendes Bild fallen kontrolliert zurück. Layout, Icons, Lesbarkeit und Sperrstatus bleiben bei jeder Kombination korrekt. |
| T25g · Persistenz und Geräte | Hörwelt 1 und 2 haben unterschiedliche Reihenfolgen, Startseiten, Paletten und Bilder. Neustart und Update erhalten diese je Gerät. Offline bleiben Uhr, Datum, Apps, native Zeitregeln und lokal verfügbare Wiedergabe nutzbar. |
| T25h · Kiosk und Elternzugang | WLAN-Schnellweg, Hinweis auf Sperren und PIN-Einstieg mit echtem Kindermodus prüfen. Layout- und Theme-Änderung erst nach PIN. Startwege von App-Kachel und Weiterhören respektieren B1/B2/B3. B1-Abnahme separat nachweisen. |

## T26 · D0-Voruntersuchung am ersten A15 (01.12.2026)

Erstes Galaxy A15, Hörwelt Code 58, Voice `26.11.1` (Code 5411104, Paket `de.ph1b.audiobook`, targetSdk 36). ADB `dumpsys activity permissions` zeigt für Voice den Tree `content://com.android.externalstorage.documents/tree/primary%3AHoerbucher` mit Prefix-Grant; Persistenz und genaue Grant-Modi aus gefilterter Ausgabe nicht belegt. Bestehende Bibliothek `/sdcard/Hoerbucher` unverändert lassen. Zwei einzelne MP3-Testkopien in der Wurzel wurden nach Öffnen der Bibliothek erkannt (zweiter Versuch bestätigt erneuten Scan); kein erzwungener App-Kaltstart oder erneuter Picker nötig. Zwei MP3 in einem direkten Unterordner wurden als zwei Einzelbücher erkannt; nach Verschieben ausschließlich des Testordners unter eine zusätzliche Reihenebene wurde das Mehrkapitelbuch korrekt erkannt. Nutzer bestätigt erhaltene bisherige Wiedergabepositionen und Offline-Abspielbarkeit des neuen Testbuchs. Daraus für diese Bibliothekskonfiguration: `Hoerbucher/<Reihe>/<Buch>/<Kapiteldateien>`, Einzeldatei in Wurzel funktioniert ebenfalls. Keine Annahme über andere Voice-Modi; Basisordner je Gerät konfigurierbar. ADB-Kopien sind kein Nachweis für Schreibrechte der Hörwelt-App. M4B, Lesezeichen separat, Neustart nach neuem Transfer, Verhalten während Teilkopien, SAF-Grant für Hörwelt, Staging/Publish, Wiederaufnahme und HA-Übertragung sowie zweites Gerät noch offen. Testkopien noch zu entfernen; Originalbestand unangetastet.

T26 bleibt offen; D0-MP3-Teilprüfungen bestanden, vollständige Transferabnahme nicht erfolgt. Keine neue APK und keine automatisierten Tests.

## T29 · Universelle App-Zeitverwaltung (HW-029)

Alle Fälle **offen**. Abnahme mit signiertem Zielbuild auf zwei Galaxy A15 und der jeweiligen Android-/One-UI-Version. Automatisierte Zeit- und MQTT-Tests sowie reale Gerätenachweise separat erfassen. B1-Ergebnisse bleiben davon getrennt.

| Fall | Abnahmekriterium |
|---|---|
| T29a · Migration und Freigabe | Update von einem bestehenden Hörwelt-Stand mit Hörzeit, Limit, Bonus, Sperre und Wochenplan. Werte und Hörzeitkategorie bleiben vorhanden. Neu freigegebenes Spiel erscheint in Kinderoberfläche, PIN-Elternliste und HA ohne erste Wiedergabe. Als Bildschirmzeit voreingestellt. Eine nicht freigegebene App erscheint dort nicht. |
| T29b · Erfassung | Voice bei Display aus und im Hintergrund zählen, Pause nicht. Spiel nur sichtbar, im Vordergrund und entsperrt zählen. Spiel und Voice gleichzeitig belasten getrennte Budgets. Zwei gleichzeitig laufende Hör-Apps zählen global einmal. Elternmodus/Hörwelt zählen nicht als Bildschirmzeit, fortlaufende Kinderwiedergabe zählt weiter. Autorisierte Durchsage selbst zählt nicht. Prüfe App-Wechsel, Benachrichtigungsleiste, Tastatur, Sperre und Bildschirm aus anhand von Zeitmarken. |
| T29c · Regeln | Unbegrenztes App-Limit und endliches globales Budget, umgekehrter Fall, beide endlich und beide unbegrenzt. Bonus auf App bzw. global jeweils allein verlängert nur den eigenen Geltungsbereich. Ist das andere Budget verbraucht, bleibt es bindend. Ausgenommen belastet kein globales Budget, endliches Einzellimit wirkt nur lokal. Hauptschalter aus: Verbrauch steigt, Tageslimits greifen nicht, Sperre/Wochenplan bleiben wirksam. Reaktivierung verwendet den erfassten Verbrauch. |
| T29d · Kalender und Persistenz | Verbrauch und Bonus nach Reboot/Prozessneustart unverändert wiederfinden. Über Mitternacht laufende Hör- und Bildschirmnutzung korrekt den beiden Tagen zuordnen. Tagesbonus zurücksetzen, Regeln erhalten. Automatisiert Sommer-/Winterzeit, Uhr-/Zonenwechsel und rückwärts springende Uhr prüfen. Live Limits oder Kategorie wechseln. App-Verbrauch bleibt und bereits verbrauchte Globalzeit bleibt ihrer ursprünglichen Kategorie zugeordnet. |
| T29e · Sperren und Fehlersicherheit | Ablauf der Hörzeit stoppt die betroffene Session, Ablauf der Bildschirmzeit bringt nur die betreffende Vordergrund-App zurück zu Hörwelt. Voice läuft beim Ende eines parallelen Spiels weiter, soweit erlaubt. Launcher, Benachrichtigung, App-Link und MQTT dürfen den erneuten unzulässigen Start nicht ermöglichen. Fehlende bzw. entzogene Accessibility-, Usage-Access- oder Medienrechte, Prozessausfall und mehrdeutige Vordergrundfenster auslösen. Keine automatische unbegrenzte Freigabe. Split-Screen, Pop-up/PiP, Home, Recents, Systemdialoge und B1-Benachrichtigungsleiste am Gerät prüfen. |
| T29f · HA und zwei Geräte | Zwei gleiche Geräte mit gleicher App und unterschiedlichen Budgets betreiben. Einseitig Limit, Bonus, Sperre und Start auslösen. Andere Instanz unverändert. Bildschirmzeit und einzelne App-Attribute plausibel, Alt-Hörzeit-ID und Automationen stabil. Offline-Durchsetzung bleibt aktiv. Bei Reconnect keine Duplikate oder veralteten Startbefehle. |
| T29g · App-Lebenszyklus | App-Update, Deinstallation am selben Tag, Neuinstallation und Entzug der Elternfreigabe. Kein Zählerreset durch Neuinstallation am selben Tag und kein automatisches Wiedererteilen einer entfernten Freigabe. Nur eindeutig zugeordnete eigene Discovery-Einträge des betroffenen Pakets entfernen. Hörwelt-Gerät und andere Apps bleiben erhalten. |
| T29h · Bedienung und Grenzen | Eltern finden Kategorie, individuelles Limit und Sperrstatus in einer PIN-geschützten Liste. Zusatzzeit und Zeitplan in den Details. Kind erhält verständliche Restzeit bzw. Sperrgrund. Warnungen unterbrechen keine anderen erlaubten Aktivitäten. Unbekannte bzw. fehlerhafte Medien-Sessions werden vor Freigabe als Hörzeit-Profil geprüft. |

Zeitmessung je Fall mit Testuhr oder Gerätezeitstempeln belegen. Toleranz aus dem tatsächlichen Mess- und Persistenzintervall ableiten und vor der Hardwareabnahme festlegen. Ergänzende Regressionen: T16–T19, T21–T24 und T27 im jeweils betroffenen Umfang.

## Offene Gerätepraxis · Reihenfolge

Prüfstatus und bisherige Nachweise stehen in der Matrix oben. V0.5-Praxisbefunde bleiben gültig für den damaligen Stand. B1 Code 58 ist gebaut und automatisiert geprüft. Seine Geräteabnahme bleibt offen. B2/B3/C/D und F27/F28 sind hier Planung, E und HW-026 behalten ihre bestehenden offenen Abnahmen.

| Reihenfolge | Umgebung | Nachweis |
|---|---|---|
| 1 · B1-Gate | 1 A15, WLAN/HA für MQTT-Rückkehr und Offline-Teil ohne WLAN | T23/T24 zuerst mit signiertem B1-Kandidaten. Zahnrad, Long-Press, App-Verweise, WLAN, Benachrichtigungen, Eltern-PIN, Reboot und Erhalt von Owner, Daten und MQTT-ID. T15 ist ein V0.5-Befund. |
| 2 · Einzelgerät-Machbarkeit | 1 A15, jeweils auch offline | T29b/e: Vordergrund, Bildschirmzeit, Sperre und alternative App-Starts. T25a: logische Maße, Insets, Systemleisten, Schrift/Navigationsmodus. T26 D0: Voice-Scan, SAF-Ordner, eine M4B und ein MP3-Kapitelordner, Lesezeichen und Offline-Wiedergabe. Diese Messungen sind nach B1 unabhängig voneinander möglich. |
| 3 · Medien und MQTT | 1 A15 + HA zuerst. 2 A15 + HA für Isolation | T20/T22: Geräte-, App-, Mediensteuerung und TTS-Einstiege. T21/T29f: parallele Befehle, Discovery, Namen, Reconnect und Offline-Läufe je Samsung, inklusive keine geräteübergreifende Wirkung. |
| 4 · Zeitgrenzen | 1 A15, offline und mit HA-Änderung. Danach 2 Geräte für Isolation | T16–T19/T29c,d,g: getrennte und kombinierte Limits, Bonus pro betroffenem Umfang, Stopp/Wiederfreigabe, Neustart und Tageswechsel. T18 Wochenfenster bleibt zurückgestellt. Langlebige Nachweise über reale Mitternacht und reale Wochenfenster planen. |
| 5 · UI und Transfers | 1 A15 zunächst, 2 in der Abnahme. T26 Transfer mit HA, Wiedergabe offline | T25 und T26 vollständig inkl. neun Plätze sofern möglich, Rasteralternativen, Themes je Gerät, Import, Downloads an 1/2/beide, Berechtigungen, Abbruch/Resume und Zustandserhalt. |
| 6 · Audio und Familie | T27 und T31 mit HA. T30 1 A15 + Familien-Gegenstelle, dann zweites A15 separat. T28 mit 2 A15 offline | Ansagen an 1/2/beide, Calls mit Display aus, Klingeln unter Kiosk, laufendes Hörspiel und zulässiger Resume. Kalenderfreigabe, Aktualisierung, Offline-Stände und Wanddisplay-Profil. HW-026 für lokale Anrufe ohne Internet gesondert. |
| Parallel automatisierbar | Testuhr, Testdaten, Broker-Fixtures/Testinstanz | HW-003–007/029: DST, Uhrsprung, Tages- und Wochenregeln, Bonus-Minimum und Legacy-Regression. B2: Isolation/ACL und Vertrag. C: Layout-/Theme-Resolver und ungültige Imports. D: Hash/Resume. F: Kalenderfilter und Revision, ganztägige/verschobene/abgesagte Termine, Cache-/Erinnerungs-Deduplikation. Automatisierte Belege ersetzen keine Geräteprüfungen. |

### T30 · Teams Free (HW-027)

- Mit Alters-/Kontofreigabe, autorisiertem Bezugsweg und B1-Kiosk auf einem A15 plus Familien-Gegenstelle testen. SIM leer, WLAN an. Google-Konto- und Installationszustand festhalten. Login, Anruf, Update-Erhalt und tatsächliche Gerätezustellung getrennt beurteilen. Auf dem zweiten A15 wiederholen.
- Audio/Video, Annehmen/Abweisen/Auflegen, mehrfache eingehende Versuche bei Launcher, gesperrtem oder ausgeschaltetem Display, nach Reboot und während Voice, jeweils mit Fokus und Zeitbuchung. Erlaubtes und inzwischen gesperrtes Hörspiel nach dem Anruf unterscheiden. Teams-Ausnahme zählt nicht in globale Zeitbudgets.
- Unbekannter Kontakt ein/aus, Gruppen, Suche, Favoriten, direkter Link falls vorhanden, In-App-Web, Dateien/Anhänge, Share-Picker und externe Intents prüfen. Bei fehlender belastbarer Kontaktgrenze nur beaufsichtigte Variante abnehmen. Schutz und Erreichbarkeit getrennt dokumentieren.

### T31 · Familienkalender (HW-028)

- HA-Testkalender mit privaten, kindbezogenen und gemeinsamen Terminen. Hörwelt 1, Hörwelt 2 und Wanddisplay-Profil erhalten ausschließlich ihre Freigaben. Fremde Topics/Revisionen und ungültige Daten gehen nicht in den Cache. Erfolgreicher leerer Snapshot entfernt Termine, Abruffehler behält die bisherige Kopie.
- Startvorschau, Tages-/Wochenansicht, ganztägig, Serie, Verschiebung/Absage, DST und Zeitzonenwechsel prüfen. WLAN trennen, Gerät neu starten, Frische-/Fehlerzustände und Wiederverbindung prüfen. Unveränderte oder erneut zugestellte Termine führen zu keiner zweiten Ansage.
- Bei aktivem Anruf oder Eltern-Durchsage bleibt Kalender-TTS nachgeordnet. Kalenderansicht belastet kein globales Budget. Erinnerungen sind optional. Ablauf/Entzug personenbezogener Daten sowie Cache-Gültigkeit dokumentieren.

## Ergebnisvorlage je Build
Datum, Commit, VersionCode, Gerät/Android-Version, Test-ID, Voraussetzungen, Aktion, Soll, Ist, Ergebnis, Nachweis (Log/Screenshot/Nutzerbericht), Regression/Blocker. Für automatisierte Tests zusätzlich Befehl, Exitcode und relevante Ausgabe. Kein pauschales „alles bestanden“.


## Phase B2 · Testkandidat Code 59

GitHub-CI erfolgreich. 39 JavaScript-Tests in neun Suiten, drei HA-Vertrags-/Adapter-Fixtures und die Android-Release-Unit-Suite einschließlich vier neuer B2-Fälle bestanden. APK-Paket, Versionscode 59, bestehende Kiosk-Komponenten und das bisherige Signaturzertifikat bestätigt. [CI-Lauf 46767113888](https://github.com/4meinereiner/freekiosk/actions/runs/46767113888). Die bisherigen Gerätebefunde zu Code 58 bleiben als Baseline erhalten.

| Test | Automatisiert abgedeckt | Praktische Abnahme offen |
|---|---|---|
| T20a | Wertebereich und Filter für retained Replay. Nativer Dispatch und Istwert-Rückmeldung sind im Quellcode geprüft. | HA 20 → 80 % in Hörwelt und Voice, je drei Wechsel und eine schnelle Wertfolge. Reaktion in Voice ohne Rückkehr zu Hörwelt beobachten. MQTT-`state.screen.brightness` und `brightnessSource` mit Systemwert vergleichen. Bei Bildschirm aus Wert ändern, kein Aufwecken, nach Einschalten und Neustart letzter Wert. WLAN-Reconnect ohne Wiederholung alter Werte, fehlendes Schreibrecht nur in separater Testkonfiguration. Der Wert 0 wird wie bei der bisherigen Helligkeitspersistenz auf den sichtbaren Mindestwert begrenzt. Ein Fenster-Override der Fremd-App kann den sichtbaren Wert übersteuern. `brightnessCommand` meldet Schreibannahme oder Fehler, getrennt vom Istwert. |
| T21 | Zwei simulierte Geräte mit getrennten IDs und MQTT-Pfaden. HA-Adapter-Fixture prüft isolierten Status und isolierte Befehle, LWT, Broker-Abbruch, frischen Snapshot nach Reconnect und Ablauf alter Snapshots. Import-Fixture prüft Erhalt der lokalen MQTT-Konfiguration. | Zwei A15, getrennte Namen und Broker-Konten. Geräte-/Client-ID und Discovery-`unique_id` vor und nach Update/Umbenennung vergleichen, keine doppelten Einträge. Gegenseitig Helligkeit, Lautstärke, App-Start und Medien steuern. WLAN-Ausfall/Reboot eines Geräts lässt das andere online. Fremdzugriff muss der Broker verweigern. Vorhandene Altentitäten bleiben erhalten. |
| T22 | Auswahl eindeutiger Sitzungen, Ablehnung mehrdeutiger Sitzungen, getrennte Budgetprüfung und blockiertes Play bei weiter möglichem Pause im HA-Fixture. | In isoliertem HA zwei echte `media_player` prüfen, einschließlich Zuordnung zum richtigen bestehenden MQTT-Gerät. Voice und Pocket Casts starten, jeweils Navigation ohne Play aus Hörwelt prüfen. Danach Play/Pause/Stop und angezeigte Metadaten testen. Manuelle globale und App-Sperre, Wochenplan, globales/App-Limit und einseitigen Bonus gegen Play/Toggle prüfen. Fehlender Medienzugriff/Sitzung und zwei parallele Sitzungen dürfen keinen unspezifischen Systembefehl auslösen. Tasten für nicht freigegebene bzw. entfernte Apps dürfen keinen App-Start auslösen. Im Elternmodus ohne aktiven Lock Task, bei ausgeschaltetem Display und für Android-Einstellungen muss der Fernstart gesperrt bleiben. |
| B1-Regressionsumfang | Bestehende JS- und Android-Unit-Suiten im CI-Lauf. Manifest/Kiosk-Komponenten und Signatur werden beim Build geprüft. | Auf Code 59 Device Owner, Accessibility, WLAN, Benachrichtigungsleiste, Settings-Sperre, lokales/offline Abspielen, Hörzeiten, Overlay und Sprache kontrollieren. Bluetooth sowie vollständiger Update-Erhalt und das zweite Gerät bleiben separat offen. |

Automatische App-öffnen-Tasten entstehen für freigegebene Apps mit bekannter MediaSession oder deklariertem Mediendienst. Apps ohne vorab erkennbaren Mediendienst erscheinen erst nach beobachteter Sitzung. Eine alte Taste bleibt im HA-Bestand, die aktuelle App-Freigabe und Lock Task entscheiden bei jedem Aufruf. Ein Startauftrag bestätigt Androids Dispatch, der beobachtete Wiedergabestatus kommt aus der MediaSession. Die Integration benötigt einen echten HA-/Broker-Test für Registry und ACL. Die praktische Abnahme benötigt einen Testbroker, isoliertes Home Assistant und die Samsung-Geräte.

### Gerätebefund Code 59 · 02.12.2026

**Gerätepraxis 02.12.2026, erstes Galaxy A15, Code 59 (Nutzerbefund):** T20a sieben von sieben gemeldeten Fällen bestanden: Helligkeit auf Hörwelt-Startseite und in Voice, schneller Sollwertwechsel mit letztem Wert, Änderung bei Display aus ohne Aufwecken, Erhalt beim Einschalten und Neustart, korrekte HA-Rückmeldung. Reaktion in Voice etwas träger als Lautstärke, vom Nutzer akzeptiert; keine Latenzmessung. T22 App-Start über bestehende MQTT-Entitäten: Voice, Pocket Casts, ARD Audiothek und Amazon Music funktionieren, Spotify nicht installiert. Acht von acht gemeldeten globalen Medienprüfungen bestanden: Pause, Play, Stop, Zielwechsel zu Pocket Casts, Titel/Status, Position/Dauer, Play bei manueller App-Sperre und ausgeschöpfter Hörzeit verhindert. Insgesamt 19/19 gemeldete Funktionsprüfungen, keine vollständige T20a/T22-Abnahme. Offen: weitere App-Helligkeit, Reconnect/Fehlerpayload/Berechtigungen und zweites Gerät; getrennte Start-/Autoplay-Beobachtung, Wochenregeln, getrennte Budgets/Bonus, fehlende/mehrdeutige Session, Fernstart bei nicht erlaubter App/Elternmodus/Display aus und echter HA-Adapter/Registry/ACL. T21 und vollständige B1-Regressionsprüfung weiterhin offen.

**Update-Wartungsweg 02.12.2026:** Code 58 zunächst per ADB bestätigt; direkter Installationsversuch blieb bei `Performing Streamed Install` und wurde mit Ctrl+C abgebrochen. Samsung meldete App nicht verfügbar/Gerätewartung derzeit nicht möglich. ADB zeigte Lock Task `LOCKED`, `dumpsys user` enthielt `no_install_apps` und `no_install_unknown_sources` (genaue Herkunft/Wirkung nicht bestimmt). Nutzer meldet erfolgreiches Update nach Anleitung: PIN-Elternmodus → Advanced → Android Settings → Open Android Settings, dort bleiben, Lock Task `NONE` prüfen und `adb install --no-streaming -r app-release.apk` ausführen. Die konkrete Nachher-ADB-Ausgabe für Lock Task und Versionscode wurde nicht mitgeteilt; Code 59 durch Nutzer-Testmeldung belegt. Ursache des ursprünglichen Hängers nicht abschließend isoliert (Lock Task und Installationsweg zugleich geändert). Kein Entfernen des Device Owner, keine Deinstallation als Lösungsweg. Nach Wartung zur Hörwelt-Startseite zurück, Code, Owner, Accessibility, Lock Task `LOCKED`, Einstellungen und MQTT-Identität prüfen. Vollständiger Update-Erhalt und Bluetooth bleiben offen. PIN-geschützter eigener Wartungsmodus als mögliche spätere Verbesserung, nicht umgesetzt.

**B3.0-Voruntersuchung (Code 58, erstes A15):** ADB `dumpsys activity activities` meldete `de.ph1b.audiobook` und `au.com.shiftyjelly.pocketcasts` als `topResumedActivity`. `dumpsys window` meldete für Hörwelt `mCurrentFocus` und `mFocusedApp` mit `com.freekiosk.hoerwelt.v03/com.freekiosk.MainActivity`. `appops get com.freekiosk.hoerwelt.v03 GET_USAGE_STATS` ergab `default; rejectTime=...`, ein Zugriff wurde abgewiesen. Keine Berechtigung erteilt. ADB-Shell-Erkennung ist kein Nachweis appinterner Messung. Native Accessibility-/UsageEvents-Diagnose, Display/Keyguard, sonstige Apps und Grenzfälle bleiben B3.0-Aufgaben.

### HA-Adapter 0.1.0 · Praxis 09.12.2026

**HA-Praxis 09.12.2026 (Nutzerbefund, ohne Samsung):** Adapter 0.1.0 aus dem separaten [Marketplace-Repository](https://github.com/4meinereiner/hoerwelt-ha) installiert und konfiguriert. Virtuelles Testpräfix `hoerwelt-lab/hoerwelt-0000000000000001_hw03_test`; Anzeige von Titel, App, Status, Position 12:34 / Dauer 1:00:00 und Lautstärke 40 % bestätigt. MQTT-Mitschnitt: zweimal play, next, zweimal Lautstärke 74, zweimal seek an `de.ph1b.audiobook` (1800000 und 1211000 ms); alle QoS 0, retain=false. Ursache der Doppelbefehle nicht bestimmt. Pause/Stop/previous über Adapter noch nicht im Mitschnitt bestätigt; Standardansicht bei pausiertem Status zeigt Play. Konstantes Testskript alle fünf Sekunden; keine Rückwirkung von Befehlen simuliert. Kein Nachweis Android-Ausführung, Registry-Zuordnung zu realem Gerät, ACL, zwei reale Geräte, Reconnect, Ablauf oder Marketplace-Update. [HA-Testprotokoll](https://github.com/4meinereiner/hoerwelt-ha/blob/69c1d5a6b35448e5754043bd830914a76218f90a/TESTPROTOKOLL.md).

**Nutzerentscheidung 09.12.2026:** Keine zusätzliche interaktive Gerätesimulation entwickeln. B3/B4 gemeinsam auf der bestehenden nativen Zeit- und Regelarchitektur implementieren und automatisiert prüfen; verbleibende B1/B2/B3/B4-Geräteprüfungen später mit beiden Samsung nachholen. Keine vollständige Gerätefreigabe daraus ableiten. T18-Wochenfenster bleiben gemäß bisheriger Priorisierung praktisch zurückgestellt; vorhandene Wochenregeln erhalten und automatisiert gegen Regression prüfen. Keine ungefragten Berechtigungsänderungen oder produktiven HA-Eingriffe.


## Phase B3/B4 · Testkandidat Code 60

[GitHub-CI 48290180750](https://github.com/4meinereiner/freekiosk/actions/runs/48290180750) erfolgreich. 39 JavaScript-Tests in neun Suiten, drei HA-Fixtures und die Android-Release-Unit-Suite einschließlich sechs neuer B3/B4-Fälle bestanden. Signierter ARM64-Build mit Code 60, Produktivpaket, Kiosk-Komponenten und bisherigem Signaturzertifikat bestätigt. Die Praxisbefunde zu älteren Builds bleiben als Baseline erhalten.

| ID | Automatisiert im Teststand | Gerätestand |
|---|---|---|
| T16 | Beide Seiten von Mitternacht, Verbrauch und Bonus am Folgetag, Sommer-/Winterzeit, Uhr-/Zonenwechsel, Neustart der Regelauswertung aus denselben Einstellungen, monotone Zeit und Messlücken. | Offen, einschließlich laufender realer Wiedergabe und Bildschirmnutzung über Mitternacht. |
| T17/T19 | Globale und individuelle Budgets, Bonus nach Überziehung, MQTT-Idempotenz, Hauptschalter/Manuell, Legacy- und Kategorienwechsel, Freigabe nur bei gültigem Zustand. | Offen, einschließlich Hintergrund/ausgeschaltetem Display, zwei laufenden Hör-Apps und parallelem Spielen. |
| T18 | Vorhandene Wochenfenster-Tests plus Regression Hauptschalter aus mit Zeitplan und manueller Sperre. | Zurückgestellt. |
| T29 | Migration aus vorhandenen Zählerwerten, Kategorien, bestätigte Vordergrundzustände, gleichbleibende MediaSession-Identität, Dauer begrenzter und kontinuierlich bestätigter Intervalle. | T29a–h offen. Accessibility und Geräteverhalten bei fehlender Beobachtung, native Durchsetzung und MQTT auf zwei Geräten am Samsung prüfen. |
| B1/B2 | Bestehende Android-, JS- und HA-Fixtures im CI-Lauf. APK-Manifest und Signatur geprüft. | Bisher gemeldete Gerätebefunde gelten für ihre jeweiligen Builds. Gemeinsame Regression auf Code 60 offen. |

[Praktische Checkliste und erwartete Ergebnisse](docs/hoerwelt-b34-geraeteabnahme.md).


## Phase C · Testkandidat Code 61

[GitHub-CI 48300279686](https://github.com/4meinereiner/freekiosk/actions/runs/48300279686) erfolgreich. 47 JavaScript-Tests in elf Suiten, drei HA-Fixtures und die Android-Release-Unit-Suite bestanden. ARM64, Code 61, Produktivpaket, Kiosk-Komponenten und bisheriges Signaturzertifikat bestätigt.

| Abnahme | Automatisiert in Code 61 | Praxis |
|---|---|---|
| T25a/b | A15-Modellgröße, Drei-/Vierspalten-Raster, Ausweichraster bei großer Schrift/kleiner Fläche, null/eine/viele Apps und Seitenwechsel im Layoutmodell. | Nutzbare Fläche, Systemleisten, Wisch- und Touch-Ziele, lange Namen, Font-Scale und Navigation auf beiden Samsung offen. |
| T25c/d | Wechsel bei gleicher App-Anzahl, Original-Icon-Fallback im UI-Test, native Zeitwerte/Sperrgründe und blockierter Kachelstart. | Original-Icons, App-Update/Deinstallation/Wiederfreigabe, Kamera/Galerie und reale native Zeitwerte offen. Eigener Kalender folgt F. |
| T25e | Öffnen der Weiterhören-Karte ohne Transportbefehl. | Richtiges Paket, tatsächliche Mediensitzung, Cover, Position/Dauer und konkurrierende Sessions offen. |
| T25f/g | Unabhängige Theme-Wahl, Datenvalidierung, Kontrast, Ablehnung externer Verweise und Speicherung/Fallback. | Eigener Import mit SAF, Rückkehr in Lock Task, Neustart/Update und getrennte Einstellungen auf zwei Geräten offen. |
| T25h und B1–B4 | WLAN-Shortcut als bestehende Regression, Elternzugangs-Route und gesperrte App-Pfade im Build. Bestehende Android-/JS-/HA-Tests ausgeführt. | PIN, Benachrichtigungen/WLAN, Device Owner, Sperren, Audio und MQTT auf Hardware offen. |

[Praktische Gerätecheckliste](docs/hoerwelt-c-geraeteabnahme.md)

### T27 · nächste Entwicklung nach C (09.12.2026)

**Nutzerentscheidung 09.12.2026:** HW-022 / Phase D (zentrale Hörspielübertragung) vorerst zurückgestellt, nicht gestrichen. Nächste Entwicklung ist Phase E / HW-025 (Durchsagen und Lautsprecher), danach Familienkalender und Familienkommunikation. Die vollständige B1–C-Geräteabnahme bleibt vor produktiver Freigabe erforderlich. Keine zusätzlichen Simulationen oder ungefragten Geräte-/HA-Eingriffe.

Quellbefund Code 61: `MqttModule.kt` enthält `speakText`, `playAudio`, `stopAudio` und `playBeep`; `KioskMqttClient.kt` bildet `tts`, `audio_play`, `audio_stop`, `audio_beep` ab. `HoerweltFeedback.kt` verwendet für lokale Warnungen eine Offline-Stimme, Audio-Fokus und TTS-Callbacks. Die Legacy-Audio-URL-Funktion unterstützt Loop und hat in `playAudio` keine sichtbare B3/B4-Policy-Abfrage; sichere Budgetanbindung sämtlicher Audio-Eingänge sowie begrenzte, autorisierte Elterndurchsage, Fokus/Resume und Status sind Gegenstand von E. Keine praktische E-Prüfung in dieser Runde.

Für E gezielt prüfen: Ziel 1/2/beide, Text und HA-Spracheingabe, offline/fehlende TTS-Stimme, abgelaufene/retained/doppelte Befehle, autorisierte begrenzte Durchsage trotz erschöpfter Hörzeit, gewöhnliche Audio-URL ohne Limit-Bypass, Pegel/Fokus/Stop/Fehler/Timeout, Resume nur der zuvor unterbrochenen und weiterhin erlaubten Session; Bluetooth, Display aus, parallele Bildschirmnutzung, WLAN-Verlust und beide Geräte. HA-Status unterscheidet Empfang, Wiedergabe, Abschluss und Fehler. Tests weiterhin offen.


## Phase E · Code 62 und HA-Adapter 0.2.0

[Android-CI 48322907515](https://github.com/4meinereiner/freekiosk/actions/runs/48322907515) erfolgreich. 47 JavaScript-Tests, fünf HA-Fixtures und die Android-Release-Unit-Suite einschließlich fünf neuer Phase-E-Fälle bestanden. Produktivpaket, Code 62, ARM64 und bisheriges Signaturzertifikat bestätigt. [Separater HA-CI-Lauf](https://github.com/4meinereiner/hoerwelt-ha/actions/runs/48322896702) mit fünf Fixtures ebenfalls erfolgreich.

| Bereich | Automatisiert | Praktisch ausstehend |
|---|---|---|
| T27 Auftrag/Ziel | HMAC über Präfix, Verb und Text; Zeitgrenze, persistierter ID-Abgleich, Retain-Filter; getrennte HA-Ziele, Rückmeldungen, Verbindungsfehler und Timeout. | Beide Samsung, tatsächliche Broker-ACLs, QoS-Wiederzustellung/Reboot. |
| T27 Budget | Globaler Zeit-Union-Fall und beibehaltene Zeit-/Sperrregressionen. | Kurzes endliches Budget, Zeitmessung und URL-Stopp am Gerät. Gültige Ansage bei ausgeschöpfter Hörzeit und Verbrauch vor/nach der Ansage vergleichen. |
| T27 Audio | Freigabekomponenten des Wiederaufnahmeprädikats separat geprüft. | Echter Fokusverlust, Stoppen, TTS-Fehler, Signalton, Display aus, Bluetooth, Pause/Resume mit Voice/Pocket Casts und ausgeschöpfter Regel. |
| T27 HA und Assist | HA-Fixtures für Android-/HA-Vertrag und bisherige B2-Mediensteuerung. | Adapter 0.2.0 im isolierten HA, Dashboard, echte URL, lokale freie Spracherkennung und physische Ausgabe. |
| B1–C | Bestehende Android-/JS-/HA-Regressionen im CI-Lauf. | Erhalt Gerätedaten und Designs, Hardwareprüfung auf beiden A15 bleibt offen. |

[Praktische Checkliste](docs/hoerwelt-e-geraeteabnahme.md)

## Phase C2 · Code 63

**Nutzerbericht zu Code 61 auf Hörwelt 1:** Kinderoberfläche, Weiterhören/Pause, Wechsel zwischen Medien-Apps, native Benachrichtigungsleiste, Deaktivieren des Testmodus, grundlegender Vorlagenwechsel und Ausschalten mit Seiten- und Leiser-Taste bestätigt. Einstellungen und Zeitbudgets waren nach dem Einschalten erhalten.

**Automatisiert für C2:** TypeScript sowie 52 JavaScript-Tests in zwölf Suiten lokal erfolgreich. JavaScript, HA-MQTT-Vertragstests, native Release-Unit-Tests und APK-Prüfung in [GitHub Actions](https://github.com/4meinereiner/freekiosk/actions/runs/48424425753) erfolgreich. Der Build bestätigt Paket, VersionCode 63, ARM64 und unverändertes Signaturzertifikat.

| Prüfbereich | Code 63 auf Hörwelt 1 und 2 |
|---|---|
| T25a–h · Launcher und Elternwelt | Offen. Insets, neun App-Plätze, Schrift, Zeitkreise, Restlänge, Sperre, Vorschau, Zuschnitt und Theme-Persistenz. |
| B1 · Sicherheit und Update | Offen. Update ohne Deinstallation, Systemgrenzen, PIN, WLAN, Benachrichtigungen, Ausschalten und Neustart. |
| B2–B4 · Medien und Zeit | Offen. Schnellmenü und MQTT-Zustand, App-Start/Pause, Budget- und Bonusgrenzen, Offline-Verhalten. |
| E · T27 | Offen. Durchsagen, Fokus, Abbruch und zulässige Wiederaufnahme. |

[Praktische C2-Gerätecheckliste](docs/hoerwelt-c2-geraeteabnahme.md)

## C2.1 · Dokumentation der Praxisbefunde und Nachprüfung

| Build auf Hörwelt 1 | Dokumentierter Stand |
|---|---|
| Code 60 | Der signierte B3/B4-Build und die automatisierten Nachweise sind oben dokumentiert. Diese Runde ergänzt keine bestätigte Geräte-Vollabnahme für Code 60. |
| Code 61 | Nutzerbericht wie oben dokumentiert. Bei den Fotos von Code 61 und 63 unterscheidet sich die App-Reihenfolge. Eine Ursache ist nicht bestätigt. |
| Code 62 | Update per Nutzerbericht und ADB bestätigt: Version, Paket, erhaltener Owner, Accessibility aktiv, Lock Task `LOCKED`. E-Audio im Heimnetz weiterhin offen. |
| Code 63 | Gleicher ADB-Updatebefund. Fotos zeigen mittige Uhr/Datum, zwei Ringe, Weiterhören mit Position/Restzeit, sieben Apps in drei Reihen, Original-Icons, Equalizer, Schlösser und Schnellmenü. Nach erschöpfter Hörzeit war die Medien-App auf einem Foto pausiert und die Hör-Apps gesperrt. Der genaue Umschaltzeitpunkt und neun App-Plätze sind offen. |
| Code 64 | TypeScript lokal bestanden. [GitHub Actions](https://github.com/4meinereiner/freekiosk/actions/runs/48549305216) erfolgreich mit nativen Android-Release-Unit-Tests, 70 JavaScript-Tests und fünf Home-Assistant-Vertragstests. APK geprüft auf `com.freekiosk.hoerwelt.v03`, VersionCode 64, ausschließlich `arm64-v8a` und das bestehende Signaturzertifikat. [APK und Prüfsumme](https://github.com/4meinereiner/freekiosk/actions/runs/48549305216/artifacts/16408360756). Praktische Abnahme auf beiden Geräten offen. |

[Fehlerliste und Ursachen](docs/hoerwelt-c21-fehlerliste.md) · [Gerätecheckliste](docs/hoerwelt-c21-geraeteabnahme.md)

## Phase F1 · HW-027

[GitHub Actions](https://github.com/4meinereiner/freekiosk/actions/runs/48566985171) erfolgreich. Native Android-Release-Unit-Tests, 71 JavaScript-Tests in 13 Suiten und fünf Home-Assistant-Vertragstests bestanden. Die APK wurde auf Produktivpaket, Code 65, ARM64 und das bisherige Signaturzertifikat geprüft. Abgedeckt sind unter anderem die Telefon-Kachel und deren Startblockade ohne Freigabe, der native Ablaufpunkt sowie der Erhalt anderer Lock-Task-Pakete. Dieser Nachweis stammt aus dem CI-Lauf. [APK und Prüfsumme](https://github.com/4meinereiner/freekiosk/actions/runs/48566985171/artifacts/16416492803)

Die 26 Hardwarefälle F1-01 bis F1-26 sind im [F1-Abnahmeplan](docs/hoerwelt-f1-geraeteabnahme.md) dokumentiert. Alle Hardwarefälle stehen aus.

### Phase H1 · Elternzentrale

H1-P01 bis H1-P12 sind noch offen. [CI](https://github.com/4meinereiner/freekiosk/actions/runs/48589260753) für `387ad56` ist erfolgreich. 13 JavaScript-Suiten mit 71 Tests, 12 HA-Vertragstests, native Android-Release-Unit-Tests und isolierter HA-`check_config` bestanden. APK-Paket, Versionscode 66, ARM64, manifestseitige Kiosk-Komponenten und das bestehende Signaturzertifikat wurden geprüft. Die CI startet keinen produktiven MQTT-Broker und prüft keine realen Geräte. [Testfälle und Voraussetzungen](docs/hoerwelt-h1-elternzentrale.md#praktisches-prüfprogramm)
