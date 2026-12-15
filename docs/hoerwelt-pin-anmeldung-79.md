# Hörwelt 79 · Eltern-PIN-Anmeldung

## Befund und Korrektur

Version 78 speicherte den Eltern-PIN-Verifier bei der Erstvergabe und las ihn zurück. Erstvergabe und Anmeldung verwendeten dasselbe PIN-Verfahren. Die Anmeldung konnte jedoch einen technischen Speicher- oder Verarbeitungsfehler als falsche PIN anzeigen. Der Versuch war zu diesem Zeitpunkt bereits dauerhaft erfasst. In einem isolierten Test mit dem Code von Version 78 führten fünf simulierte Leseprobleme auch mit korrektem PIN zur Sperrzeit. Die konkrete Ursache des einzelnen A15-Vorfalls war damit nicht nachgewiesen.

Version 79 prüft eine aktive Sperrzeit zuerst. Danach liest und validiert die App den gespeicherten Verifier. Eine fehlerhafte oder fehlende PIN-Konfiguration erzeugt einen technischen Hinweis. Vor jedem Vergleich reserviert Hörwelt unverändert einen Versuch dauerhaft. Ein bestätigter PIN-Fehler zählt wie bisher. Bei einem technischen Fehler nach der Reservierung stellt die App den bisherigen Zähler wieder her und prüft die Speicherung. Kann die App den bisherigen Zähler nicht nachweisbar wiederherstellen oder wird der Prozess während der Prüfung beendet, gilt die dauerhafte Reservierung weiter. Bestehende Sperrzeiten werden über dieselben gespeicherten Daten ausgewertet.

Die Bildschirmmeldung unterscheidet PIN-Fehler, Sperrzeit und Fehler bei Zähler, PIN-Speicher, Prüfung oder Abschluss. Logcat protokolliert unter `HoerweltPinLogin` feste Fehlercodes. Diese Zeilen enthalten keine PINs, Hashes, Salts oder MQTT-Daten. Bestehende PIN-Formate, Pflicht zur Administratorbestätigung bei der Erstvergabe, Device Owner und MQTT-Konfiguration werden weiterverwendet. Die HA-Integration 0.3.4 wurde nicht geändert.

## Abnahme auf Android

1. Auf einem separaten neuen Testgerät die Erstvergabe mit der echten Android-Displaysperre bestätigen. Den Elternbereich verlassen und den neuen PIN bei der normalen Anmeldung erneut eingeben. Einen sechsstelligen Test-PIN mit führender Null verwenden.
2. Die App beenden und neu starten. Den Eltern-PIN erneut prüfen. Das Gerät anschließend neu starten, Android entsperren und den Eltern-PIN erneut prüfen.
3. Auf einer separaten, bereits eingerichteten Version 78 eine falsche PIN prüfen, dann die normale Sperrzeit auslösen und Version 79 als direktes Update mit demselben Zertifikat installieren. Während der verbleibenden Sperrzeit bleibt auch der korrekte PIN gesperrt. Nach Ablauf mit der vorhandenen PIN anmelden. Apps, MQTT-Verbindung und Device Owner prüfen.
4. Für einen aufgetretenen technischen Fehler die festen Codes live erfassen.

```powershell
..\adb.exe logcat -T 1 -v brief -s ReactNativeJS:W | Select-String 'HoerweltPinLogin'
```
