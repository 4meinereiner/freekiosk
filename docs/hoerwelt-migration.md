# Hörwelt auf dem Samsung SM-A155F

## Aktueller Stand mit V0.5

Laut Übergabe wurde das produktive A15 ohne Werksreset migriert. Der alte Owner `com.freekiosk/.DeviceAdminReceiver` und das vorhandene Android-Konto wurden entfernt, `com.freekiosk.hoerwelt.v03/com.freekiosk.DeviceAdminReceiver` wurde als neuer Owner gesetzt, anschließend wurde die alte App deinstalliert. Die Bedienungshilfe wurde aktiviert und `MainActivity` als Standard-Launcher gesetzt. Owner, Launcher, Bedienungshilfe und Hintergrunddienste wurden nach dem Neustart bestätigt. Der direkte Android-Owner-Transfer war damit nicht Gegenstand der Bestätigung. V0.5 ist auf dem Gerät eingerichtet. Für den nächsten Release ist der signaturkompatible Update-Test T24 vorgesehen.

Das folgende Protokoll dokumentiert den historischen Ausgangspunkt und den Weg für ein separates Testgerät. Die aktuell gültigen Schritte stehen im [Checkpoint](../PROJEKTSTATUS.md) und im [Testprotokoll](../TESTPROTOKOLL.md).

## Historischer Bestand vom 30. November 2026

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

## Reparaturbuild auf einem frisch eingerichteten Testgerät

Der Reparaturbranch stellt die Kiosk-Komponenten wieder her und deklariert die Unterstützung für die Übernahme. Das löst auf dem Samsung keine Übergabe durch den bisherigen Owner aus.

Nur ein eigenes, kontofreies Testgerät ohne bestehenden Owner verwenden. Die Seriennummer nach `adb devices -l` ausdrücklich auswählen. Auf dem Testgerät:

```powershell
adb -s TESTSERIE shell dpm list-owners
adb -s TESTSERIE install -r app-release.apk
adb -s TESTSERIE shell dpm set-device-owner com.freekiosk.hoerwelt.v03/com.freekiosk.DeviceAdminReceiver
adb -s TESTSERIE shell dpm list-owners
```

Anschließend auf dem Testgerät Hörwelt öffnen, Bedienungshilfe, Medienzugriff und Overlay über die Android-Einstellungen freigeben. Launcher und Kiosk aktivieren und nach einem Neustart kontrollieren. Bei einer Ablehnung durch Android den Wortlaut prüfen und den Vorgang beenden.

## Home Assistant umstellen

Im Elternmodus den MQTT-Pfad des reparierten Geräts ablesen. In der MQTT-Integration einen Lautstärkebefehl auslösen. Der Befehlsname muss im Elternmodus erscheinen und der Medienpegel am Gerät sowie der zurückgemeldete Wert müssen sich ändern. Play, Pause und Stopp mit einer aktiven Voice-Sitzung wiederholen.

Vor der Bereinigung Automationen und Dashboards auf die geprüften neuen Entitäten umstellen. Den MQTT-Client der Alt-App erst nach erfolgreichem Funktionstest in deren Einstellungen trennen. Im MQTT-Explorer die gespeicherten Discovery-Konfigurationen vergleichen. Nur wenn Gerätekennung und Befehls- oder Zustandspfad eindeutig zur ausgemusterten Instanz gehören, das konkrete Discovery-Topic mit leerer Nachricht und gesetztem Retain-Flag bereinigen. Beispiel für ein bereits einzeln geprüftes Topic:

```sh
mosquitto_pub -h BROKER -t 'EXAKTES_ALTES_DISCOVERY_TOPIC/config' -r -n
```

Die Zugangseinstellungen des Brokers verwenden. Aktive Discovery-Topics mit beibehaltenen Gerätekennungen werden durch die neue App aktualisiert. Nach Wiederverbindung kontrollieren, dass die alten Einträge verschwunden bleiben.
