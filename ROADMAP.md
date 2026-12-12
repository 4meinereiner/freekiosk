# Roadmap / Arbeitspakete
Phasen sind vorgeschlagene Release-Gates, keine zugesagten Termine. Kleine Commits im bestehenden Branch; Abhängigkeiten prüfen. Nicht alle Ziele in einen ungetesteten Build packen. Kein Gerätetest als bestanden voraussetzen.

## S1.1 · Freigabestand

Die [S1.1-Nachprüfung](docs/hoerwelt-s11-nachpruefung.md) dokumentiert Code 72 mit nativer PIN-Migration und ohne hohe oder kritische npm-Befunde im Prüflauf. Vor einer produktiven Freigabe sind der administrative Signaturschutz und die praktische Geräteabnahme abzuschließen. Die [gemeinsame Geräteabnahme](docs/hoerwelt-s11-abnahme.md) bündelt A14, A15 und den vorhandenen HA-Kandidaten. Teams bleibt bis zu Signatur-, Kontakt- und Telefonienachweisen geschlossen.


| Phase / Ziel | Arbeitspakete in Reihenfolge | Gate |
|---|---|---|
| A / V0.5 Baseline | A1 Repo/HEAD, Änderungen/Build/Signatur, bestehende Doku prüfen. A2 Konsolidierte Dokumentation übernehmen. A3 offene Tests und Regressionen identifizieren, alten MQTT-Eintrag nur analysieren. | Dokumentationscommit, klare Ausgangsbasis, nächste IDs; kein unnötiger APK-Build. |
| B / V0.6 | B1 HW-013a Kiosk-Lücke + WLAN erhalten. B2 HW-012/023 Mehrgeräteidentität/Namen, Discovery/Migration/ACL, HW-010 App öffnen, HW-008 aktive globale Steuerung, HW-009 HA-Integrationsweg, HW-011 native MQTT-Helligkeitssteuerung (reproduzierter Fehler in Voice, T20a). B3 HW-029 universelle App-Zeitverwaltung. B4 HW-003–007 Bonus/Blockgrund/Limit-Randfälle, offene Fehler. B5 HW-002/011/014/015 Labels/Regressionen. | Gezielt automatisiert testen, signierter Build im jeweiligen Release-Gate. T16–24 (inkl. T20a) und T29 als getrennte Belege. Sicherheitslücke darf erst nach Praxisnachweis als gelöst gelten. |
| C / V0.7 | C1 [HW-024 UI-Konzept](docs/hoerwelt-c-kinderoberflaeche.md) für A15 in 9:19,5, Original-Icons, mehrere Seiten und gerätespezifische Layoutdaten. Modulare Themes mit getrennt wählbaren Paletten und Hintergründen. C2 Uhr/Datum, Kamera/Kalender/Galerie, Weiterhören und App-Minuten aus HW-029 mit der B2-Startfreigabe. C3 HW-016/017 Elternmodus/Diagnose, HW-018 Konfigurationsbackup. | UI-Prototyp und Testbuild; T25, Kiosk-/Update-Regression. Keine unnötige Neuentwicklung des Players. |
| D / V0.8 (zurückgestellt) | D1 HW-022 Minimalnachweis: gemeinsamer Ordner, Voice erkennt Datei; ggf. Syncthing-Prototyp. D2 gezielter gesicherter Transfer, Job-Status, Retry/Hash/Platz. D3 HA-Bibliotheks-UI, Auswahl/Entfernen, optional Sync. | T26 mit realer Datei, Mehrkapitelordner, Offline und 2 Zielen. Keine neue App als endgültige Pflicht. |
| E / V0.9a | E1 HW-025 vorhandene TTS/Audio-Befehle testen. E2 sichere Durchsagen, Audio-Fokus, Resume, Limit-Klassifikation. E3 HA-Mikrofon/Assist-STT und Auswahl 1/2/beide. E4 geeignete HA-/Music-Assistant-Anbindung prüfen. | T27, kein Bypass gewöhnlicher Medienlimits. Audiofunktion darf bei ausreichender Stabilität bereits in B vorgezogen werden. |
| F / V0.9b | F1 HW-027 Teams Free: Konto/Bezug, Kontaktgrenzen, Kiosk und Klingeln. F2 HW-028 lesender Familienkalender und HA-Snapshot je Ziel. F3 HW-026 lokale Kommunikation mit SIP/WebRTC/Server und Android-Hintergrund, Kontaktfreigabe, Prototyp, Klingeln/Display aus/Fokus/Ruhezeit und optionale Walkie-Talkie/Sprachnachrichten. | T28/30/31, zwei A15, HA-/Offline-Nachweise und Datenschutz. Blocker dokumentieren. |
| G / V1.0 | Vollständige Abnahme aller verbindlichen IDs, insbesondere Offline, Zeitpläne (Nutzer hatte zurückgestellt), Tageswechsel, Mehrgerätebetrieb, Updates, Kindersicherheit und Gerätesicherheit. Doku/Installations- und Wiederherstellungshilfe. | Keine bekannten kritischen Fehler, alle verbindlichen Anforderungen nachweislich geprüft; verbleibende optionale Ideen transparent ausweisen. |

## C2 · Teststand Code 63

C2 folgt auf E (Code 62). Der signierte Teststand ist automatisiert geprüft. Die praktische Abnahme beginnt mit Update, PIN, Benachrichtigungen und Kiosk-Grenzen auf Hörwelt 1. Danach folgen Darstellung und Bedienbarkeit, Zeit-, Medien- und Durchsage-Regressionen sowie die Prüfungen auf Hörwelt 2. [Projektstatus](PROJEKTSTATUS.md) · [C2-Gerätecheckliste](docs/hoerwelt-c2-geraeteabnahme.md)

## C2.1 · Korrekturen und Geräteabnahme

Zuerst den [Code-64-Prüfplan](docs/hoerwelt-c21-geraeteabnahme.md) für die beiden Samsung-Geräte abarbeiten. Die Update-Befunde für Code 62 und 63 auf Hörwelt 1 belegen den damaligen Installations- und Kioskstatus. T27 für Phase E und die Zeitgenauigkeit bleiben praktisch offen.

## H1 · Home-Assistant-Elternzentrale

Separates Arbeitspaket für ein zentrales Eltern-Dashboard beider Geräte, globale und individuelle Limits, additive Zusatzzeit-Schaltflächen, Tagesbudgets je Wochentag, separate Hör- und Bildschirmpläne, app-spezifische Wochenpläne, Ferienprofile und Sonderregeln. Bidirektionale Synchronisation nutzt die bestehende Regelgrundlage, die auf dem Gerät auch offline gilt. Der ältere Branch `hoerwelt-ha-preparation` enthält eine separate HA-Vorbereitung und bleibt eigenständig.

## Einstieg in B1

1. Am GitHub-Stand aus dem [Checkpoint](PROJEKTSTATUS.md) in `MainActivity.kt`, `KioskModule.kt`, `BootLockActivity.kt`, `AppLauncherModule.kt` und dem Manifest nachvollziehen, welche Lock-Task-Features im Kindermodus beim regulären Start, App-Wechsel und Boot gesetzt werden.
2. Prüfen, ob sich auf dem Galaxy A15 die System-Einstellungen mit Device-Owner-/Lock-Task-Regeln abgrenzen lassen, während die native Benachrichtigungsleiste samt WLAN-Schalter bedienbar bleibt. Bestehende Schnellfunktionen in `OverlayService.kt` und `WifiControlModule.kt` als mögliche Grundlage einer Ersatzbedienung erfassen. Accessibility als Ergänzung bewerten.
3. Reproduzierbaren T15-/T23-Test für Zahnrad, Long-Press, indirekte Settings-Aufrufe, WLAN, Benachrichtigungen, PIN und Neustart festlegen. Danach genau eine Variante als kleinen Prototyp umsetzen. Falls die native Leiste diese Kombination nicht erlaubt, die gleichwertige Ersatzbedienung vor ihrer Einführung abstimmen. Geräteschutz erst nach dem praktischen Gate als bestanden führen.

## Einstieg in B3 · HW-029

1. B3.0 Bestehende Hörzeitwerte, Regeln und MQTT-Vertrag mit Fixtures einfrieren. Vordergrundmessung und Sperrwege auf dem A15 prüfen, sobald B1 praktisch freigegeben ist.
2. B3.1 Zwei globale Budgets, einen App-Tageszähler und Kategoriezuordnung im gemeinsamen Regelpfad ergänzen. HW-003–007 als Regressionen in B3 prüfen und offene B4-Fälle fortführen.
3. B3.2 Eingänge und native Durchsetzung zusammenführen. B2-App-Start nutzt dieselbe Freigabe. B3.3 Elternliste, Rückmeldung und additive MQTT-Entitäten ergänzen.
4. B3.4 T29 und Zwei-Geräte-Abnahme. Umsetzung schrittweise nach dem [B3-Plan](docs/hoerwelt-b3-analyse.md).

Die bisher in der B-Roadmap unter B3 verzeichneten HW-008/009/010 sind im [B2-Plan](docs/hoerwelt-b2-analyse.md) enthalten. Ihre Anforderungen und T22 bleiben bestehen.

## Technische Abhängigkeiten und Integrations-Gates

- **B1 zuerst am Gerät abnehmen.** T23/T24 sind das verbindliche Gate vor integrierter Weiterentwicklung am produktiven App-Code. Analyse, Testfälle und isolierte Datenmodelle können bis dahin vorbereitet werden. Für B2 sind nach bestandenen B1-Kernprüfungen isolierte Implementierung und Tests freigegeben. Die restliche B1-Geräteabnahme bleibt Voraussetzung für eine vollständige Gerätefreigabe.
- **B2 → B3/B4.** Geräteidentitäten, gerätespezifisches MQTT und der gemeinsame sichere Start-/Medienpfad bilden die Basis. B3 und B4 verwenden dieselbe native Regelberechnung. Bonus je betroffenem Umfang anwenden und dann den kleineren Restwert prüfen. Legacy-Verhalten und neue Hör-/Bildschirmregeln gemeinsam testen. B5 sichert bestehende Gerätefunktionen, Namen und Regressionen.
- **C und D.** Maßaufnahme und Voice-Ordnerprobe können nach B1 parallel vorbereitet werden. C integriert B2/B3-Werte. D verwendet das geprüfte Speicher-/Scan-Verhalten und B2-Gerätezuordnung für den Zwei-Geräte-Transfer.
- **E und F.** HW-025 bleibt einschließlich Ziel 1/2/beide, TTS, Assist, Audio-Fokus, zulässigem Resume und elterlicher Zeitausnahme bestehen. Teams-Machbarkeit kann nach B1 unabhängig geprüft werden. Der Kalender-Datenvertrag kann parallel vorbereitet werden. Seine Geräteintegration benötigt B2/ACL, C und die Budgetsemantik von B3. Gesprochene Erinnerungen und Übergänge zwischen Calls, Durchsagen und Medien gemeinsam in E/F prüfen. HW-026 bleibt lokal.
- **G benötigt praktische Belege.** Abhängigkeitsorientiert nach [Gerätepraxis im Testprotokoll](TESTPROTOKOLL.md#offene-gerätepraxis--reihenfolge) vorgehen, beide A15 sowie Offline/HA prüfen. Neue Doku- oder CI-Ergebnisse verändern keine bisherigen Praxisstatus.

## Arbeitsstrategie für kurze Work-Läufe
Pro Lauf: Status lesen → ein zusammenhängendes Arbeitspaket wählen → relevante Codepfade prüfen → implementieren → gezielte Tests → Diff prüfen → Commit + Status aktualisieren. Bei CI oder Geräteabhängigkeit nicht blind weiter refactoren. Unabhängige Arbeiten dürfen fortgesetzt werden; Sicherheits-/Signatur-/Zugangsblocker nicht umgehen. Erst am sinnvollen Release-Gate signierten Build erstellen. Nutzer nicht mit wiederholten Vollberichten belasten.

## Offene Nutzerentscheidungen / Voraussetzungen
- Zweites Samsung für Abnahme bereitstellen; nicht für Implementierung der meisten Features nötig.
- Tatsächlicher Voice-Ordner, HA-Medienpfad, Netzwerkzugang und Broker-Rechte bei D/E prüfen; keine Credentials in Chat oder Git.
- Falls native Schnellleiste nicht sicher absicherbar, gleichwertige eigene Schnellfunktionen als Alternative mit Nutzer abstimmen.
- Konkrete UI-Farbwahl/Layout erst mit kleinem Entwurf, nicht vor technischen Grundlagen erzwingen.
- Lokaler Telefonieserver/HA-Integration erst nach Architekturvergleich; keine Infrastruktur ungefragt installieren.


## B2 · Testkandidat

Native Helligkeit, MQTT-Mehrgerätepfad, globale MediaSession-Steuerung, App-Start und HA-Adapter sind umgesetzt. Der signierte ARM64-Testbuild Code 59 und die automatisierten CI-Tests sind erfolgreich. Erstes A15: Update über PIN-geschützten Android-Settings-Wartungsweg erfolgreich gemeldet, T20a 7/7, T22 App-Start 4/4 und globale Mediensteuerung 8/8 gemeldete Teilprüfungen bestanden. Vollständige Abnahme bleibt offen. Als Nächstes HA-Adapter in isoliertem HA, T21 mit zwei A15 und getrennten Broker-Rechten; verbleibende T20a/T22/T23/T24-Fälle nachholen. Wartungsweg und Rückkehr in Lock Task im Testprotokoll beachten. B3-Nutzungsstatistik und B4-Zeitregel-/Bonus-Randfälle bleiben in ihren Arbeitspaketen. Der B2-Medienstart prüft globale und individuelle Zusatzzeit getrennt. Die bestehende lokale Budget-/Overlay-Berechnung bleibt Gegenstand von B4. Siehe [Checkpoint](PROJEKTSTATUS.md) und [Prüfmatrix](TESTPROTOKOLL.md#phase-b2--testkandidat-code-59).

## Weiterentwicklung nach HA-Praxis · 09.12.2026

**HA-Praxis 09.12.2026 (Nutzerbefund, ohne Samsung):** Adapter 0.1.0 aus dem separaten [Marketplace-Repository](https://github.com/4meinereiner/hoerwelt-ha) installiert und konfiguriert. Virtuelles Testpräfix `hoerwelt-lab/hoerwelt-0000000000000001_hw03_test`; Anzeige von Titel, App, Status, Position 12:34 / Dauer 1:00:00 und Lautstärke 40 % bestätigt. MQTT-Mitschnitt: zweimal play, next, zweimal Lautstärke 74, zweimal seek an `de.ph1b.audiobook` (1800000 und 1211000 ms); alle QoS 0, retain=false. Ursache der Doppelbefehle nicht bestimmt. Pause/Stop/previous über Adapter noch nicht im Mitschnitt bestätigt; Standardansicht bei pausiertem Status zeigt Play. Konstantes Testskript alle fünf Sekunden; keine Rückwirkung von Befehlen simuliert. Kein Nachweis Android-Ausführung, Registry-Zuordnung zu realem Gerät, ACL, zwei reale Geräte, Reconnect, Ablauf oder Marketplace-Update. [HA-Testprotokoll](https://github.com/4meinereiner/hoerwelt-ha/blob/69c1d5a6b35448e5754043bd830914a76218f90a/TESTPROTOKOLL.md).

**Nutzerentscheidung 09.12.2026:** Keine zusätzliche interaktive Gerätesimulation entwickeln. B3/B4 gemeinsam auf der bestehenden nativen Zeit- und Regelarchitektur implementieren und automatisiert prüfen; verbleibende B1/B2/B3/B4-Geräteprüfungen später mit beiden Samsung nachholen. Keine vollständige Gerätefreigabe daraus ableiten. T18-Wochenfenster bleiben gemäß bisheriger Priorisierung praktisch zurückgestellt; vorhandene Wochenregeln erhalten und automatisiert gegen Regression prüfen. Keine ungefragten Berechtigungsänderungen oder produktiven HA-Eingriffe.


## B3/B4 · Teststand Code 60

Die gemeinsame native Erfassung und Regelberechnung sowie Elternmodus und MQTT-Erweiterung sind umgesetzt. Der signierte ARM64-Build und die automatisierten Tests sind bestanden. Gemeinsame [Abnahme auf beiden Samsung](docs/hoerwelt-b34-geraeteabnahme.md) vor Gerätefreigabe. T18 praktisch zurückgestellt, die Wochenregeln bleiben Teil des automatisierten Regressionstests. Phase C behält die vollständige Kinderoberfläche.


## C · Teststand Code 61

Kinder-Launcher und Design-System nach dem freigegebenen A15-Entwurf umgesetzt. Der signierte ARM64-Build und die automatisierten Tests sind bestanden. Für die praktische Freigabe [T25 und B1–B4 gemeinsam prüfen](docs/hoerwelt-c-geraeteabnahme.md). D/E/F liefern weiterhin Medienübertragung, Durchsagen, Kommunikation und Kalender-Daten. C zeigt vorhandene freigegebene Android-Apps im allgemeinen Kachelmodell.

## Priorisierung nach C · 09.12.2026

**Nutzerentscheidung 09.12.2026:** HW-022 / Phase D (zentrale Hörspielübertragung) vorerst zurückgestellt, nicht gestrichen. Nächste Entwicklung ist Phase E / HW-025 (Durchsagen und Lautsprecher), danach Familienkalender und Familienkommunikation. Die vollständige B1–C-Geräteabnahme bleibt vor produktiver Freigabe erforderlich. Keine zusätzlichen Simulationen oder ungefragten Geräte-/HA-Eingriffe.

Quellbefund Code 61: `MqttModule.kt` enthält `speakText`, `playAudio`, `stopAudio` und `playBeep`; `KioskMqttClient.kt` bildet `tts`, `audio_play`, `audio_stop`, `audio_beep` ab. `HoerweltFeedback.kt` verwendet für lokale Warnungen eine Offline-Stimme, Audio-Fokus und TTS-Callbacks. Die Legacy-Audio-URL-Funktion unterstützt Loop und hat in `playAudio` keine sichtbare B3/B4-Policy-Abfrage; sichere Budgetanbindung sämtlicher Audio-Eingänge sowie begrenzte, autorisierte Elterndurchsage, Fokus/Resume und Status sind Gegenstand von E. Keine praktische E-Prüfung in dieser Runde.

E zuerst als sicherer Durchsagepfad mit gerätebezogenen Befehlen, Text/Assist-STT, lokalem TTS, Status und Audio-Koordination; gewöhnliche Audio-URL-Wiedergabe nur mit wirksamer Budgetdurchsetzung. Music Assistant/Sendspin optional, keine zusätzliche Infrastruktur als Pflicht. HW-022/T26 bleiben offen, aber vorerst kein Entwicklungsauftrag. Versionsangaben der Roadmap sind Zielbezeichnungen, tatsächliche Builds siehe Projektstatus.


## E · Teststand Code 62

Phase E ist implementiert. Signierter ARM64-Testbuild und automatisierte Prüfungen bestanden. Für die praktische Freigabe [T27 mit beiden A15 und isoliertem HA](docs/hoerwelt-e-geraeteabnahme.md) durchführen. HW-022 bleibt zurückgestellt. Familienanrufe, Kalenderhinweise und Prioritäten zwischen diesen Quellen in F gesondert integrieren.

### F1 · Microsoft Teams

Code 65 stellt die Telefon-Kachel und den beaufsichtigten Teams-Pilot bereit. Die Abnahme auf Hörwelt 1 hat Vorrang. Selbstständiger Betrieb bleibt von der Geräte- und Sicherheitsprüfung abhängig. [F1-Dokumentation](docs/hoerwelt-f1-teams.md)

### H1 · Integrationsstand

Lokale Wochenbudgets, bestätigte Elternaufträge und das HA-Testpaket sind implementiert. Die Geräteabnahme erfolgt mit A15 zuerst und anschließend dem zweiten Gerät. F1, temporäre Spezialprofile unterhalb einer Tagesgrenze sowie privilegierte Sprachsteuerung bleiben Gegenstand separater Abnahme oder Erweiterung. [H1-Matrix](docs/hoerwelt-h1-elternzentrale.md)
