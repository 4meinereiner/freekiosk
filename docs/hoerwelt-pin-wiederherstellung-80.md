# Hörwelt 80 · Eltern-PIN und Wiederherstellung

## Geprüfter Build

- [Unsignierte ARM64-APK als ZIP](https://github.com/4meinereiner/freekiosk/actions/runs/49613034016/artifacts/16915788400) · [GitHub-Prüflauf](https://github.com/4meinereiner/freekiosk/actions/runs/49613034016)
- Build-Commit `1a45458ffd08214e6211bc65857fc707556f9d3f`
- SHA-256 von `app-unsigned.apk` `37735438b481ab3b74eeb7644905c931a3f7964189985bbebe5e03bf33341e1d`
- GitHub stellt das ZIP bis zum 22.12.2026 um 19:31 Uhr (MEZ) bereit. Für die Abnahme bis Weihnachten vorher herunterladen.
- 122 JavaScript-Tests in 17 Suiten, native Android-Unit-Tests, 12 MQTT-Vertragstests, Signatur- und Paketprüfung sowie HA-Konfigurationsprüfung bestanden.

## Direktes Update auf Gerät 2

Die ARM64-APK aus dem geprüften GitHub-Lauf mit dem [vorhandenen Windows-Skript](hoerwelt-signieren-und-aktualisieren.md) und dem ursprünglichen Hörwelt-Zertifikat lokal signieren. Anschließend über Version 79 installieren. Dasselbe Vorgehen gilt für Version 76. Ein Update erhält App-Daten und Geräteverwaltung.

1. Auf Gerät 2 die Elternanmeldung öffnen und **Eltern-PIN vergessen?** antippen.
2. Eine neue sechsstellige Hörwelt-PIN zweimal eingeben. Mit **Mit Android bestätigen** die vom berechtigten Administrator kontrollierte Android-Displaysperre bestätigen. Wer diese Geräte-PIN, dieses Muster oder dieses Gerätepasswort kennt, kann die Eltern-PIN ersetzen. Das Kind darf diese Zugangsdaten daher nicht kennen.
3. Nach der Bestätigung mit der neuen Hörwelt-PIN regulär anmelden. Der alte PIN-Versuchszähler wird nach der bestätigten Speicherung zurückgesetzt. Die Kiosk-Richtlinien bleiben während der Android-Bestätigung aktiv.
4. Gerät 1 zunächst mit der aktuell funktionierenden Version belassen. Vor dessen Update Gerät 2 abnehmen.

Der Wiederherstellungsdialog benötigt Device Owner, eine bereits eingerichtete Android-Displaysperre und einen erfolgreichen Systemdialog. Wenn Android auf dem Gerät bei aktivem LockTask keinen Dialog zulässt, die Displaysperre fehlt oder der PIN-Speicher keine bestätigte Änderung annimmt, bleibt die Wiederherstellung gesperrt. Version 79 selbst hat keinen Wiederherstellungsdialog. Eine Neuinstallation über die bestehende Version löscht den vorhandenen PIN-Eintrag nicht.

## Einstellungen zurücksetzen und Gerät außer Betrieb nehmen

Im Elternbereich unter **Erweitert** stehen die vorhandenen Funktionen zum Zurücksetzen der Einstellungen, Verlassen des Kiosks und Entfernen der Geräteverwaltung zur Verfügung. Das Zurücksetzen der Einstellungen hält die Eltern-PIN für die weitere Verwaltung vor. Zum vollständigen Entfernen zuerst die Geräteverwaltung im Elternbereich nach Bestätigung entfernen. Dann Hörwelt in Android deinstallieren, um auch Eltern-PIN und private App-Daten endgültig zu löschen. Hörspiele in gemeinsamem Speicher oder in anderen Medien-Apps bleiben separat in Android verwaltbar.

Wenn der Wiederherstellungsdialog auf Gerät 2 nicht nutzbar und weder Elternbereich noch Android-Einstellungen zugänglich sind, bleibt der [offizielle Samsung-Werksreset über das Recovery-Menü](https://www.samsung.com/de/support/mobile-devices/wie-setze-ich-mein-samsung-smartphone-auf-werkseinstellungen-zuruck/). Er löscht die Daten des gesamten Smartphones. Vor der Bestätigung prüfen, dass die Zugangsdaten eventuell hinterlegter Google- und Samsung-Konten bekannt sind. Danach Android und Hörwelt erneut einrichten.

## Abnahme am Samsung

- Auf einem frisch eingerichteten Testgerät eine sechsstellige PIN mit führender Null vergeben. Elternbereich verlassen, erneut anmelden, App neu starten und danach das Gerät neu starten. Anschließend eine geänderte PIN prüfen.
- Auf bestehenden Versionen 76 und 79 das signierte Update installieren. Einstellungen, MQTT-Identität und Device Owner vor und nach der Installation vergleichen.
- Auf Gerät 2 den Dialog erst abbrechen und prüfen, dass die PIN und der Versuchszähler erhalten bleiben. Dann mit der echten Android-Displaysperre bei aktivem Kiosk bestätigen. Mit der neuen Eltern-PIN regulär anmelden.
- Auf einem separaten Testgerät die bestätigten Abläufe für Einstellungen zurücksetzen, Kiosk verlassen sowie Geräteverwaltung entfernen und deinstallieren prüfen.
- Fehler beim PIN-Login lassen sich in den festen Logcodes von `HoerweltPinLogin` nachvollziehen. Der Android-Bestätigungsdialog protokolliert feste Zustände unter `HoerweltPinSetup`.

Die genaue Ursache der Anmeldung auf Gerät 2 unter Version 79 ist offen. Die Samsung-Geräteabnahme steht aus.
