# Hörwelt auf dem Samsung SM-A155F

## Bestand vom 30. November 2026

ADB meldet für Benutzer 0 den Device Owner `com.freekiosk/.DeviceAdminReceiver`. Die installierten Basis-APKs enthalten unterschiedliche SHA-256-Zertifikatfingerabdrücke im APK-v2-Signaturblock.

| Paket | SHA-256 des Zertifikats |
|---|---|
| com.freekiosk | 5eb3bb83be74faf6eedd2a2203deea3361cce86d26db859f248dc4cc09030761 |
| com.freekiosk.hoerwelt.v03 | ef4597f1c2e0be478f0b2348a824db722132927ef79cac4ed5f9ba7b464e8582 |

Der Hörwelt-Fingerabdruck entspricht dem im V0.4-Build hinterlegten Sollwert. Als Zielpaket bietet sich die bereits installierte Hörwelt-ID an, damit Einstellungen und Update-Kette erhalten bleiben. Der V0.4-Build prüft ausdrücklich, dass BootReceiver, DeviceAdminReceiver und HOME fehlen. Er eignet sich daher nicht als Übernahmeziel.

## Bestand per ADB erneut prüfen

Die folgenden Abfragen lesen den aktuellen Zustand. Bei mehreren Geräten nach `adb` jeweils `-s SERIENNUMMER` ergänzen.

```powershell
adb devices -l
adb shell dpm list-owners
adb shell dumpsys package com.freekiosk
adb shell dumpsys package com.freekiosk.hoerwelt.v03
adb shell settings --user 0 get secure enabled_accessibility_services
adb shell settings --user 0 get secure enabled_notification_listeners
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME
```

Zur Signaturprüfung mit Android Build Tools die Basis-APKs über die von `adb shell pm path PAKETNAME` gemeldeten Pfade mit `adb pull` kopieren. Dann je Datei `apksigner verify --verbose --print-certs DATEI.apk` ausführen. Die APK-Kopien enthalten keine persönlichen App-Einstellungen.

## Entscheidung vor einem Gerätewechsel

1. Für ein Update des bestehenden Owners unter `com.freekiosk` muss die neue APK updatekompatibel mit der Owner-Signatur sein und denselben Admin-Receiver enthalten. Für die Hörwelt-Signatur ist diese Kompatibilität nicht belegt.
2. Für den Wechsel auf `com.freekiosk.hoerwelt.v03` braucht Hörwelt einen für die Übernahme deklarierten Admin-Receiver. Der vorhandene Owner muss nach Prüfung der Zielidentität selbst die Android-Funktion `transferOwnership` aufrufen. Ein ADB-Installationsbefehl ersetzt diesen Aufruf nicht. Im untersuchten Quellstand wurde keine solche Übergabefunktion gefunden.
3. Beide Voraussetzungen und den Wiederanlauf zunächst auf einem separaten Testgerät prüfen. Danach Owner-Komponente, Accessibility, Medienzugriff, Standard-Launcher, Kiosk, Offline-Limits und MQTT-Steuerung nach Neustart einzeln kontrollieren. Die App-Daten beider Pakete sind getrennt und benötigen einen eigenen Export und Import, soweit Einstellungen übernommen werden sollen.
4. Bis diese Voraussetzungen nachgewiesen sind, endet das Vorgehen auf dem Samsung nach der Bestandsaufnahme. Ein Zurücksetzen wäre eine separate, datenlöschende Neueinrichtung und erfordert eine ausdrückliche Entscheidung und überprüfte Sicherungen.

[Android-Dokumentation zur Übertragung der Geräteverwaltung](https://developer.android.com/work/versions/android-9.0)
