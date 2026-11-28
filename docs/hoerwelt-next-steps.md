# Hörwelt – nächste Schritte auf Home Assistant

Stand: V0.2.1 ist erfolgreich gebaut, Discovery-Korrektur noch nicht am Samsung verifiziert. Bestehende Android-Builds werden durch diesen Branch nicht geändert.

## Vorbereitungen ohne Samsung

1. Importiere die Vorlagen unter homeassistant/blueprints (über Einstellungen > Automationen & Szenen > Blueprints). Import allein aktiviert keine Automation.
2. Lege bei Bedarf einen Wochenplan-Helfer an (Einstellungen > Geräte & Dienste > Helfer). Zeitblöcke sind **Sperrzeiten**, nicht Freigabezeiten. Zeiten und Wochentage sind frei wählbar.
3. Erst wenn das separate App-Gerät verfügbar ist, erstelle eine Automation aus der Wochenplan-Vorlage und wähle dessen Wiedergabesperre-Schalter. Der Wochenplan besitzt dann den Schalter; manuelle Änderungen werden nach spätestens einer Minute korrigiert, wenn HA und MQTT verfügbar sind. Ein Tageslimit ist davon unabhängig. Für manuelle Freigaben die Automation deaktivieren und den Schalter gezielt einstellen.
4. Erstelle aus der Skript-Vorlage pro gewünschter App einen Einschlaftimer. Die Pause-Taste muss vom jeweiligen App-Gerät stammen, nicht vom allgemeinen hoerwelt-v02-Gerät. Der Timer pausiert einmalig und sperrt nicht; HA-Neustarts können ihn abbrechen.

## Samsung-Test für V0.2.1

Wichtig: V0.2.1 verwendet dieselbe Paketkennung wie V0.2 (com.freekiosk.hoerwelt.v02), aber einen neu erzeugten Testsignaturschlüssel. Eine Installation als Update kann deshalb nicht funktionieren. Nur die alte V0.2-Testapp nach Sicherung der Einstellungen und bewusstem Verzicht auf deren lokale Test-Hörzeitdaten entfernen, nicht die Original-App com.freekiosk oder V0.1. MQTT und Benachrichtigungszugriff neu einrichten. Das neue Android-ID-/HA-Gerät kann sich von der vorherigen Testversion unterscheiden.

| Test | Erwartung |
|---|---|
| Voice starten | Eigenes Gerät Voice (Hörwelt) mit 17 Entitäten |
| MQTT auf freekiosk-test/hoerwelt-v02/media/app/de.ph1b.audiobook/state | State, Titel, Kapitelposition, Tageshörzeit, permission=true |
| Discovery auf homeassistant/# | Gültiger node_id ohne Punkte; JSON mit App-Gerät |
| Pause 30 Sekunden | Hörzeitzähler bleibt bis auf Abtasttoleranz stehen |
| Seek | Positionssprung ändert Hörzeitzähler nicht sprunghaft |
| Pocket Casts starten | Separates Gerät, falls aktive Android-Mediensitzung vorhanden |
| Voice-Limit testweise auf 1 Minute | Sobald die Tageshörzeit >= 60 s, Pause/Stop; ggf. sofort, wenn schon erreicht |
| Wieder Play am Samsung | Monitor versucht erneut zu pausieren, keine harte Sperre |
| Limit wieder auf 0 und Sperrschalter aus | Wiedergabe manuell möglich, kein automatisches Resume |
| Bildschirm aus, 30 min warten | Empfang, Hörzeiterfassung und Befehle erneut prüfen |
| Broker trennen und wieder verbinden | Lokale Regeln solange Prozess und Berechtigung aktiv; HA erneute Statusübermittlung |
| Benachrichtigungszugriff entziehen | Medienüberwachung nicht verfügbar; keine verlässliche Sperre |

## Nächste Android-Entwicklung (separater Schritt)

- Pro physischem Gerät eine eindeutige, konfigurierbare MQTT-Identität (Testpräfix momentan fest).
- Native lokale Wochenpläne mit eigener Sperrursache, getrennt von manueller Sperre und Tageslimit; HA-Synchronisierung mit Rückmeldung. Offline-Durchsetzung nur solange Prozess und Berechtigungen verfügbar.
- Verbesserte Verfügbarkeits-/Berechtigungssignale, Wiederanlauf, begrenztes Event-Debouncing und Messlücken sichtbar machen.
- Geräte- und App-Funktionen anhand realer Tests prüfen; keine Steuerung nicht verfügbarer Sessions vortäuschen.
- Gemeinsames Zeitbudget pro Gerät optional, getrennt von den einzelnen App-Limits.
- Stabile private Release-Signatur für Updates und endgültige Zusammenführung mit FreeKiosk; Device Owner erst nach separater Migrationsprüfung.
- Eltern-Dashboard und optional native media_player-Entitäten nach Prüfung der HA-Version und unterstützten Integrationen.

Die beiden Vorlagen sind Entwicklungsstand, noch nicht in der konkreten HA-Instanz importiert/getestet. Sie enthalten keine festgelegten Kinderzeiten, Zugangsdaten, Geräte-IDs oder Änderungen der bestehenden HA-Konfiguration.
