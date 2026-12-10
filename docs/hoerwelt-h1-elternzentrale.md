# H1 · Elternzentrale und Geräteabnahme

Ausgangsstand ist der F1-Dokumentationscheckpoint e988e4e für Code 65. Die praktische F1-Sicherheitsprüfung steht aus. H1 führt die Android-Version als Code 66 fort. Das Dashboard wird in einer eigenen HA-Testinstanz abgenommen.

## Funktionsmatrix

| Funktion | MQTT je Gerätepräfix | Lesen | Schreiben | Istwert / Bestätigung | HA-Typ | Offene Grenze | Sicherheit |
|---|---|---|---|---|---|---|---|
| Online und MQTT | availability | Ja | — | Online/LWT | Sensor | Broker-Ausfall in der Praxis prüfen | Getrennte Konten und ACL |
| Akku, Ladezustand, WLAN, Display, App-Version | state | Ja | — | Gemeldeter Gerätezustand | MQTT-Sensor | Alter retained Werte bis zum nächsten Live-Stand prüfen | Im Dashboard keine SSID oder IP |
| Helligkeit und Medienpegel | state, set/brightness, set/volume | Ja | Ja | Tatsächlicher Wert in state | MQTT-Sensor und Skript | Android-Schrittweite kann abweichen | Keine Systemoberfläche öffnen |
| Display-Aktionen, WLAN-Schalten, Neustart, Kamera und Bilder | Bestehende Wartungs- und Gerätebefehle | Teilweise | Teilweise | Abhängig von Aktion | Bestehende Discovery | H1 blendet potenziell unterbrechende oder private Wartungsaktionen aus | Kein Fernabschalten des eigenen Verbindungswegs |
| Device Owner, Lock Task, Bedienungshilfe, Medienrecht, Live-Abgleich | media/device/state, media/screen/state | Ja | — | Live-Snapshot | MQTT-Sensor | Gerätebeobachtung erforderlich | Kein Remote-Freischalten |
| Standardlimit, Restzeit, heutiger Verbrauch, Wochen- und App-Limits | media/device/state, media/screen/state, media/app/Paket/state | Ja | Über set/policy | Revision, kalendertagbezogener Istwert, policy_result | Sensor, HA-Eingabe und Skript | Lokale Regeln maßgeblich | Endlicher App-Rahmen unabhängig von global 0 |
| Hauptschalter, Sperren, Kategorie | Dieselben Zustände und set/policy | Ja | Ja | policy_result mit beobachtetem Regelstand | Sensor und Skript | App-Freigabe/Installation bleibt lokal | Teams-Pilot bleibt lokal, Hörzeit für Teams unzulässig |
| Zusatzzeit | set/policy, bonus_add | Ja | Additiv | policy_result, grant_seconds, kumulative Zusatzminuten | Skript und Zähler | Bei Konflikt aktuellen Stand laden und bewusst neu senden | Unbegrenzte Budgets lehnen additive Freigabe ab |
| Wochenfenster, Kopieren, Ferien/Reise | set/policy, week_profile und travel_until | Ja | Ja | Atomare Revision pro Bereich | HA-Formular und Sensor | Ausnahme endet am lokalen Tageswechsel, keine Uhrzeitprofile | Reiseausnahme setzt keine manuelle Sperre oder andere App-Regel außer Kraft |
| Laufende Medien, Titel, Transport, Position, Lautstärke | media/player/state, set/player, set/volume | Ja | Nach Medienfunktion | Native bestätigte MediaSession | Bestehender MediaPlayer | App- und Sessionabhängigkeit | B2/B3/B4 entscheiden vor Ort |
| App öffnen | set/app/Paket/open, media_result | Ja | Ja | B2-Laufzeitstatus | Taste/Skript | App-Liste für Dashboard je Gerät konfiguriert | Nur bestehender nativer Startpfad, Teams in H1 ohne Starttaste |
| Durchsage und Stopp | set/announcement/speak und stop, announcement/status | Ja | Ja | sent, received, started, completed, cancelled, failed | MediaPlayer-Aktion und Skript | App entscheidet über Fokus, Pausieren und Wiederaufnahme | Bestehende Phase-E-Signatur |
| Automatische Durchsagen | Live-Snapshots und bestehender E-Auftrag | Ja | Konfiguration in HA | Übergang und lokales Tagesdatum, höchstens einmal je Ereignistyp und Gerät/Tag | Automation, Helfer | Nur bei HA-Verbindung. Ereignisse mit nativer Ansage abstimmen. | Standardmäßig aus |
| Teams-Pilot | family/teams/state | Ja | — | Installation, Vorbereitung, Pilot, Rechte und Ausnahme | Sensor | Anrufstatus und sichere Erreichbarkeit offen | Keine Kontakt- oder Gesprächsdaten, PIN-Freigabe am Gerät |
| Nutzungsstatistik | Medienregel-Snapshots mit total_used_seconds und total_bonus_minutes | Ja | — | Zähler ab H1, native Tageswerte zusätzlich | Sensoren, Utility Meter | Lücken über Periodengrenzen nicht minutengenau zuordenbar | Recorder und HA-Zugang auf Eltern beschränken |
| Assist | Feste eigene deutsche Sätze | Restzeit | Pause | Verfügbarer Player bzw. aktueller Restzeitstand | Intent | Gemeinsames Mikrofon ohne personenbezogene Freigabeprüfung | Zusatzzeit und Entsperrung nur Elternzugang |

Bestehende Entitäts-IDs, Kommandotopics und Discovery bleiben erhalten. Die H1-spezifischen HA-Helfer sind getrennt von den existierenden MQTT-Discovery-Entitäten. Die Anwendung verwaltet ihre Regeln weiterhin offline. H1-Fernschreibvorgänge verwenden das bestehende gerätespezifische Präfix, einen frischen Auftrag mit Protokollversion, ID und erwarteter Revision. Die Android-App bestätigt erst nach erfolgreicher lokaler Speicherung. Abgewiesene Schreibvorgänge und fehlender ACK sind im HA-Status sichtbar. Ein MQTT-Duplikat mit einer schon verbrauchten Revision erhält einen Konflikt statt einer weiteren Zusatzzeit. Die bestehende Brücke nutzt das vorhandene App-Paket und greift das Kiosk- und Medienkonzept auf.

Der gemeinsam genutzte Assist-Pfad kennt nur Restzeit und Pause. Für Durchsage, App-Regeln, Gerätesperren, Lautstärke und Zusatzzeit gibt es Eltern-Dashboard-Skripte. Eine Sprachfreigabe dieser Verwaltungsaktionen erfordert einen separat nachgewiesenen elternkontrollierten Zugang. Pro Durchsage wählbare Modi für Ducking oder unveränderte Medienwiedergabe sind nicht Teil des bestehenden Phase-E-Befehls. Deshalb verwendet H1 das native Phase-E-Verhalten für alle Durchsagen.

## Praktisches Prüfprogramm

| Prüfung | Aufbau | Abnahme | Stand |
|---|---|---|---|
| H1-P01 | A15, Code 65 → 66 | Update ohne Deinstallation, Signatur, Device Owner, Accessibility, Lock Task, gespeicherte Freigaben, Zeiten, Designs und MQTT-ID erhalten | Offen |
| H1-P02 | A15 + isoliertes HA | Istwerte Tempowechsel, Lautstärke/Helligkeit und Verfügbarkeit, keine alten Daten als Live-Bestätigung | Offen |
| H1-P03 | A15 + isoliertes HA | Limit, 0 unbegrenzt, App-Rahmen wirksam, Zusatzzeit nach Ausschöpfung, identische QoS-Wiederholung nicht wirksam | Offen |
| H1-P04 | A15 offline | Wochentagsbudgets, mehrere Fenster, Kategorien, Sondertag, Neustart und Tages-/Wochenwechsel. Änderung eines Geräts überlebt HA-Ausfall. | Offen |
| H1-P05 | Beide + isoliertes HA | Einzel- und gemeinsame Steuerung. Unterschiedliche Ausgangswerte, unterschiedliche App-Listen, Kopieren von Tag und Plan. Kein Befehl für falsche ID. | Offen |
| H1-P06 | Beide + isoliertes HA | Gleichzeitiger lokaler und zentraler Edit, sichtbarer Konflikt, MQTT-/HA-Neustart und ACK-Verlust ohne Wiederholung der Aktion | Offen |
| H1-P07 | Beide + isoliertes HA | Durchsage senden, abbrechen, wiederholen, ein oder beide Ziele, Signalton, Lautstärke, laufendes Hörspiel und sichere Wiederaufnahme unter Sperre | Offen |
| H1-P08 | A15 + isoliertes HA | Automatische Warnungen einzeln einschalten. Durchsage bei definierter Flanke und keine Wiederholung nach HA-Neustart. Native Warnung getrennt prüfen. | Offen |
| H1-P09 | Isoliertes HA + gemeinsames Assist | Deutsch Restzeit und Pause. Fehlende Berechtigung für Zusatzzeit, Sperrfreigabe, Teams-Pilot und beliebige MQTT-Aktion. | Offen |
| H1-P10 | Beide + Recorder | Tages-, Wochen- und Monatsabgrenzung, Offline-Lücken, Neustart, App-spezifische Zähler, keine künstliche Null bei Ausfall | Offen |
| H1-P11 | A15 zuerst, zweites Gerät nach Freigabe | F1-Pilot weiterhin nur lokal und beaufsichtigt. B1–E-Gates und übrige F1-Tests nach bestehenden Prüflisten. | Offen |
| H1-P12 | Isoliertes HA | Konfiguration prüfen und Dashboard auf Desktop, Tablet, Smartphone mit tatsächlichen IDs laden. | Offen |

Automatisierte Vertragsprüfungen decken Generator, unterschiedliche Gerätepräfixe, Dashboard-Verweise, nicht-retained Steuerung, Statistikquellen und die Assist-Grenze ab. Native Unit-Tests ergänzen Wochentagsauswahl, Vererbung und Befehlsalter. Die laufende CI ist separat von der manuellen Abnahme zu bewerten.

[Installationsanleitung](../home_assistant/h1/README.md)
