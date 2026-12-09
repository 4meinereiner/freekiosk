# Hörwelt-Mediaplayer für eine Home-Assistant-Testinstanz

Den Ordner `custom_components/hoerwelt` in das Konfigurationsverzeichnis einer isolierten HA-Instanz kopieren, neu starten und „Hörwelt MQTT media player“ hinzufügen. Für jedes Gerät das vollständige Präfix aus der Hörwelt-Diagnose eintragen, etwa `freekiosk/hoerwelt-0123456789abcdef_hw03`. HA nutzt seine vorhandene MQTT-Integration. Der Adapter erwartet je Gerät `availability`, `state` und `media/player/state`. Ein Spieler pro Geräte-ID. Die bestehende MQTT-Gerätezuordnung vor produktiver Freigabe am HA-Geräteregister prüfen.

Das App-Öffnen bleibt eine separate MQTT-Discovery-Taste. `media_result` meldet, ob Android den Auftrag abgegeben hat. Der bestätigte beobachtete Zustand folgt im nächsten Snapshot. MediaSession-Rechte, App-Freigabe und Hörregeln werden auf dem Android-Gerät geprüft. Keine retained Befehle verwenden. Der Broker muss gerätegetrennte Zugriffsrechte erzwingen.

`python -m unittest discover -s home_assistant/tests` prüft den Datenvertrag ohne HA. Die Einbindung und der Betrieb in echtem HA gehören zur Testabnahme.

## Marketplace-Auslieferung

Der installierbare Adapter liegt in [4meinereiner/hoerwelt-ha](https://github.com/4meinereiner/hoerwelt-ha). Installationsquelle dort `main`; Entwicklungsquelle bleibt dieser Branch. Änderungen bewusst versionieren und aus geprüftem Quellstand übernehmen; automatischer Sync noch nicht eingerichtet. Erste Marketplace-/MQTT-Praxis ohne Samsung bestanden, siehe [HA-Testprotokoll](https://github.com/4meinereiner/hoerwelt-ha/blob/69c1d5a6b35448e5754043bd830914a76218f90a/TESTPROTOKOLL.md). Restliche Geräteabnahme mit realen A15.
