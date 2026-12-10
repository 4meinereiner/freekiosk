# H1 · Elternzentrale installieren

Voraussetzungen sind Hörwelt Code 66 für die H1-Regeln, eine Home-Assistant-Testinstanz mit MQTT und je Gerät eine bestehende Hörwelt-Mediaplayer-Entität. Durchsagen benötigen den Phase-E-Adapter ab 0.2.0 mit vorhandener gerätespezifischer Kopplung. Der Generator benötigt Python ab 3.9 und keine weiteren Bibliotheken. Das Dashboard verwendet native HA-Karten.

1. Kopiere devices.example.json nach devices.json. Trage für jedes Gerät den MQTT-Präfix aus seiner Hörwelt-Diagnose und die genaue media_player-Entitäts-ID aus HA ein. Halte die Reihenfolge stabil. Liste pro Gerät die von Eltern eingerichteten Apps mit Paket und Anzeigename. Der Eintrag schaltet keine App auf dem Gerät frei.
2. Erzeuge die Dateien mit folgendem Befehl aus der Repository-Wurzel.

~~~sh
python3 home_assistant/h1/generate.py devices.json h1-output
~~~

3. Lege hoerwelt_h1_package.yaml unter /config/packages und hoerwelt_h1_dashboard.yaml unter /config ab. Beide Dateien verwenden JSON-Syntax für YAML-kompatible Daten. Die optionale Assist-Datei kommt nach /config/custom_sentences/de/hoerwelt_h1.yaml.
4. Ergänze die beiden Abschnitte in der bestehenden configuration.yaml. Bereits vorhandene homeassistant- und lovelace-Blöcke zusammenführen.

~~~yaml
homeassistant:
  packages: !include_dir_named packages
lovelace:
  dashboards:
    hoerwelt-eltern:
      mode: yaml
      title: Hörwelt
      icon: mdi:headphones
      show_in_sidebar: true
      require_admin: true
      filename: hoerwelt_h1_dashboard.yaml
~~~

5. Prüfe die Konfiguration in HA und starte die Testinstanz neu. Stelle sicher, dass alle sensor.h1_* IDs unverändert erstellt wurden. Namenskollisionen vor Nutzung beheben. Das Dashboard zeigt d1 und d2 entsprechend der Reihenfolge in devices.json. Automatische Hörzeit-Durchsagen werden nur ausgelöst, wenn die native Hörzeit-Sprachausgabe nachweislich ausgeschaltet ist. Alle HA-Ereignisse sind zunächst deaktiviert.
6. Prüfe vor Freigabe den Broker. Je Hörwelt-Konto nur Zugriff unter dem eigenen Präfix geben. Das Eltern-HA-Konto benötigt Lesezugriff auf Zustände, Verfügbarkeit, policy_result, announcement/status sowie Schreibzugriff auf die nötigen set-Untertopics. Weiterhin bestehende Discovery- und Adapter-Rechte prüfen. Für H1-Regelbefehle und Durchsagen ist Retain deaktiviert. Hinterlege weder Kopplungsdaten noch Zugangsdaten in den Dashboard-Dateien.
7. Keine HA-Zugangsdaten mit Schreibrechten auf Kindergeräten verwenden. require_admin begrenzt den Dashboard-Zugriff. Die Berechtigung für Serviceaufrufe und MQTT muss zusätzlich am jeweiligen Zugang abgesichert werden. Gemeinsames Assist erhält ausschließlich die festen deutschen Restzeit- und Pause-Sätze. Keine Administrator-Skripte oder generischen Geräte-/MQTT-Aktionen an gemeinsam verwendete Sprachassistenten exponieren.

## Bedienung

Die Formularwerte sind Entwürfe. Der jeweilige Gerätebereich zeigt seinen bestätigten Stand. Für eine gemeinsame Änderung beide als Empfänger wählen. Das System sendet zwei unabhängige Aufträge und meldet Ablehnungen separat. Den gewählten Formularwert bis zur zweiten Rückmeldung stehen lassen. Maßgeblich sind der Geräteabgleich und die Anzeige des zugehörigen Regelauftrags. Bei Timeout vor einer erneuten Freigabe den Iststand prüfen.

Unter Wochenplanung einen Quellplan laden, Änderungen vornehmen und speichern. 1 ist Montag und 7 Sonntag. Leere Listen als off eingeben. Ein Fenster über Mitternacht aufteilen. Grenzen, manuelle Sperren und noch wirksame Regeln der anderen Kategorie bzw. App bleiben getrennt. Für einen Ausnahmezeitraum das Enddatum inklusive eingeben. Die Ausnahme kann für heute gesetzt oder mit off beendet werden.

Unter Sprache und Durchsagen Empfänger, Text, Pegel und Signalton einstellen. Schnelltexte können überschrieben werden. Der Status hängt am jeweiligen Mediaplayer. Stopp erteilt einen neuen signierten Abbruchauftrag. Die dokumentierte Phase-E-Koordination entscheidet vor Ort über Audiofokus und Wiederaufnahme.

Verbrauchsmetriken starten mit H1. HA kann einen während einer MQTT-Lücke aufgelaufenen Zuwachs erst nach der Rückkehr sehen. Bei einem Kalenderwechsel während der Lücke ist eine genaue nachträgliche Zuordnung zu den einzelnen HA-Statistikperioden offen. Der native Tageswert bleibt die Referenz für Regeln.

Belege für die Konfigurationsschnittstellen stehen in der [HA-Dashboard-Dokumentation](https://www.home-assistant.io/dashboards/dashboards/), [MQTT-Sensor-Dokumentation](https://www.home-assistant.io/integrations/sensor.mqtt/), [Utility-Meter-Dokumentation](https://www.home-assistant.io/integrations/utility_meter/) und den [HA-Unterlagen zu eigenen Sätzen](https://www.home-assistant.io/voice_control/custom_sentences_yaml/).
