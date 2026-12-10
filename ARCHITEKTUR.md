# Technische Referenz / gezielte Einstiegspunkte
Stand Baseline `04dca383c87afb242598c7c01b2b3382150dfc9c`. Codepfade aus früheren Live-Repo-Prüfungen; bei Weiterarbeit tatsächlichen HEAD lesen. Keine vollständige Quellcodekopie im Paket, Git ist maßgeblich.

## C2 · Launcher und Elternwelt

| Bereich | Umsetzung |
|---|---|
| `HoerweltLauncher.tsx` | `LauncherView` zeichnet Kinderwelt, eingebettete Vorschau und Vollbildvorschau. Nur die Kinderwelt erhält echte Start-, Transport- und Schnellmenü-Callbacks. |
| `HoerweltDesignEditor.tsx`, `launcherModel.ts`, `launcherStorage.ts` | Entwurf im Elternmodus, explizite Übernahme und Verwerfen. Optionale, begrenzte Designparameter ergänzen die bestehende V1-Speicherung. Lokale JPEGs und Bildimporte verwenden denselben Zuschnitt in Vorschau und Launcher. |
| `HoerweltRules.kt`, `HoerweltMonitor.kt` | Native Regeln liefern das wirksame Budget samt Zusatzzeit. Der Launcher-Snapshot ergänzt bestätigte Wiedergabepakete und verfügbare Untertitel. Der UI-Ring visualisiert den nativen Restanteil. |
| `HoerweltQuickMenu.tsx`, `MqttModule.kt` | Schnellmenü im Launcher-Fenster, bereits vorhandener WLAN-Pfad, gemeinsame native Setter für MQTT und lokale Helligkeit/Medienlautstärke. Bei schnellen Änderungen bleiben nur noch ausstehende aktuelle Werte erhalten. |
| `HoerweltParentOverview.tsx`, `SettingsScreenNew.tsx` | Zusätzliche Übersicht mit Geräte- und Regelstatus. Bestehende PIN-, Zeit-, Kiosk-, MQTT- und Durchsagepfade bleiben für die Bedienung zuständig. |

## C2.1 · Statusanzeige

- `HoerweltArcPackage.kt` zeichnet den Fortschritt im Android-Canvas von zwölf Uhr im Uhrzeigersinn. Der View zeichnet bei null keinen farbigen Bogen. Der neutrale Hintergrundring kommt aus der gemeinsamen Darstellung.
- Der Launcher-Snapshot enthält `daily_remaining_seconds` neben `remaining_seconds` und `block_reasons`. Derselbe native Budgetpfad liefert Gesamtbudget und Tagesrest. Die Regelentscheidung bleibt für Starts und Wiedergabe maßgebend. Der MQTT-Vertrag behält seine bestehenden Felder und Bedeutungen.
- Die Fensterfokussierung des gemeldeten Kinderlaunchers entscheidet zwischen Inline-Warnung und nicht antippbarem externem Overlay unten am Rand. Die bisherige native Sprachwarnung und Phase-E-Audioinstanz bleiben gemeinsam zuständig.
- `WifiControlModule.getWifiInfo` verbindet beim Lesen WLAN-Funkzustand und vorhandenen WLAN-Transport. Es prüft kein Internet. Der Launcher aktualisiert native Zeitdaten einmal pro Sekunde, solange die Startseite aktiv und das Display an ist. Beim Ausschalten stoppt das Abrufen der Daten.
- Fensterfokus und ausdrücklich ausgeblendete Statusleisten-Inset-Information erlauben die zentrale Uhr. One UI kann transiente Systemleisten über die App legen. Der Akkustand steht als Text im Schnellmenü und im Elternmodus. Es werden keine Lock-Task- oder Systemleisten-Einstellungen umgestellt. [Android-Referenz zur vorübergehenden Systemleiste](https://developer.android.com/develop/ui/views/layout/immersive)

## Repository und APK
- https://github.com/4meinereiner/freekiosk/tree/hoerwelt-instandsetzung
- https://github.com/4meinereiner/freekiosk/commit/04dca383c87afb242598c7c01b2b3382150dfc9c
- https://github.com/4meinereiner/freekiosk/actions/runs/46504386986
- `docs/hoerwelt-migration.md`: bestätigte Migration ohne Reset und historischer Ausgangspunkt; `docs/MQTT.md`: vorhandene Befehlsdoku, Aktualität prüfen.
- Bekannter älterer Branch `hoerwelt-v0.4-parallel` (nicht Grundlage für neue APKs). Produktivpaket v03 bleibt trotz Versionsnamen. Testpaket `.test` nicht als Produktivupdate verwenden.
- Build-Workflow, Signaturprüfung und vorhandene native/JS-Tests im tatsächlichen Repo ermitteln; keine neuen Schlüssel generieren.

## MQTT-Code (unter `android/app/src/main/java/com/freekiosk/mqtt/`)
| Datei | Relevanter Einstieg |
|---|---|
| `KioskMqttClient.kt` | Android-ID + persistenter Fallback (ca. Z.73ff); `topicId = "hoerwelt-$deviceId"`, `effectiveClientId` automatisch `freekiosk_$deviceId`; `deviceTopicPrefix = ${config.baseTopic}/$topicId`; `mapEntityToCommand` ca. Z.732ff. `launch_app`, `tts`, `audio_play`, `audio_stop`, `audio_beep`, Geräte-/App-Policy-Befehle. |
| `MqttDiscovery.kt` | `buildDeviceBlock`, `discoveryTopic`, `unique_id`; Hauptgerät `freekiosk_$deviceId`. HA-Name aus config. Vorhandene generische Media-Buttons sind nicht gleich gezielter aktiver MediaSession-Steuerung. |
| `HoerweltMonitor.kt` | `publishDeviceDiscovery` ca. Z.317ff; `publishDiscovery` ca. Z.360ff; pro App Kennung `hoerwelt_${client.deviceId}_$pkg`, `via_device` zum Hauptgerät. App-Steuerbuttons und Telemetrie. |
| `MqttModule.kt` | `clientId = null` (automatisch isoliert, Z.323), `deviceName` config (Z.328), Discovery-Setup ca. Z.447; TTS und `audioPlay` Routing ca. Z.373ff; `playAudio` ca. Z.1029ff nutzt Android MediaPlayer, URL/loop/volume. Vorhandene Audiofunktion nicht mit sicherer Durchsage, Audio-Fokus oder HA-media_player gleichsetzen. |
| `HoerweltRules.kt`, `HoerweltTime.kt`, `HoerweltFeedback.kt` | Regeln, Tageswechsel, Warnungen; gezielt lesen und mit vorhandenen Tests ergänzen. |
| `src/components/MqttSettingsSection.tsx`, `src/utils/MqttModule.ts` | Einstellungs-UI und JS-Brücke. |
| `android/app/src/test/java/com/freekiosk/mqtt/HoerweltTimeTest.kt` | Vorhandener nativer Zeittest. Weitere Tests per Repo-Suche ermitteln. |

### Beispiel-Topics (Platzhalter, keine echten Geräte-IDs)
- `${baseTopic}/hoerwelt-${deviceId}/set/launch_app` Payload `de.ph1b.audiobook` (generischer App-Start, praktisch noch nicht geprüft).
- `${prefix}/set/app/de.ph1b.audiobook/play` etc.; `set/device/limits_enabled`, `limit_minutes`, `blocked`, `bonus_minutes`, `schedule`; exakte Payloads im Code prüfen.
- `${prefix}/set/tts` Text; `${prefix}/set/audio_play` JSON `{"url":"https://...","loop":false,"volume":50}`; `audio_stop`, `audio_beep`. Keine retained Aktionen; nur autorisierte Testnachrichten. Noch nicht in neuer HA-Durchsageoberfläche integriert.
- `baseTopic` standardmäßig `freekiosk`, tatsächlich konfigurierte Werte ermitteln. Keine Beispiel-IDs als echte verwenden. Gleiches APK-Paket ist normal und verursacht allein keine MQTT-Kollision.

## Android-Diagnose (nur bei Bedarf, lesend)
Windows cmd, Platform-Tools. Gerät bei zwei Anschlüssen per `adb -s SERIAL ...` adressieren. Keine Seriennummern in öffentliche Logs schreiben.
```cmd
adb devices
adb shell dpm list-owners
adb shell settings get secure enabled_accessibility_services
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME
adb shell dumpsys package com.freekiosk.hoerwelt.v03 | findstr /I "versionCode versionName"
adb shell dumpsys activity services com.freekiosk.hoerwelt.v03 | findstr /I "ServiceRecord"
adb shell dumpsys activity activities | findstr /I "LockTask"
```
Erwartet: Owner `com.freekiosk.hoerwelt.v03/com.freekiosk.DeviceAdminReceiver`; HOME `com.freekiosk.hoerwelt.v03/com.freekiosk.MainActivity`; Accessibility `com.freekiosk.hoerwelt.v03/com.freekiosk.FreeKioskAccessibilityService`. Nach V0.5-Reboot beobachtet: HoerweltMediaListener, HoerweltLocalService, FreeKioskAccessibilityService, OverlayService, KioskWatchdogService. LockTask-Zustand ist Diagnose, kein alleiniger Nachweis für sicheren Kiosk. Keine erneute Owner-Provisionierung oder App-Deinstallation auf bereits migriertem Gerät.

## Bestandsaufnahme in Phase A

- **Kiosk:** `MainActivity.kt`, `KioskModule.kt`, `BootLockActivity.kt` und `AppLauncherModule.kt` setzen Lock-Task-Features einschließlich Benachrichtigungen. `FreeKioskAccessibilityService.kt`, `OverlayService.kt` und `WifiControlModule.kt` sind weitere Einstiegspunkte. Die Settings-Lücke ist praktisch belegt (T15). Der Schutz in den jeweiligen Startpfaden und auf dem Samsung ist Gegenstand von B1.
- **Lokale Durchsetzung:** `src/components/HoerweltParentsSection.tsx` ist der PIN-Elternmodus. `HoerweltLocalService.kt` betreibt den Monitor im Vordergrunddienst. `HoerweltMonitor.kt` verarbeitet MediaSession-Ereignisse und prüft periodisch im Fünf-Sekunden-Takt. Regeln, Datum, Verbrauch und Freigaben liegen in `hoerwelt_media_v02`. Die Zeitlogik nutzt die lokale Zeitzone für die Tagesgrenze und `elapsedRealtime` für Dauer. Bei langen Messlücken gelten nur bestätigte Intervalle. Die App-Schnellfreigabe kann im Ausgangsstand ein erschöpftes Gerätelimit für die gewählte App übergehen, während MQTT-`bonus_minutes` einen absoluten Tagesbonus setzt. B4 gleicht beide Wege mit HW-005/006 ab; siehe T16–T19.
- **MQTT:** Die Kennung entsteht aus Android-ID bzw. persistiertem Fallback. Anzeigenamen sind getrennt. Bestehende Discovery und generische Befehle bleiben die Grundlage. `docs/MQTT.md` dokumentiert unter anderem `launch_app` und `audio_play`; die Hörwelt-Regeln sind zusätzlich im Quellcode nachzuschlagen. Der alte HA-Eintrag `hoerwelt1` wurde laut Übergabe offline gesehen, die neue Anzeige lautet `SM-A155F`. Reale `command_topic`, `state_topic` und Discovery-IDs mit dem Elternmodus abgleichen und Referenzen in Automationen/Dashboards prüfen, bevor gezielte Bereinigung überhaupt infrage kommt.
- **Build:** [`hoerwelt-build.yml`](.github/workflows/hoerwelt-build.yml) nutzt Node 22, JDK 17, Android SDK/Build Tools 36 und das stabile Gradle-Flag `-PhoerweltStable`. Prüfschritte umfassen `npm test -- --runInBand`, `:app:testReleaseUnitTest`, `:app:assembleRelease`, Zertifikatsprüfung und Manifestkomponenten. Das stabile APK-Paket ist `com.freekiosk.hoerwelt.v03`; ohne Flag entsteht das separate Testpaket. Neue Release-Builds brauchen einen höheren Versionscode und den dauerhaften Schlüssel. Das bestehende [V0.5-Artefakt](https://github.com/4meinereiner/freekiosk/actions/runs/46504386986/artifacts/15418954202) ist laut GitHub bis 28.02.2027, 21:16 MEZ verfügbar. APK und SHA-256 liegen im ZIP.

## Phase B1 · Android-Einstellungen im Kindermodus

Die vier Lock-Task-Pfade aktivierten im Ausgangsstand keine Blockierung fremder Aktivitäten innerhalb eines bereits gesperrten Tasks. Außerdem konnten WLAN-, Bluetooth- und Akku-Dialoge das Settings-Paket temporär in die Allowlist aufnehmen. Welcher Pfad das gemeldete Zahnrad-Verhalten auf One UI ausgelöst hat, ist ohne Geräteabnahme offen.

`HoerweltLockTaskPolicy.kt` aktiviert ab API 30 `LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK` und filtert Standard-Settings und das per System-Intent ermittelte OEM-Settings-Paket aus allen geschriebenen Allowlists. Die vorhandenen Flags für Benachrichtigungen, HOME und Systeminfos bleiben wirksam. Android hält im regulären Lock Task das native Quick-Settings-Panel deaktiviert. Der Mehrfach-App-Launcher nutzt deshalb einen WLAN-Kurzschalter über den bestehenden Device-Owner-WLAN-Pfad, ohne ein Android-Einstellungsfenster zu öffnen. Der bestehende PIN-geschützte Einstieg in die Android-Einstellungen bleibt verfügbar. MainActivity wartet beim Elternzugang auf das asynchrone Ende von Lock Task und setzt die Kindermodus-Regeln nach Rückkehr bzw. Abbruch erneut.

Die Grenze wird von Android Lock Task durchgesetzt. T23 am Galaxy A15 prüft One-UI-spezifische Pfade mit aktiver Leiste, nach App-Wechsel und Neustart. Falls ein Bluetooth- oder Akkudialog vollständig im Settings-Paket liegt, erfolgt seine Konfiguration im PIN-Elternzugang.

[Android-Referenz zur Sperre fremder Aktivitäten](https://developer.android.com/reference/android/app/admin/DevicePolicyManager#LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK) · [Android-Referenz zur Benachrichtigungsleiste](https://developer.android.com/reference/android/app/admin/DevicePolicyManager#LOCK_TASK_FEATURE_NOTIFICATIONS)

## Phase B3 · Universelle App-Zeitverwaltung (HW-029)

`HoerweltLocalService` und `HoerweltMonitor` bleiben der lokale Ausführungspfad. MediaSession und ein nativer Vordergrund-Beobachter liefern bestätigte Intervalle. Die gemeinsame Regel- und Speicherlogik ordnet sie der jeweiligen App und dem zugehörigen globalen Budget zu. Der PIN-Elternmodus und MQTT lesen denselben Status. Für Hörzeit bleiben die vorhandenen Persistenz- und MQTT-Schlüssel kompatibel. Bildschirmzeit erhält additive Felder. `known` aus beobachteten MediaSessions ist keine Eltern-Freigabe.

Die Bildschirmbeobachtung nutzt vorhandene Accessibility-Ereignisse als Signal, abgesichert durch aktuellen Fensterfokus, Displayzustand und Gerätesperre. Usage Events dienen der Plausibilisierung, falls Usage Access erteilt wurde. Entzug oder widersprüchliche Beobachtung bleibt ein eigener Zustand. Die Durchsetzung nutzt für Hörzeit gezielte Session-Steuerung und für Bildschirmzeit den Kindermodus-Launcher mit zentraler Startfreigabe. B1 bleibt die Grundlage für Lock Task und B2 für sichere App-Starts sowie stabile Geräteidentität. Vorschlag und Hardware-Gates stehen im [B3-Plan](docs/hoerwelt-b3-analyse.md).

## Phase C · Kinder-Launcher und Themes (HW-024)

Der Mehrfach-App-Einstieg in `KioskScreen` und `ExternalAppOverlay` bleibt Grundlage. Paketname verbindet Elternfreigabe, App-Icon, Layout und lokalen HW-029-Status. B2 liefert den geprüften Start- und Transportpfad. Layout nutzt die gemessene Fensterfläche, Insets und Schriftgröße. A15-Entwurfsreferenz ist 9:19,5. Original-Icons, appbezogene Minuten und sichtbare Sperrtexte bleiben bei allen Farben und Hintergründen gleich.

Themes sind registrierte Daten mit Standard-Palette und Standard-Hintergrund. Pro Gerät werden Paletten- und Hintergrundauswahl unabhängig vom Layout gespeichert. Fehlende Assets fallen eigenschaftsweise auf verfügbare lokale Standards zurück. [UI-Konzept und Quellcodebefunde](docs/hoerwelt-c-kinderoberflaeche.md)

## Phase F · Familie und gemeinsame Audioregel

HW-027 integriert Teams Free als normales freigegebenes Paket über den B2/B3-Startpfad. Favoriten erleichtern Familienkontakte. Die Kinderfreigabe hängt von nachgewiesenen Kontakt-, Link- und Kiosk-Grenzen, offizieller Versorgung sowie Klingeln auf beiden A15 ab. Lokale Anrufe ohne Internet verbleiben in HW-026.

Für HW-028 liefert HA gefilterte, versionierte Kalender-Snapshots je Geräte-ID auf additiven gerätespezifischen Topics. Hörwelt hält einen lesenden lokalen Cache. Ein eigenes Wanddisplay-Profil nutzt denselben Datenvertrag und eigene Freigaben. Optionales Kalender-TTS und HW-025 teilen die Audiokoordination. Teams-Anrufe, getrennt autorisierte Elterndurchsagen, Reminder und Medien-Resume werden mit einer erneuten Freigabeprüfung koordiniert. [Analyse und Datenvertrag](docs/hoerwelt-familie-analyse.md)

## Externe Dokumentation – nur gezielt bei aktueller Phase lesen
- Android dedicated devices / LockTask: https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode
- DevicePolicyManager: https://developer.android.com/reference/android/app/admin/DevicePolicyManager
- Android freigegebene Dateien / SAF: https://developer.android.com/training/data-storage/shared/documents-files
- MediaSession: https://developer.android.com/reference/android/media/session/MediaSession
- Android PackageManager: https://developer.android.com/reference/android/content/pm/PackageManager
- Voice: https://github.com/PaulWoitaschek/Voice (konkrete Version/Ordnererkennung vor Implementierung prüfen)
- HA MQTT: https://www.home-assistant.io/integrations/mqtt/ ; HA media source: https://www.home-assistant.io/integrations/media_source/ ; HA Assist: https://www.home-assistant.io/voice_control/
- HA Custom Sentences: https://www.home-assistant.io/voice_control/custom_sentences/
- Syncthing-Prototyp: https://docs.syncthing.net/ (einseitige Synchronisation, Löschverhalten prüfen)
- Linphone/SIP: https://www.linphone.org/ ; WebRTC: https://webrtc.org/ ; Music Assistant: https://www.music-assistant.io/
Diese Links sind Einstiegspunkte, kein Machbarkeitsnachweis; aktuelle API/Android-/HA-Version prüfen. Für HW-009 prüfen, ob native MQTT-Discovery die gewünschte media_player-Plattform tatsächlich unterstützt; nicht ungeprüft neue Topics veröffentlichen.

## Architekturentscheidungen (bevorzugt, nicht als implementiert behandeln)
- Hörwelt bleibt Launcher/Steuerung, Voice und weitere Apps sind Player; keine eigene Audiobook-Engine nötig.
- Getrennte stabile Geräteidentität und menschlicher Anzeigename. MQTT-Steuerung/Status, HTTP(S) für große Dateien, Echtzeit-Audio über geeignetes Protokoll statt MQTT-Audiodaten.
- Gemeinsamer Medienordner mit begrenzten Berechtigungen; Berechtigung und tatsächliche Voice-Erkennung zuerst nachweisen.
- Kiosk-Sicherheitsgrenzen und Benachrichtigungskomfort getrennt betrachten; kein ungesicherter Settings-Umweg.
- Für HA gesprochene Durchsagen STT → Text → TTS bevorzugt, nicht Original-Audioaufnahme erforderlich. Lokaler Betrieb soweit möglich.
- Keine sensiblen Daten/PIN/MQTT-Passwörter/Signierschlüssel im Paket. Work benötigt autorisierten GitHub-Zugriff und für spätere reale HA-/Gerätetests passende lokale Zugänge bzw. Nutzerhilfe.


## Phase B3/B4 · Gemeinsame native Zeitregeln

`HoerweltMonitor` verwendet dieselben `HoerweltRules` für lokale Starts, MQTT, beobachtete App-Wechsel und MediaSession-Steuerung. Der vorhandene Offline-Dienst trägt die Erfassung. Globale Hörzeit zählt über die Vereinigung der bestätigten Sitzungen. Bildschirmzeit zählt bei bestätigtem App-Fenster im aktiven entsperrten Lock Task. Ausgenommene Apps führen nur ihren individuellen Zähler. Die Hörzeit-Discovery und der HA-Player-Datenvertrag bleiben bestehen.

- **Speicher und Migration.** Weiterhin `hoerwelt_media_v02`. Geräte-Hörzeit, frühere App-Hörzeit, Regeln, Revisionen, Bonus und Grants bleiben gespeichert. Der neue universelle App-Zähler verwendet den Legacy-Verbrauch als Ausgangswert. Eigene alte Hörzeitwerte bleiben als MQTT-Metrik erhalten. Belegte Legacy-Medien-Apps bleiben Hörzeit. Neue Apps sind Bildschirmzeit. Umklassifizierung neuer Hör-Apps setzt eine zuerst beobachtete MediaSession voraus.
- **Zeit und Bonus.** Intervalle beruhen auf `elapsedRealtime` und bestätigter Beobachtung an beiden Enden. Bei lokalem Tageswechsel wird das Intervall aufgeteilt. Die letzte akzeptierte Budget-Kalendergrenze bleibt bei einem rückwärts springenden Datum erhalten. Bei einem Sprung der Uhr oder Zone wird das unbestätigte Übergangsintervall verworfen. Wiederbeginn erfolgt mit einem neuen Sample. Wochenfenster folgen der aktuellen lokalen Uhr. Jedes Budget erhält seinen eigenen Bonus und die Kombination verwendet den kleinsten Rest. Die absolute HA-Zusatzzeit ist wiederholbar, die lokale Schnellfreigabe nutzt Revisionen.
- **Beobachtung und Ausfall.** Accessibility liest nur Fenster-/Paketmetadaten für die Zeitverwaltung. UsageEvents sind eine optionale Diagnosequelle. Fehlende Rechte oder fehlende belastbare Beobachtung verhindern endliche unkontrollierte Nutzung soweit die Android-Schnittstellen greifen. Beobachtete gesperrte Front-Apps führen zur Hörwelt-Startseite. Erwartbar fehlende Rechte können als Device Owner zur vorübergehenden Suspendierung nur betroffener verwalteter Apps führen. Hörwelt protokolliert eigene Suspendierungen für spätere Aufhebung. Für wiederholt unbestimmbare Mediensitzungen gibt es eine Sperre bis zum Verlassen des Kindermodus. Normales Hörzeitende pausiert oder stoppt die betroffene Session. Spielt dieselbe gesperrte App trotz mehrerer Versuche weiter, kann die Gerätesperre vorübergehend auf dieses Paket eskalieren. HTTP-Medientasten sowie Boot- und Keep-alive-Starts verwenden ebenfalls die gemeinsame Prüfung. Android-Ablehnung und Session-Unterstützung bleiben Geräteprüfpunkte.
- **MQTT.** Additiv `media/screen/state`, `set/screen/{limit_minutes,bonus_minutes}` und `set/app/<package>/category`. App-Zustand ergänzt Kategorie, App-Verbrauch, Aktivität und kombinierte Regelgründe. Die bestehenden Geräte-IDs und Hörzeitfelder bleiben erhalten. Nur die vier neuen App-Zeit-Discovery-Einträge des betroffenen Pakets werden bei Widerruf bzw. Deinstallation entfernt. Bereits vorhandene Medien-Entitäten bleiben erhalten und ihre Aktionen prüfen die aktuelle Freigabe.

[Android-Referenz zur Paketsuspendierung](https://developer.android.com/work/dpc/security#disable-access-to-apps) · [Accessibility-Fenster](https://developer.android.com/reference/android/view/accessibility/AccessibilityWindowInfo).


## C · Kinder-Launcher und deklaratives Design

Die neue Mehrfach-App-Oberfläche verwendet `ExternalAppOverlay` als Einstieg. Paketnamen verbinden freigegebene Android-Apps, das separate Seitenlayout und die B3/B4-Snapshots. Die Kachel ruft den vorhandenen geprüften Start auf. Weiterhören verwendet das zuletzt eindeutig spielende Paket oder eine eindeutig aktive Sitzung, liest vorhandene Metadaten direkt von Android und prüft Play/Pause im nativen paketbezogenen Steuerpfad. Cover werden nur lokal aus MediaMetadata gerendert. Ein Startauftrag sendet keinen Transportbefehl.

Das Raster nutzt die gemessene Containerfläche innerhalb der Safe Area und die Geräteschrift. Der Mehrfach-App-Modus erhält den Launcher auch bei einer oder null Apps. Die ausdrücklich konfigurierte Einzel-App-Betriebsart bleibt verfügbar. Die eigene Uhr erscheint, wenn Android für das Hörwelt-Fenster eine ausgeblendete Statusleiste meldet. Bei sichtbarer oder nicht zuverlässig erkennbarer Systemleiste übernimmt Android die Uhr. Die bestehende Kiosk-/Benachrichtigungslogik bleibt maßgeblich; die Umschaltung und Leistenreichweite sind Geräteprüfpunkte.

Theme- und Layoutwerte liegen getrennt von App-Freigaben im lokalen versionierten AsyncStorage-Eintrag. Paletten wählen semantische, kontrastgeprüfte Farben. Grafiken aus Androids Dateiauswahl werden als größenbegrenzte, dekomprimierte JPEG-Kopie im privaten App-Verzeichnis abgelegt. Der Dateiauswahldialog läuft über den bestehenden Eltern-Wartungsweg mit zeitweiliger Aufhebung von Lock Task und Wiedereintritt beim Rückkehrfokus. Die Konfigurationssicherung enthält Designauswahl und Layout. Eigene Bilddateien bleiben lokal und können aus derselben Originaldatei unter derselben Inhalts-ID erneut importiert werden. Fehlende Dateien fallen auf die Palettenfläche zurück.

[Design und Format der Imports](docs/hoerwelt-c-kinderoberflaeche.md)


## E · Audio-Ausgabe und Autorisierung

`HoerweltAudio` ist der gemeinsame Ausgabepfad für den vorhandenen MediaPlayer, den Signalton, native TTS-Aufrufe und die lokalen B3/B4-Sprachwarnungen. MQTT `tts/audio_play/audio_stop/audio_beep`, HTTP `audioPlay/playSound/audioStop/audioBeep/tts` und die bestehende WebView-TTS-Brücke laufen über diese Ausgabe. Konfigurations-/WebView-Modi bleiben der administrativen Ebene vorbehalten. Geräte-ACLs müssen diese Administrationsbefehle von gewöhnlichen Audiokonten trennen.

- **Normale Ausgabe:** HTTP(S)-URLs sowie reguläres TTS und Beep prüfen vor Beginn und während der Ausgabe die gemeinsame Hörregel. Der Monitor ordnet aktive Intervalle dem Hörbudget zu und zählt Überschneidungen mit einer laufenden Kinder-MediaSession global einmal. Native B3/B4-Regeln der Dritt-App bleiben maßgeblich für Wiedergabe in Voice und anderen freigegebenen Apps. Normale URL-Aufträge sind auf 20 Minuten begrenzt und starten nach Verbindungsverlust nicht automatisch neu. Native HA-Aktionen `media_player.play_media` und `tts.speak` auf dem Testadapter verwenden diesen normalen Ausgabepfad.
- **Elternansage und Stopp:** Der Eltern-PIN-Bereich koppelt je Gerät einen separaten Schlüssel. `<prefix>/set/announcement/speak` und `.../stop` verwenden eine über Ziel, Verb, ID, Ablaufzeit, Pegel, Signalton und Text signierte HMAC-SHA-256-Nachricht. Android akzeptiert maximal 30 Sekunden Vorlauf, 420 UTF-16-Einheiten, drei Sprechaufträge pro Minute und nur eine gleichzeitige Elternansage. Die Laufzeit ist auf 40 Sekunden begrenzt. Die Auftrags-ID steht pro Gerät in einem kleinen persistenten Journal. Text und Signatur werden auf dem Gerät nicht protokolliert. Das Status-Topic enthält ID, Phase, Fehlercode und Zeit. MQTT-Client filtert retained Wiederzustellungen und die bestehenden Verbindungs-Epochen verwerfen alte Befehle.
- **Fokus und Fortsetzen:** Nach Signalton erfolgt deutsche installierte Offline-TTS. Teil-Wakelock ohne Display-Aktivierung, per Ausgabe gesetzter Pegel, transienter Fokus. Wenn genau eine erlaubte Session aktiv ist und Pause/Play anbietet, wird sie gezielt pausiert. Fortsetzen setzt denselben Token, die beobachtete Pause im engen Zeitfenster, unveränderte Pause, aktuelle Erlaubnis und keine neue aktive Konkurrenz voraus. Bei Fokusverlust kein aktiver Wiederstart durch Hörwelt. Bei mehrdeutiger Sitzung bleibt Android-Ducking der Ausweichweg. Android- und App-eigenes Fokusverhalten müssen im Gerätetest geprüft werden. Der gemeinsame Ausgabepfad verhindert parallele Sprachwarnungen während einer Elternansage. Zukünftige Anrufe und Kalendererinnerungen können denselben Ausgabepfad mit eigener Priorität nutzen.
- **HA und Assist:** Adapter 0.2.0 erweitert die bestehende MediaPlayer-Entität additiv. Sende- und Stopp-Aktion sowie Rückmeldungen sind gerätespezifisch. Der optionale Assist-Satztrigger kann per Wyoming/Whisper lokal erkannten Text weitergeben. Music Assistant/Sendspin eignet sich für synchronisierte Player, erfordert aber einen kompatiblen Player-/Protokollpfad. Phase E benötigt diesen zusätzlichen Pfad nicht.

[Android-Audiofokus](https://developer.android.com/media/optimize/audio-focus) · [Home Assistant Wyoming](https://www.home-assistant.io/integrations/wyoming/) · [Assist-Satztrigger](https://www.home-assistant.io/triggers/conversation/) · [Sendspin](https://www.music-assistant.io/player-support/sendspin/)

### Phase F1 · Pilotintegration

F1 ergänzt den vorgesehenen Startpfad um ein lokal erteiltes beaufsichtigtes Lock-Task-Zeitfenster nur für `com.microsoft.teams`. `HoerweltTeams` und der bestehende native Zeitmonitor halten die Regel durch. Teams bleibt vom Medienrouting ausgeschlossen. Paketbasierte Vordergrundzeit läuft über die bestehende Zeitverwaltung. Die neuen Zustände werden auf dem bestehenden gerätebezogenen MQTT-Präfix veröffentlicht. [F1-Konzept](docs/hoerwelt-f1-teams.md)

### Phase H1 · Elternzentrale

Die einheitliche native Zeitregel speichert je Bereich sieben optionale Wochentagswerte. Der bestehende Wochenplan und die Tageszeit-Schlüssel bleiben erhalten. MQTT-Änderungen unter set/policy werden versioniert, auf Zeitgültigkeit und Revision geprüft und unter policy_result beantwortet. Zeitregel und Zeitmessung laufen offline. Home Assistant erzeugt die Ansichten je installiertem Gerätepräfix und verwendet den vorhandenen MediaPlayer und den Phase-E-Durchsagepfad. [Datenvertrag und Funktionsmatrix](docs/hoerwelt-h1-elternzentrale.md)
