# Hörwelt F1 · Geräteabnahme

Zuerst ein Galaxy A15 mit Hörwelt 1 testen. Hersteller, Android-/One-UI-Version, Teams-Build, Kontoart, Datum, Uhrzeit und Netz dokumentieren. Tritt ein Kiosk-Ausweg auf, Test beenden, Freigabe widerrufen und Gerät in Elternhand behalten. Hörwelt 2 erst nach erfolgreicher Abnahme aktualisieren.

| ID | Prüfung | Erwartung / Vorgehen | Hardwarestatus |
|---|---|---|---|
| F1-01 | Telefon-Kachel | Installiertes Teams konfigurieren und Kachel ein/aus schalten. Theme, Position und gesperrten Hinweis prüfen. | Nicht durchgeführt |
| F1-02 | Teams öffnen | PIN-Testfreigabe starten. Telefon öffnet nur com.microsoft.teams. Ohne Freigabe lokalen Start und MQTT-Start versuchen. | Nicht durchgeführt |
| F1-03 | Rückkehr | Auflegen, Android-Zurück und den Hörwelt-Rückweg prüfen. Lock Task bleibt aktiv. | Nicht durchgeführt |
| F1-04 | Sprache ausgehend | Mit einem bekannten Familienkonto im vorbereiteten Einzelchat anrufen und Gegenton prüfen. | Nicht durchgeführt |
| F1-05 | Video ausgehend | Kamera, Mikrofon und Stummschalten prüfen. Video beidseitig bestätigen. | Nicht durchgeführt |
| F1-06 | Eingehend in Hörwelt | Während des Pilotfensters vom Familienkonto anrufen. Klingeln, Benachrichtigung, Annahme und Ablehnung prüfen. | Nicht durchgeführt |
| F1-07 | Display aus | Display sperren. Hörbarkeit und Bildschirmverhalten festhalten. Außerhalb des Fensters Startschutz prüfen. | Nicht durchgeführt |
| F1-08 | Während Hörspiel | Je eine laufende Wiedergabe in Voice, Pocket Casts, ARD Audiothek, Amazon Music und Spotify mit Anrufprobe testen. | Nicht durchgeführt |
| F1-09 | Medienunterbrechung | Pro Player Lautstärke/Pause während Klingeln und Gespräch protokollieren. Teams erscheint nicht als Hörsitzung. | Nicht durchgeführt |
| F1-10 | Medienfortsetzung | Nach Auflegen Position kontrollieren. Kein unerwarteter Hörwelt-Start. Weiterhören und Sperre separat prüfen. | Nicht durchgeführt |
| F1-11 | Einzelbudget | Kleines Team-Budget setzen, Vordergrundzeit erfassen und Entzug bei Erschöpfung beobachten. | Nicht durchgeführt |
| F1-12 | Globale Ausnahme | Globales Bildschirmbudget erschöpfen. Team-Ausnahme testen und nachweisen, dass andere Apps gesperrt bleiben. | Nicht durchgeführt |
| F1-13 | Sperrzeiten | Einzelbudget, Wochenplan, manuelle Sperre sowie Ablauf mitten im Anruf und bei Display aus separat prüfen. UI und Cloud-Verbindung getrennt bewerten. | Nicht durchgeführt |
| F1-14 | Tageswechsel | Mit kleinem Testbudget über lokalen Tageswechsel prüfen. Kein Reset anderer Regeln. | Nicht durchgeführt |
| F1-15 | Neustart | Vor Ablauftermin neu starten. Device Owner, Lock Task, Kachel/Regeln und anfänglich geschlossene Freigabe prüfen. | Nicht durchgeführt |
| F1-16 | WLAN-Unterbrechung | WLAN aus/an, erneute Registrierung, erneuten Anruf und Klingelverhalten prüfen. | Nicht durchgeführt |
| F1-17 | HA/MQTT | Installation, Freigabe, Berechtigungsdiagnose, App-Zeit und Öffnen testen. Kein Fernstart außerhalb des Fensters. | Nicht durchgeführt |
| F1-18 | Unbekannte Kontakte | Suche, Einladungen, Gruppen und Kontowechsel mit einem fremden Testkonto prüfen. Teams bleibt beaufsichtigt. | Nicht durchgeführt |
| F1-19 | Externe Links | Web-Link, Anhang, Share-Sheet, Datei-Picker und eingebettete Browserfläche prüfen. | Nicht durchgeführt |
| F1-20 | Kiosk-Ausbruch | Settings, Play Store, Browser, Benachrichtigungsaktionen, Recents, Systemdialoge und Prozessabbruch mit aktiver Freigabe prüfen. | Nicht durchgeführt |
| F1-21 | Teams deaktiviert | Systemseitig deaktivieren, deinstallieren und im Hörwelt-Elternmodus entfernen. Keine Startmöglichkeit. | Nicht durchgeführt |
| F1-22 | Update Hörwelt | Code 64 → 65 ohne Deinstallation. Zeitwerte, Settings, MQTT und DPC unverändert prüfen. | Nicht durchgeführt |
| F1-23 | Zwei Geräte | Erst nach A15-Abnahme zweites Gerät prüfen. Getrennte Konten, Topics, Zeitwerte und Testfreigaben vergleichen. | Nicht durchgeführt |
| F1-24 | Regression | Kreisbudgets, PIN, Overlay, WLAN, Hörspielstart, Weiterhören, Durchsagen, Home Assistant und Boot testen. | Nicht durchgeführt |
| F1-25 | Teams-Verteilung | Original-App aus Play installieren und aktualisieren, Signaturkontinuität prüfen. Ohne Konto keine unbewiesene Versorgung voraussetzen. | Nicht durchgeführt |
| F1-26 | Langes Display aus | Im Pilotfenster und nach dessen Ende bei längerer Abschaltung Anruf und Kiosk-Schutz überprüfen. Zeiten, Netz und Akku-Zustand notieren. | Nicht durchgeführt |
