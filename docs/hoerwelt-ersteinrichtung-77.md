# Hörwelt 77 · Ersteinrichtung auf Samsung

In Version 76 führt „Start Configuration“ immer zum vorhandenen PIN-Login. Der verwaltete Login akzeptiert bei leerem PIN-Speicher absichtlich keinen Standardcode. Damit fehlte der Übergang von einer unkonfigurierten Installation zum ersten geschützten Elternzugang.

## Gerät vorbereiten

1. Ein neues Samsung mit Android 11 oder höher vorbereiten. Eine Android-Displaysperre mit einer PIN, einem Muster oder einem Passwort einrichten, das der Geräteadministrator verwaltet. Die lokal signierte APK installieren und Hörwelt auf dem dafür vorbereiteten Gerät als Android-Geräteinhaber (Device Owner) provisionieren. Bei der bestehenden ADB-Provisionierung lautet die Hörwelt-Komponente `com.freekiosk.hoerwelt.v03/com.freekiosk.DeviceAdminReceiver`. Bereits eingerichtete Geräte erhalten das signierte Update über die vorhandene App. Den Hörwelt-Kioskmodus erst nach der Ersteinrichtung einschalten.
2. „Start Configuration“ antippen. Auf einem unkonfigurierten Gerät eine eigene sechsstellige Eltern-PIN zweimal eingeben und „Mit Android bestätigen“ wählen. Die Android-Displaysperre im Systemdialog bestätigen.
3. Nach erfolgreichem Speichern öffnet sich der vorhandene Elternbereich. Für die Kinderansicht unter **Expertenbereich → Allgemeine Einstellungen** die Anzeigeart **Externe App** und den Mehr-App-Modus wählen. In der **App-Verwaltung** die gewünschten installierten Apps freigeben und auf dem Startbildschirm anzeigen lassen. Unter **MQTT** die bisherige TLS-Konfiguration mit eigenem Gerätekonto, Topic und Client-ID für dieses Gerät eintragen. Anschließend Verbindung und Erkennung in [Home Assistant 0.3.4](https://github.com/4meinereiner/hoerwelt-ha/releases/tag/v0.3.4-rc.1) prüfen.
4. Einstellungen speichern. LockTask und die Kinderansicht prüfen. Elternbereich erneut mit der neuen Hörwelt-PIN öffnen und eine freigegebene sowie eine gesperrte App prüfen. Für die HA-Abnahme ein Statusupdate und eine signierte Testdurchsage mit dem jeweiligen Gerät prüfen.

## Schutz bei Updates

Ein gültiger gespeicherter oder migrierbarer Eltern-PIN führt zum vorhandenen Login. Der Ersteinrichtungsdialog wird nur bei erfolgreich gelesener, leerer Keychain und fehlenden Alt-PINs, Einrichtungsspuren und PIN-Historie geöffnet. Ein beschädigter oder nicht zugänglicher PIN-Speicher führt zu einem eigenen Status mit erneuter Prüfung. Ein altes, bisher unkonfiguriertes APK-Update bleibt einrichtbar, wenn diese Prüfungen den leeren Ausgangszustand bestätigen.

Der native Dialog erfordert den Geräteinhaber, einen aktiven Vordergrund vor LockTask und eine Android-Displaysperre. Er akzeptiert ausschließlich die vom Android-System bestätigte Geräteanmeldeinformation. Nach der Bestätigung prüft Hörwelt den Speicherzustand nochmals. Erst ein zurückgelesener Keychain-Verifier und die dauerhaft gespeicherte PIN-Historie öffnen die Einstellungsseite. Die PIN wird lokal als bestehendes PBKDF2-Format gespeichert. Der autorisierte Einstellungen-Reset behält den Eltern-PIN und seinen Eingabemodus bei verwalteten Builds bei.

## Prüfung

Die Regressionstests decken die sichere Verzweigung auf der Einstiegsseite, abgelehnte Bestätigung, eine erfolgreiche Erstvergabe, bestehende und ältere PINs, Fehler des PIN-Speichers, konkurrierende Aufrufe und Abbruch ab. MQTT-Vertragstests und die isolierte HA-Konfiguration laufen mit der vorhandenen Build-Pipeline. Für den Test des frisch provisionierten Samsung wird ein freigegebenes Gerät mit USB-Debugging und lokal signiertem APK benötigt. Die MQTT- und App-Verwaltung auf echter Hardware bleiben bis zur Geräteabnahme offen.

Der [geschützte Push-Build](https://github.com/4meinereiner/freekiosk/actions/runs/49546080103) hat 103 JavaScript-Tests in 16 Suiten, 12 HA-Vertragstests, die nativen Android-Tests, vier Signaturworkflow-Prüfungen sowie die isolierte HA-Konfiguration für zwei Geräte bestanden. Der Test des Geräteinhaber- und Android-Systemdialogs wurde in dieser Sitzung durch die fehlende ADB-Geräteverbindung begrenzt.

## APK und lokale Signierung

- [hoerwelt-unsigned-49546080103-1.zip](https://github.com/4meinereiner/freekiosk/actions/runs/49546080103/artifacts/16881909332)
- Paket `com.freekiosk.hoerwelt.v03`, ARM64, VersionCode 77, Version `2.0.0-hoerwelt.24-setup`
- Build-Commit `0afb48d6f20fa7fe4c277e550bf764353121ba71`
- SHA-256 von `app-unsigned.apk` `8c34f3c5cf5e4907ce60103d2ca1889984cb32ac07013e100d53d3454ce1ed7c`

Verwende das [vorhandene Windows-Signierungsskript](hoerwelt-signieren-und-aktualisieren.md) mit diesen beiden Freigabewerten im entpackten Ordner.
