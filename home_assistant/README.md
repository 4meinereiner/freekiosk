# Hörwelt-Mediaplayer für eine Home-Assistant-Testinstanz

Den Ordner `custom_components/hoerwelt` in das Konfigurationsverzeichnis einer isolierten HA-Instanz kopieren, neu starten und „Hörwelt MQTT media player“ hinzufügen. Für jedes Gerät das vollständige Präfix aus der Hörwelt-Diagnose eintragen, etwa `freekiosk/hoerwelt-0123456789abcdef_hw03`. HA nutzt seine vorhandene MQTT-Integration. Der Adapter erwartet je Gerät `availability`, `state` und `media/player/state`. Ein Spieler pro Geräte-ID. Die bestehende MQTT-Gerätezuordnung vor produktiver Freigabe am HA-Geräteregister prüfen.

Das App-Öffnen bleibt eine separate MQTT-Discovery-Taste. `media_result` meldet, ob Android den Auftrag abgegeben hat. Der bestätigte beobachtete Zustand folgt im nächsten Snapshot. MediaSession-Rechte, App-Freigabe und Hörregeln werden auf dem Android-Gerät geprüft. Keine retained Befehle verwenden. Der Broker muss gerätegetrennte Zugriffsrechte erzwingen.

`python -m unittest discover -s home_assistant/tests` prüft den Datenvertrag ohne HA. Die Einbindung und der Betrieb in echtem HA gehören zur Testabnahme.
