# Hörwelt 78 · Android-Bestätigung bei der Ersteinrichtung

## Befund auf dem Galaxy A15

Das mitgelieferte Protokoll der Version 77 zeigt den Tipp in `MainActivity` um 14:33:23.535, eine Anforderung zum Schließen der Eingabemethode um 14:33:23.584 und kurz danach mehrere neue Eingabeverbindungen mit erneuter Anforderung der Samsung-Tastatur. Die Eingabemethode meldet weiterhin dasselbe fokussierte Fenster (unter anderem in den Zeilen 449 und 538). Der erfasste Ausschnitt enthält keinen protokollierten Aufruf des Bestätigungsdialogs, keinen Authentifizierungscallback und keinen Verlust des Activity-Fokus als belegte Ursache.

Version 77 konnte die Einrichtung bereits vor der nativen Anfrage oder bei der nativen Prüfung abbrechen. Sie fasste zudem Plattformfehler in einer Meldung zusammen. Aus diesem Logschnipsel ist keine genaue Zuordnung zu einem dieser Zweige möglich. Der sichtbare Tastaturwechsel belegt jedoch, dass die Eingabeoberfläche zu diesem Zeitpunkt noch umgebaut wurde.

## Geänderter Ablauf

- React Native löst den Fokus der PIN-Eingabe vor dem Wechsel. Vor dem Start wartet Android auf dieselbe fortgesetzte Activity mit Fensterfokus und ausgeblendeter Tastatur. Das Fenster muss 100 ms stabil sein. Falls es innerhalb von drei Sekunden nicht bereit wird, meldet die App den Grund. Eine späte erneute Tastaturanforderung führt zu einem erneuten Ausblenden.
- Der native BiometricPrompt akzeptiert ausschließlich `DEVICE_CREDENTIAL` auf Android ab API 30. Android muss ein Resultat vom Typ Geräteanmeldeinformation liefern. Die App wartet nach der Bestätigung auf das zurückgekehrte Vordergrundfenster und prüft Geräteinhaberschaft, LockTask und Displaysperre erneut. Beim Verlassen des Einrichtungsbildschirms oder nach Ablauf der Wartezeit wird die Anfrage abgebrochen.
- Eingabefehler, Abbruch, Lockout, Plattformfehler sowie Fehler vor oder nach der Speicherung sind getrennt. `HoerweltPinSetup` meldet auf Android feste Zustandsnamen und bei einem Plattformfehler nur den numerischen Fehlercode. Die React-Native-Zeilen melden den Übergang zur Android-Bestätigung beziehungsweise das Ergebnis. Die PIN-Werte und die Android-Zugangsdaten werden dabei nicht protokolliert.
- Die bestehende Prüfung des PIN-Speichers gilt vor und nach dem Android-Dialog. Der Zugang zum Elternbereich setzt weiterhin die erfolgreich zurückgelesene und gespeicherte Eltern-PIN voraus. MQTT und Home Assistant 0.3.4 behalten ihren Schnittstellenstand.

Android dokumentiert die [Geräteanmeldeinformation als Authentifikator](https://developer.android.com/identity/sign-in/biometric-auth) und die [Steuerung der Softwaretastatur](https://developer.android.com/develop/ui/views/touch-and-input/keyboard-input/visibility).

## Geräteprüfung

Auf dem A15 mit Device Owner, eingerichteter Android-Displaysperre und LockTask NONE das lokal signierte Update installieren. Teste die Ersteinrichtung jeweils mit sichtbarer und vorher geschlossener Samsung-Tastatur. Der beste Logfilter für die neue Version ist:

```powershell
..\adb.exe logcat -T 1 -v brief -s HoerweltPinSetup:I ReactNativeJS:I | Select-String 'HoerweltPinSetup'
```

Die erwartete positive Reihenfolge ist `requesting_android_confirmation`, `prompt_requested`, `device_credential_confirmed`, `confirmed`, `saved`. Beim Abbrechen der Android-Bestätigung muss die Elternwelt geschlossen bleiben. Einen zweiten gültigen Versuch durchführen und danach die neue Eltern-PIN durch erneutes Öffnen der Elternwelt prüfen. Auf einem separaten bereits eingerichteten Testgerät das Update über die bestehende Installation testen. Der vorhandene PIN muss weiter funktionieren und der Erstvergabe-Dialog darf nicht angeboten werden. Die Prüfung erfolgt mit unverändertem Device Owner und bestehenden Kioskdaten.

## Build und Nachweis

Der [geschützte Push-Build](https://github.com/4meinereiner/freekiosk/actions/runs/49558854479) bestand 115 JavaScript-Tests in 16 Suiten, 12 MQTT-Vertragstests, die nativen Android-Unit-Tests, die isolierte Home-Assistant-Konfigurationsprüfung und vier Prüfungen des Signaturworkflows. Die Emulator- und A15-Abnahme des Android-Systemdialogs bleiben offen. Über ADB war in dieser Sitzung kein Testgerät erreichbar.

- [hoerwelt-unsigned-49558854479-1.zip](https://github.com/4meinereiner/freekiosk/actions/runs/49558854479/artifacts/16888777816)
- Paket `com.freekiosk.hoerwelt.v03`, ARM64, VersionCode 78, Version `2.0.0-hoerwelt.25-setup-dialog`
- Build-Commit `1433bedd0eb014ce462db6aec5492d88fb54a000`
- SHA-256 von `app-unsigned.apk` `46ff22f10824fa0499db768f2abf3c64ed8654669a02596d9c1ab41f10b63274`

Das [vorhandene Windows-Signierungsskript](hoerwelt-signieren-und-aktualisieren.md) verwendet diese beiden Freigabewerte im entpackten Ordner.
