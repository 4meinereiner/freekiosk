# Hörwelt 77 · Ersteinrichtung auf Samsung

In Version 76 führt „Start Configuration“ immer zum vorhandenen PIN-Login. Der verwaltete Login akzeptiert bei leerem PIN-Speicher absichtlich keinen Standardcode. Damit fehlte der Übergang von einer unkonfigurierten Installation zum ersten geschützten Elternzugang.

## Gerät vorbereiten

1. Ein neues Samsung mit Android 11 oder höher vorbereiten. Eine Android-Displaysperre mit einer PIN, einem Muster oder einem Passwort einrichten, das der Geräteadministrator verwaltet. Hörwelt nach dem vorhandenen Verfahren als Android-Geräteinhaber (Device Owner) provisionieren. Den Hörwelt-Kioskmodus erst nach der Ersteinrichtung einschalten.
2. „Start Configuration“ antippen. Auf einem unkonfigurierten Gerät eine eigene sechsstellige Eltern-PIN zweimal eingeben und „Mit Android bestätigen“ wählen. Die Android-Displaysperre im Systemdialog bestätigen.
3. Nach erfolgreichem Speichern öffnet sich der vorhandene Elternbereich. Unter App-Verwaltung die gewünschten installierten Apps freigeben und die Kinderansicht konfigurieren. Unter MQTT die bisherige TLS-Konfiguration mit eigenem Gerätekonto, Topic und Client-ID für dieses Gerät eintragen. Anschließend Verbindung und Erkennung in Home Assistant 0.3.4 prüfen.
4. Einstellungen speichern. LockTask und die Kinderansicht prüfen. Elternbereich erneut mit der neuen Hörwelt-PIN öffnen und eine freigegebene sowie eine gesperrte App prüfen. Für die HA-Abnahme ein Statusupdate und eine signierte Testdurchsage mit dem jeweiligen Gerät prüfen.

## Schutz bei Updates

Ein gültiger gespeicherter oder migrierbarer Eltern-PIN führt zum vorhandenen Login. Der Ersteinrichtungsdialog wird nur bei erfolgreich gelesener, leerer Keychain und fehlenden Alt-PINs, Einrichtungsspuren und PIN-Historie geöffnet. Ein beschädigter oder nicht zugänglicher PIN-Speicher führt zu einem eigenen Status mit erneuter Prüfung. Ein altes, bisher unkonfiguriertes APK-Update bleibt einrichtbar, wenn diese Prüfungen den leeren Ausgangszustand bestätigen.

Der native Dialog erfordert den Geräteinhaber, einen aktiven Vordergrund vor LockTask und eine Android-Displaysperre. Er akzeptiert ausschließlich die vom Android-System bestätigte Geräteanmeldeinformation. Nach der Bestätigung prüft Hörwelt den Speicherzustand nochmals. Erst ein zurückgelesener Keychain-Verifier und die dauerhaft gespeicherte PIN-Historie öffnen die Einstellungsseite. Die PIN wird lokal als bestehendes PBKDF2-Format gespeichert. Der autorisierte Einstellungen-Reset behält den Eltern-PIN und seinen Eingabemodus bei verwalteten Builds bei.

## Prüfung

Die Regressionstests decken die sichere Verzweigung auf der Einstiegsseite, abgelehnte Bestätigung, eine erfolgreiche Erstvergabe, bestehende und ältere PINs, Fehler des PIN-Speichers, konkurrierende Aufrufe und Abbruch ab. MQTT-Vertragstests und die isolierte HA-Konfiguration laufen mit der vorhandenen Build-Pipeline. Für den Test des frisch provisionierten Samsung wird ein freigegebenes Gerät mit USB-Debugging und lokal signiertem APK benötigt. Die MQTT- und App-Verwaltung auf echter Hardware bleiben bis zur Geräteabnahme offen.
