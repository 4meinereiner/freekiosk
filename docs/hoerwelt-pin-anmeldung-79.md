# Hörwelt 79 · Eltern-PIN-Anmeldung

## Befund und Korrektur

Version 78 speicherte den Eltern-PIN-Verifier bei der Erstvergabe und las ihn zurück. Erstvergabe und Anmeldung verwendeten dasselbe PIN-Verfahren. Die Anmeldung konnte jedoch einen technischen Speicher- oder Verarbeitungsfehler als falsche PIN anzeigen. Der Versuch war zu diesem Zeitpunkt bereits dauerhaft erfasst. In einem isolierten Test mit dem Code von Version 78 führten fünf simulierte Leseprobleme auch mit korrektem PIN zur Sperrzeit. Die konkrete Ursache des einzelnen A15-Vorfalls war damit nicht nachgewiesen.

Version 79 prüft eine aktive Sperrzeit zuerst. Danach liest und validiert die App den gespeicherten Verifier. Eine fehlerhafte oder fehlende PIN-Konfiguration erzeugt einen technischen Hinweis. Vor jedem Vergleich reserviert Hörwelt unverändert einen Versuch dauerhaft. Ein bestätigter PIN-Fehler zählt wie bisher. Bei einem technischen Fehler nach der Reservierung stellt die App den bisherigen Zähler wieder her und prüft die Speicherung. Bei einem Prozessabbruch bleibt die dauerhafte Reservierung bestehen. Kann die Wiederherstellung nicht bestätigt werden, verweigert Hörwelt die Anmeldung in diesem Vorgang und wertet danach den tatsächlich gespeicherten Zähler aus. Bestehende Sperrzeiten werden über dieselben gespeicherten Daten ausgewertet.

Die Bildschirmmeldung unterscheidet PIN-Fehler, Sperrzeit und Fehler bei Zähler, PIN-Speicher, Prüfung oder Abschluss. Logcat protokolliert unter `HoerweltPinLogin` feste Fehlercodes. Diese Zeilen enthalten keine PINs, Hashes, Salts oder MQTT-Daten. Bestehende PIN-Formate, Pflicht zur Administratorbestätigung bei der Erstvergabe, Device Owner und MQTT-Konfiguration werden weiterverwendet. Die HA-Integration 0.3.4 wurde nicht geändert.

## Abnahme auf Android

1. Auf einem separaten neuen Testgerät die Erstvergabe mit der echten Android-Displaysperre bestätigen. Den Elternbereich verlassen und den neuen PIN bei der normalen Anmeldung erneut eingeben. Einen sechsstelligen Test-PIN mit führender Null verwenden.
2. Die App beenden und neu starten. Den Eltern-PIN erneut prüfen. Das Gerät anschließend neu starten, Android entsperren und den Eltern-PIN erneut prüfen.
3. Auf einer separaten, bereits eingerichteten Version 78 eine falsche PIN prüfen, dann die normale Sperrzeit auslösen und Version 79 als direktes Update mit demselben Zertifikat installieren. Während der verbleibenden Sperrzeit bleibt auch der korrekte PIN gesperrt. Nach Ablauf mit der vorhandenen PIN anmelden. Apps, MQTT-Verbindung und Device Owner prüfen.
4. Für einen aufgetretenen technischen Fehler die festen Codes live erfassen.

```powershell
..\adb.exe logcat -T 1 -v brief -s ReactNativeJS:W | Select-String 'HoerweltPinLogin'
```

## Build und Prüfergebnis

Der [geschützte GitHub-Push-Build](https://github.com/4meinereiner/freekiosk/actions/runs/49587370453) hat 120 JavaScript-Tests in 17 Suiten, die nativen Android-Unit-Tests, 12 MQTT-Vertragstests, vier Signaturworkflow-Prüfungen und die isolierte Home-Assistant-Konfigurationsprüfung bestanden.

Der Neustarttest lädt das PIN-Modul in einem neuen JavaScript-Kontext und übernimmt die Testdaten. Die PBKDF2-Berechnung läuft tatsächlich, Keychain und Android-Administratorbestätigung sind in diesem Test angebunden über Testimplementierungen. Ein zusätzlicher isolierter Ablauf bestätigte die erhaltene Sperre nach Abbruch des fünften Vergleichs. Die echte Android-Erstvergabe, der App- und Geräteneustart sowie das installierte Update bleiben als Geräteabnahme offen. In dieser Sitzung stand kein ADB-Testgerät oder Emulator zur Verfügung.

- [hoerwelt-unsigned-49587370453-1.zip](https://github.com/4meinereiner/freekiosk/actions/runs/49587370453/artifacts/16904097677)
- ARM64, Paket `com.freekiosk.hoerwelt.v03`, VersionCode 79, `2.0.0-hoerwelt.26-pin-login`
- Build-Commit `87388a94c0b6d617f08098af1055403937961b92`
- SHA-256 von `app-unsigned.apk` `1308cc8acdd846a9b04bf759c942ed9af8f9c92d4045d1acf01682932e129441`

Das [vorhandene Windows-Signierungsskript](hoerwelt-signieren-und-aktualisieren.md) verwendet Build-Commit und APK-Hash. Die signierte APK wird mit dem bisherigen Zertifikat als Update auf Version 78 installiert.
