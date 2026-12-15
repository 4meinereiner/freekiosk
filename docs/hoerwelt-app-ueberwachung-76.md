# Hörwelt 76 · App-Überwachung

Basis ist `ff6cef8bb52422fb667dbd9983496f7fdf12d23a` auf `hoerwelt-instandsetzung`. Der letzte dokumentierte und lokal signiert vorliegende Build hat VersionCode 75. Die aktuellen Installationen auf A14 und A15 konnten nicht per ADB abgefragt werden. Der letzte im Android-Projekt geprüfte HA-Stand ist Hörwelt 0.3.4. Die veröffentlichte Vorabversion heißt [v0.3.4-rc.1](https://github.com/4meinereiner/hoerwelt-ha/releases/tag/v0.3.4-rc.1). Der Android-Kandidat ändert den MQTT-Vertrag und die HA-Integration nicht. Die installierte HA-Version blieb offen. Die lokale HA-Sitzung konnte wegen fehlender Browserunterstützung für den Firefox-Zugriff nicht geprüft werden.

## Im Quellcode nachgewiesene Fehlentscheidungen

- In Version 75 wird das Fenster im periodischen `refresh()` und nach Accessibility-Ereignissen abgefragt. Während Android Fenster neu aufbaut, kann ein Wurzelknoten fehlen oder mehrere Anwendungspakete können sichtbar sein. `HoerweltForeground.read()` meldet dann eine unbestätigte Lage oder `multiple_windows`. `enforceForeground()` konnte daraufhin schon bei der ersten Messung den Kiosk-Launcher vorholen. Für die unbestätigte Lage genügte eine aktive Überwachungsregel bei irgendeiner freigegebenen App. `hoerweltBlockMessage()` verwendete für beide Fälle die Meldung „Diese App kann gerade nicht sicher überwacht werden.“
- `AppLauncherModule.launchExternalApp()` nutzte dieselbe Meldung bei fehlender Accessibility oder fehlendem Zugriff auf Android-Mediensitzungen. Zusätzlich konnte die Kinderoberfläche einen technischen Sperrgrund aus dem letzten Snapshot direkt als Sperre behandeln. Die Autorisierung am nativen Startpfad wurde in diesem Fall nie erneut abgefragt. Der Snapshot las den Medienzugriff vor dem Abruf der aktuellen Sitzungen aus dem zuletzt veröffentlichten Zustand.
- Ein Log aus dem früheren QR-Fehler zeigt, dass Android einen Permission-Controller geöffnet und Hörwelt die eigene Aktivität samt Toast kurz darauf vorgeholt hat. Es belegt den Rückholpfad für diesen früheren Vorgang. Für die sporadischen Spielabbrüche liegen keine zeitgleichen Geräteprotokolle vor. Welcher Pfad im Einzelfall ausgelöst hat, bleibt bis zur Geräteprüfung offen.

## Korrektur und Schutzwirkung

Unbestätigte Fensterbefunde werden über ein gemeinsames 750-ms-Intervall bestätigt. Hörwelt fragt währenddessen im Rahmen der bestehenden Ereignisbündelung erneut ab. Ein bestätigtes Fenster oder ein inaktiver beziehungsweise gesperrter Bildschirm beendet das Intervall. Wechselnde Fehlerarten verlängern es nicht. Der Rückkehrversuch nach einem fortbestehenden Befund unterliegt weiterhin dem vorhandenen 2,5-s-Schutz vor wiederholtem Vorholen. Bestätigte Sperren, beobachtetes Bild-in-Bild und ein getrennt gemeldeter Accessibility-Dienst erhalten keine Beobachtungsfrist. Bei fehlender Beobachtungsgrundlage für zeitbeschränkte Apps bleibt die vorhandene Device-Owner-Eskalation aktiv.

Das Vordergrundfenster wird anhand der aktuellen Fensterdaten zugeordnet. Als zweite Quelle für den Wurzelknoten dient nur ein Knoten mit derselben Fenster-ID. Nutzungsverlaufsdaten bleiben Diagnosehinweise. Die Bildschirmzeit wird weiterhin nur über bestätigte Vordergrundmessungen zugerechnet. Kurze unbestätigte Messintervalle können deshalb unberechnet bleiben. Der Start aus der Kinderwelt lässt einen rein technischen alten Sperrgrund durch die native Prüfung neu bewerten. Manuelle Sperren, Zeitpläne, Limits und Teams-Freigaben gelten weiter. Hörzeit bleibt an Android-Mediensitzungen gebunden.

Beim Verbinden oder Trennen des Accessibility-Dienstes wird eine neue Messung angefordert. Die bisherige LockTask-App-Liste und Suspendierung bleiben die Android-Schutzschicht. Der Overlay-Dienst für die Rückkehr in den Kiosk verwendet eine eigene, optionale Prüfung bei aktiviertem Auto-Relaunch. Durchsagen verwenden Audiofokus und prüfen `mayResume()` für unterbrochene Medien. Diese Pfade stehen bei der Geräteabnahme als getrennte Testfälle im Protokoll.

Die vorhandene Eltern-Diagnose zeigt zusätzlich den letzten Startblock und die Quelle des letzten Rückholens. Logcat unter `HoerweltMonitor` nennt Grund und Fensterquelle. Beim Wiedererscheinen gültiger Daten setzt der Dienst das Sampling fort. Bei einem länger andauernden Problem erscheint eine eigene Meldung. Die Korrektur startet nach einem Rückholen keine externe App automatisch neu.

## Nachweise

Der [geschützte Push-Build](https://github.com/4meinereiner/freekiosk/actions/runs/49523926909) für Commit `293fb85d3867e19407e79f4286af46de357ea2cf` war erfolgreich. Bestanden sind 87 JavaScript-Tests in 15 Suiten, 12 HA-MQTT-Vertragstests, der native Gradle-Testlauf und vier Prüfungen des Signaturworkflows. Die isolierte HA-Konfiguration für zwei Geräte, die Abhängigkeitsprüfungen und die Paket- und Manifestprüfungen waren ebenfalls erfolgreich. Die XML-Ergebnisse der Android-Unit-Tests liegen im [Android-Prüfartefakt](https://github.com/4meinereiner/freekiosk/actions/runs/49523926909/artifacts/16869828966).

Das [ARM64-Buildpaket](https://github.com/4meinereiner/freekiosk/actions/runs/49523926909/artifacts/16870418034) enthält die unsignierte APK für `com.freekiosk.hoerwelt.v03`, VersionCode 76 und Version `2.0.0-hoerwelt.23-monitor`. Der SHA-256-Wert der APK lautet `9b1d2149ceeac7df8fb73d677388b9fc965976ff3e057329b819e962eb5d63ac`.

- Der neue native Regressionstest führt 100 aufeinanderfolgende modellierte Fensterwechsel aus. Weitere Fälle prüfen fortbestehende Unsicherheit, die Rückkehr einer gültigen Beobachtung und dass eindeutige Sperrgründe keine Frist bekommen. Der neue JavaScript-Test prüft den erneuten nativen Startcheck nach einem veralteten technischen Sperrgrund. Die vorhandene CI umfasst weitere native Zeit- und Richtlinientests, die Bedienoberfläche und HA-Vertragstests.
- Ein lokaler ADB-Daemon war auf einem alternativen Port erreichbar, meldete aber keine Geräte. Ein lokaler Emulator wurde nicht gefunden. Somit sind 100 echte Starts, Samsung-Vollbild und schnelle App-Wechsel, Wiedergabe mit Standby und Rückkehr, HA-Durchsagen während des Spiels, echte Limitübergänge und Sperren, Kiosk-Wiederherstellung beim Geräte-Neustart sowie der reale Ausfall und die erneute Verbindung eines Dienstes noch praktisch zu prüfen.
- Die lokale Signierung verwendet wie bei Version 75 das [vorhandene Windows-Skript](hoerwelt-signieren-und-aktualisieren.md) mit der Commit-SHA und dem APK-Hash des geschützten Push-Builds.

## Ausstehende Geräteabnahme

| Prüfung | Beobachtung auf A14 und A15 |
| --- | --- |
| Serienstarts und schnelle Wechsel | Mindestens 100 aufeinanderfolgende Starts freigegebener Apps über die Kinderwelt protokollieren. Kalte und warme Starts, schnelle App-Wechsel und Rückkehr in das Raster einbeziehen. |
| Vollbild und Standby | Ein Vollbildspiel über längere Zeit nutzen, den Bildschirm ausschalten und wieder aktivieren. Vordergrund und Bildschirmzeit mit der Eltern-Diagnose abgleichen. |
| Hörbuch, Musik und Durchsagen | Wiedergabe im Vorder- und Hintergrund sowie bei ausgeschaltetem Bildschirm prüfen. Eine signierte HA-Testdurchsage bei Spiel und Hörbuch abspielen. Hörzeit, Audiofokus, Wiedergabefortsetzung und MQTT-Rückmeldung erfassen. |
| Regeln | Globale und individuelle Hör- und Bildschirmzeitgrenzen auslösen. App-Freigaben, manuelle Sperren, Zeitpläne, Teams-Sperre und die Zusatzzeit aus dem Elternbereich prüfen. |
| Kiosk und Dienstverbindung | Nach Neustart LockTask und Device Owner prüfen. Einen tatsächlichen Dienstausfall und Wiederanlauf auf einem dafür freigegebenen Testgerät prüfen. |
| Bedienung | Kinderwelt, Eltern-PIN, App-Verwaltung, QR-Scanner und MQTT-Verbindung auf beiden Samsung-Modellen prüfen. |

Im Fall einer Rückkehr die Uhrzeit, das zuletzt geöffnete Paket, den letzten Startblock und die letzte Rückkehrquelle aus der PIN-geschützten Diagnose zuordnen. Die Logcat-Filter `HoerweltMonitor`, `FreeKioskA11y`, `HoerweltLocal` und `ActivityTaskManager` helfen bei der Zuordnung von Hörwelt-Entscheidung und Android-Startvorgang.
