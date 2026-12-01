# Roadmap / Arbeitspakete
Phasen sind vorgeschlagene Release-Gates, keine zugesagten Termine. Kleine Commits im bestehenden Branch; Abhängigkeiten prüfen. Nicht alle Ziele in einen ungetesteten Build packen. Kein Gerätetest als bestanden voraussetzen.

| Phase / Ziel | Arbeitspakete in Reihenfolge | Gate |
|---|---|---|
| A / V0.5 Baseline | A1 Repo/HEAD, Änderungen/Build/Signatur, bestehende Doku prüfen. A2 Konsolidierte Dokumentation übernehmen. A3 offene Tests und Regressionen identifizieren, alten MQTT-Eintrag nur analysieren. | Dokumentationscommit, klare Ausgangsbasis, nächste IDs; kein unnötiger APK-Build. |
| B / V0.6 | B1 HW-013a Kiosk-Lücke + WLAN erhalten: Optionen/Prototyp, reale Testanleitung. B2 HW-012/023 Mehrgeräteidentität/Namen, Discovery/Migration/ACL. B3 HW-010 App öffnen, HW-008 aktive globale Steuerung, HW-009 HA-Integrationsweg. B4 HW-003–007 Bonus/Blockgrund/Limit-Randfälle, offene Fehler. B5 HW-002/011/014/015 Labels/Regressionen. | Gezielt automatisiert testen, signierter Build, T16–24 soweit möglich; reale offene Tests dokumentieren. Sicherheitslücke darf nicht als gelöst gelten ohne Praxisnachweis. |
| C / V0.7 | C1 HW-024 UI-Konzept mit echten Icons und mehreren Seiten; Layout/Theme-Speicher pro Gerät. C2 Uhr/Datum, Kamera/Kalender/Galerie, Weiterhören und Sperrzustände. C3 HW-016/017 Elternmodus/Diagnose, HW-018 Konfigurationsbackup. | UI-Prototyp und Testbuild; T25, Kiosk-/Update-Regression. Keine unnötige Neuentwicklung des Players. |
| D / V0.8 | D1 HW-022 Minimalnachweis: gemeinsamer Ordner, Voice erkennt Datei; ggf. Syncthing-Prototyp. D2 gezielter gesicherter Transfer, Job-Status, Retry/Hash/Platz. D3 HA-Bibliotheks-UI, Auswahl/Entfernen, optional Sync. | T26 mit realer Datei, Mehrkapitelordner, Offline und 2 Zielen. Keine neue App als endgültige Pflicht. |
| E / V0.9a | E1 HW-025 vorhandene TTS/Audio-Befehle testen. E2 sichere Durchsagen, Audio-Fokus, Resume, Limit-Klassifikation. E3 HA-Mikrofon/Assist-STT und Auswahl 1/2/beide. E4 geeignete HA-/Music-Assistant-Anbindung prüfen. | T27, kein Bypass gewöhnlicher Medienlimits. Audiofunktion darf bei ausreichender Stabilität bereits in B vorgezogen werden. |
| F / V0.9b | F1 HW-026 Machbarkeit SIP/WebRTC/Server und Android-Hintergrund. F2 lokaler Anruf-Prototyp, Kontaktfreigabe. F3 Klingeln/Display aus/Fokus/Ruhezeit, optionale Walkie-Talkie/Sprachnachrichten nach Aufwand. | T28 auf beiden Geräten, Datenschutz/Sicherheit; dokumentierte Entscheidung bei Blocker. |
| G / V1.0 | Vollständige Abnahme aller verbindlichen IDs, insbesondere Offline, Zeitpläne (Nutzer hatte zurückgestellt), Tageswechsel, Mehrgerätebetrieb, Updates, Kindersicherheit und Gerätesicherheit. Doku/Installations- und Wiederherstellungshilfe. | Keine bekannten kritischen Fehler, alle verbindlichen Anforderungen nachweislich geprüft; verbleibende optionale Ideen transparent ausweisen. |

## Einstieg in B1

1. Am GitHub-Stand aus dem [Checkpoint](PROJEKTSTATUS.md) in `MainActivity.kt`, `KioskModule.kt`, `BootLockActivity.kt`, `AppLauncherModule.kt` und dem Manifest nachvollziehen, welche Lock-Task-Features im Kindermodus beim regulären Start, App-Wechsel und Boot gesetzt werden.
2. Prüfen, ob sich auf dem Galaxy A15 die System-Einstellungen mit Device-Owner-/Lock-Task-Regeln abgrenzen lassen, während die native Benachrichtigungsleiste samt WLAN-Schalter bedienbar bleibt. Bestehende Schnellfunktionen in `OverlayService.kt` und `WifiControlModule.kt` als mögliche Grundlage einer Ersatzbedienung erfassen. Accessibility als Ergänzung bewerten.
3. Reproduzierbaren T15-/T23-Test für Zahnrad, Long-Press, indirekte Settings-Aufrufe, WLAN, Benachrichtigungen, PIN und Neustart festlegen. Danach genau eine Variante als kleinen Prototyp umsetzen. Falls die native Leiste diese Kombination nicht erlaubt, die gleichwertige Ersatzbedienung vor ihrer Einführung abstimmen. Geräteschutz erst nach dem praktischen Gate als bestanden führen.

## Arbeitsstrategie für kurze Work-Läufe
Pro Lauf: Status lesen → ein zusammenhängendes Arbeitspaket wählen → relevante Codepfade prüfen → implementieren → gezielte Tests → Diff prüfen → Commit + Status aktualisieren. Bei CI oder Geräteabhängigkeit nicht blind weiter refactoren. Unabhängige Arbeiten dürfen fortgesetzt werden; Sicherheits-/Signatur-/Zugangsblocker nicht umgehen. Erst am sinnvollen Release-Gate signierten Build erstellen. Nutzer nicht mit wiederholten Vollberichten belasten.

## Offene Nutzerentscheidungen / Voraussetzungen
- Zweites Samsung für Abnahme bereitstellen; nicht für Implementierung der meisten Features nötig.
- Tatsächlicher Voice-Ordner, HA-Medienpfad, Netzwerkzugang und Broker-Rechte bei D/E prüfen; keine Credentials in Chat oder Git.
- Falls native Schnellleiste nicht sicher absicherbar, gleichwertige eigene Schnellfunktionen als Alternative mit Nutzer abstimmen.
- Konkrete UI-Farbwahl/Layout erst mit kleinem Entwurf, nicht vor technischen Grundlagen erzwingen.
- Lokaler Telefonieserver/HA-Integration erst nach Architekturvergleich; keine Infrastruktur ungefragt installieren.
