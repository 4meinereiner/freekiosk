# Hörwelt H1.1 · Einrichtung und Testprotokoll

H1.1 erscheint als [Hörwelt-Integration v0.3.1](https://github.com/4meinereiner/hoerwelt-ha/releases/tag/v0.3.1) im vorhandenen Auslieferungsrepository. Die [bebilderte Kurzanleitung](https://github.com/4meinereiner/hoerwelt-ha/blob/00e62738f5ceba5525f1d8ef59ea6fb11fb63b65/README.md) beschreibt den Marketplace und den einmaligen Dashboard-Import. Android H1 bleibt auf Code 66.

## Installationspfad

Marketplace-Update für vorhandene Adapter oder Repository-Link in den Marketplace eintragen. Im HA-Konfigurationsdialog je Gerät die vorhandene MQTT-Zuordnung auswählen. Das Gerät behält seine MQTT-ID und die bestehende Mediaplayer-Entität. Die neun Ansichten werden aus den tatsächlichen Entity-IDs erzeugt, einmalig in den nativen Rohkonfigurationseditor eingefügt und danach von HA gespeichert. Ein H1.1-Update verändert keine gespeicherten Dashboard-Anpassungen.

## Automatisierte Abnahme

[GitHub Actions](https://github.com/4meinereiner/hoerwelt-ha/actions/runs/48662957241) prüfte die Integration in offiziellen Core-Containern `2026.11.0` und `2026.12.0`. Beide Jobs waren erfolgreich. MQTT wurde durch zwei simulierte Geräteseiten ersetzt.

| Prüfung | Ergebnis |
|---|---|
| Erste Einrichtung über echten HA-Konfigurationsdialog mit MQTT-Discovery und Gerätezuordnung | Bestanden |
| Dashboardexport mit neun Ansichten und den tatsächlichen Player-IDs | Bestanden |
| Unberechtigte Dashboardabfrage, Entwurf, Regeländerung und Durchsage | Abgewiesen wie erwartet |
| Zusatzzeitauftrag für zwei unterschiedliche MQTT-Präfixe, mit Revision und Bestätigung | Bestanden |
| Schlüsseloption und signiertes, gerätespezifisches Phase-E-Telegramm | Bestanden |
| Neuladen nach Änderung, stabile Player-ID und Erhalt des importierten Schnelltexts | Bestanden |
| HA-Konfigurationseintrag entfernen, ohne Regeln auf Android zu schreiben | Bestanden |

## Praktische Abnahme

Marketplace-Installation einschließlich Import im Browser und echte Ende-zu-Ende-Steuerung der beiden Samsung-Geräte stehen aus. Die Integration kann nur Apps erkennen, deren Regelzustand Android in MQTT veröffentlicht. Zusatzzeit und Wochenpläne bleiben Android-Regeln. Die strikte Administratorgrenze gilt für die H1.1-Verwaltung. Schreibrechte vorhandener MQTT-Entitäten werden separat in HA vergeben. Team-Freigaben werden ausschließlich vor Ort per PIN erteilt.

Alte manuelle H1-Verwaltungsautomationen nach Sicherung abschalten. Die Recorder-Daten bleiben erhalten. H1.1 übernimmt keine Alt-Statistik auf neue Sensoren. Optionale bisherige Assist-Sätze benötigen gegebenenfalls eine neue Zuordnung zu den Sensoren. Eigene legacy YAML-Automationen für Durchsagen ohne Benutzerkontext können die neuen geschützten Ansagedienste nicht direkt aufrufen. Dafür stehen die eingebauten automatischen Ansagen zur Verfügung.
