# Hörwelt F1 · Microsoft Teams im beaufsichtigten Testbetrieb

Ab Code 67 gelten die verschärfte Installationsprüfung und die getrennten Befunde aus [F1.1](hoerwelt-f11-teams.md).

Ausgangscheckpoint für Phase F: `c3f6790`. Geprüfter Entwicklungsstand vor F1: `6cc2562` auf `hoerwelt-instandsetzung`, Code 64. F1 führt Code 65, `2.0.0-hoerwelt.12-f1`, im unveränderten Paket `com.freekiosk.hoerwelt.v03` fort. HW-027 bleibt bis zur Geräte- und Sicherheitsabnahme offen.

## Machbarkeit und Grenzen

| Thema | Dokumentiert und für F1 relevant | Abnahme und F1-Grenze |
|---|---|---|
| Teams Free und Kinderkonten | Microsoft unterstützt Elternzustimmung und beschreibt eingeschränkte Profile für Minderjährige. Microsoft nennt Deutschland in seiner Liste für elterliche Kontoverwaltung bis 18. Persönliche Anrufe können aus Einzelchats per Audio oder Video gestartet werden. | Ein tatsächlich 9–10 Jahre altes, korrekt eingerichtetes Konto muss Anmeldung und Anrufe auf dem Zielgerät nachweisen. Verifikations- und Länderanforderungen bleiben verbindlich. |
| WLAN ohne SIM | Teams-zu-Teams verwendet eine Internetverbindung. WLAN mit Internet ist der geplante Transport. Die Teams-/Microsoft-Kontoanmeldung ist von Android-App-Bezug und Push abhängig. | Anrufe, Wiederanlauf und gegebenenfalls Konto-Verifikationscodes ohne SIM getrennt prüfen. Lokales WLAN ohne Internet reicht für diesen Cloud-Dienst nicht. |
| Installation und Updates | Offizieller Microsoft-Bezug auf Android über Google Play. Das Paket der Play-App ist `com.microsoft.teams`. | Kein belegter offizieller, gepflegter Verbraucher-Installationspfad ohne Google-Konto. Pilot prüft den von Android gemeldeten Play-Installer als Herkunftshinweis. Das ist keine unabhängige Teams-Signaturprüfung. Ein von Eltern verwalteter Play-Zugang oder ein nachweislich geeigneter offizieller verwalteter Bezug ist Voraussetzung für den Zielbetrieb. |
| Kontaktbeschränkung | Auffindbarkeit für Minderjährige ist eingeschränkt. Microsoft dokumentiert elterliche Zustimmung, Blockieren und Kontakt-/Privatsphären-Einstellungen. | Eine erzwungene beidseitige Familien-Whitelist für Teams Free ist nicht belegt. Favoriten sind eine Bedienhilfe. Teams bleibt beaufsichtigt. F1 filtert keine Chats, Links, Bilder, Gruppen, Dateien oder Kontowechsel innerhalb von Teams. |
| Deep Links | Microsoft Teams Platform dokumentiert Anruf-Links mit Bestätigung und beschreibt Teilnehmer über Entra-UPNs. | Ausführung im Android-Personal-Client mit dem echten Kinderkonto ist unbewiesen. F1 öffnet nur die offizielle App. Eine spätere Kontaktkachel müsste ein verifiziertes Ziel und ein appgebundenes Routing verwenden. |
| Android und Samsung | Lock Task beschränkt Android-Aktivitäten auf freigegebene Pakete. Benachrichtigungsrecht, Kanal, Vollbild-Intent, Doze und Samsung-Hintergrundregeln sind getrennte Ebenen. | Die vorhandenen Lock-Task-Features bleiben erhalten. Hörwelt öffnet keine Benachrichtigungsaktion automatisch, fordert kein Vollbildrecht für Teams an und weckt das Display für Teams nicht. Klingeln, Annehmen und Rückkehr sind Hardwaretests. |
| Audio und Zeit | Teams und die Medien-Apps verhandeln Android-Audio-Fokus. Android liefert Hörwelt daraus kein verlässliches Teams-Anrufsignal. | F1 entfernt Teams aus Hörwelts Medienauswahl. Pausieren, Absenken und Verhalten der jeweiligen Player werden beobachtet. F1 führt kein automatisches Wiederanlaufen und keine Anrufdauer-Erkennung ein. Gegebenenfalls nach dem Anruf über „Weiterhören“ fortsetzen. |

Primärquellen: [Microsoft-Kinderprofile](https://support.microsoft.com/de-de/teams/free/settings/learn-about-your-profile-in-microsoft-teams-free), [Microsoft-Altersliste](https://support.microsoft.com/de-de/accounts-billing/manage/list-of-countries-or-regions-that-have-statutory-age-limits-for-children), [Elterliche Zustimmung](https://support.microsoft.com/de-de/family-safety/managing-parental-consent), [Teams-Anrufe](https://support.microsoft.com/de-de/teams/personal/meetings-calls/make-a-call-in-microsoft-teams-personal), [Microsoft-Download](https://support.microsoft.com/de-de/teams/platform/download-the-mobile-app-for-microsoft-teams), [offizieller Play-Eintrag](https://play.google.com/store/apps/details?id=com.microsoft.teams), [Systemanforderungen](https://support.microsoft.com/de-de/teams/free/get-started/system-requirements-for-microsoft-teams-free), [Deep Links](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/build-and-test/deep-link-workflow), [Lock Task](https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode), [Vollbild-Intents](https://developer.android.com/about/versions/14/behavior-changes-14#secure-fsi), [Doze](https://developer.android.com/training/monitoring-device-state/doze-standby), [Samsung-App-Hintergrundverwaltung](https://developer.samsung.com/mobile/app-management.html), [Benachrichtigungsrecht](https://developer.android.com/develop/ui/views/notifications/notification-permission), [Audio-Fokus](https://developer.android.com/media/optimize/audio-focus).

## Implementierung

1. Der Elternmodus richtet das Teams-Paket in der vorhandenen App-Liste ein. Anzeige der Telefon-Kachel und Einrichtung sind getrennt. Das Telefon-Symbol verwendet die Theme-Farben. Über „Design und Startseite“ lässt sich derselbe Paket-Eintrag im vorhandenen Raster verschieben.
2. Vorbereitung und Zeitregeln bleiben nach Neustart/Update erhalten. Eine Testfreigabe erfordert einen eingerichteten Eltern-PIN, einen lokal ausgelösten Vorgang, den Device Owner und bestätigten Lock Task. Der native Monitor prüft App-Einrichtung, Accessibility, individuelle Sperre, Tageslimit und Wochenfenster. Er kann Teams für höchstens 15 Minuten in die vorhandene Allowlist aufnehmen und diese Ausnahme einzeln entziehen. Hörwelt speichert keinen Freigabezeitpunkt dauerhaft. Beim Start des Monitors, nach Neustart oder Hörwelt-Update wird eine alte Ausnahme widerrufen. Android muss die tatsächliche Beendigung des fremden Tasks auf dem Gerät nachweisen.
3. Ohne ausdrückliche Ausnahme zählt Teams zur Bildschirmzeit. Als „Ausgenommen“ erfasst Hörwelt weiterhin bestätigte Vordergrundzeit für dieses Paket und berücksichtigt dessen Einzelbudget und Wochenplan. Sichtbare App-Zeit ist keine Gesprächszeit. Ein laufendes Gespräch bei Display aus oder im Hintergrund zählt über diese Beobachtung nicht als verifizierte Gesprächszeit. Zeit- oder Sperrende kann die Teams-Oberfläche schließen. Eine sofortige Trennung des Cloud-Gesprächs ist nicht nachgewiesen.
4. App-Start lokal oder aus dem vorhandenen MQTT-Startpfad erfordert eine laufende beaufsichtigte Freigabe. Teams bietet weder Hörbudget-Fallback noch Medienautomation. Hörwelt liest keine Benachrichtigungstexte, Adressbücher, Teilnehmer, Nachrichten, Dateien oder Teams-Kontodaten für diese Funktion aus.

**Sicherheitsgrenze:** Testfreigabe nur in Elternhand. Während der Freigabe kann Teams Funktionen im eigenen Paket anbieten, auch einen eingebetteten Linkbetrachter. Das Android-System entscheidet über die Sichtbarkeit von Notifications. Ein hörbarer Hinweis außerhalb der Freigabe kann nicht allein durch eine Lock-Task-Liste ausgeschlossen werden. Beendigung der Freigabe bei Doze, Prozessabbruch, nicht erreichbarem Monitor und externen Notification-Intents einzeln testen. Außerhalb des betreuten Versuchs die Teams-Kachel deaktivieren und bei Bedarf Teams-Benachrichtigungen in den Android-App-Einstellungen durch die Eltern abschalten.

## MQTT und Home Assistant

Alle Zustände nutzen das bestehende gerätebezogene MQTT-Präfix und die bisherige Availability. Die Familienzustände liegen unter `family/teams/state`. Mit der bestehenden Geräteidentität werden vier Binärsensoren und ein Diagnosesensor angeboten.

| Feld/Schnittstelle | Bedeutung |
|---|---|
| `teams_installed`, `teams_prepared`, `teams_supervised` | Installiert, im Elternmodus eingerichtet, aktuell für beaufsichtigten Betrieb in Lock Task erlaubt |
| `teams_screen_exempt` | Teams-Ausnahme vom globalen Bildschirmbudget, lesend |
| `teams_permissions` | Android-Berechtigungen für Mikrofon, Kamera und Benachrichtigung. Ein Android-Recht belegt keine registrierten Push-Dienste oder aktivierten Anrufkanäle. |
| `media/app/com.microsoft.teams/state` | Bestehende Gerätezuordnung und App-Nutzungsdaten für Vordergrundzeit, wirksame Restzeit und Kategorie. Teams-Metadaten bleiben außen vor. |
| `set/app/com.microsoft.teams/open` | Bestehender App-Startpfad, soweit MQTT-Steuerung erlaubt, bei interaktivem und ungesperrtem Display im aktiven Pilotfenster. |

Hörwelt stellt keine Entität für laufende/eingehende Anrufe und keinen MQTT-Schalter für die Elternfreigabe bereit. Spätere Kontaktkacheln, Kalender und alternative Kommunikationsanbieter können an die App-Verwaltung anschließen. Intercom bleibt HW-026.

## Einrichtung auf Hörwelt 1

1. In der Elternumgebung offizielle Microsoft Teams-App aus Google Play installieren. Prüfen, ob ein offizielles Teams-Update ohne Verlust der Kiosk-Konfiguration möglich ist. Keinen Browser oder Installer zur Kinderliste hinzufügen.
2. Mit dem echten Geburtsdatum je Kind ein separates persönliches Microsoft-Konto einrichten. Ein sorgeberechtigter Erwachsener erteilt die Microsoft-Zustimmung über sein eigenes Konto und behält die Wiederherstellung. Familienmitglieder nutzen ihre eigenen persönlichen Konten. Kontodaten und mögliche Sicherheitscodes bleiben bei den Eltern.
3. Teams das Kinderkonto zuordnen. Kontakte-Synchronisierung aus, bekannte Einzelchats vorbereiten, Einladungen im Elternbeisein annehmen und Familienchats als Favoriten markieren. Unerwartete Einladungen und Links prüfen. Die Anzeige von Kontaktdaten soweit möglich minimieren.
4. In den Android-App-Einstellungen Teams-Benachrichtigung und Anrufe aktivieren, sofern das Zielgerät einen passenden Kanal anbietet. Mikrofon beim Sprachtest, Kamera beim Videotest zulassen. Das Akku-/Hintergrundverhalten mit und ohne eine für Teams begründete Ausnahme vergleichen. Änderungen an System- und Kontoeinstellungen erfolgen durch die Eltern.
5. Hörwelt-Elternmodus → Familienkommunikation. Teams einrichten, Telefon-Kachel einschalten, Regel konfigurieren und beaufsichtigte Testfreigabe starten. Zur Hörwelt zurückkehren, „Telefon“ wählen und Anrufe aus dem vorbereiteten Teams-Chat tätigen. Für die Rückkehr vorhandenen Hörwelt-Rückweg im Kiosk prüfen. Die Hardware- und Sicherheitsabnahme auf Hörwelt 1 abschließen, bevor Hörwelt 2 aktualisiert wird.

## Build und ADB-Update

[Signierte ARM64-APK mit SHA-256-Prüfsumme als ZIP](https://github.com/4meinereiner/freekiosk/actions/runs/48566985171/artifacts/16416492803) · [CI-Lauf](https://github.com/4meinereiner/freekiosk/actions/runs/48566985171). Native Tests und APK-Signaturprüfung waren erfolgreich. Code liegt auf `hoerwelt-instandsetzung`: [nativer Pilot `0e9534d`](https://github.com/4meinereiner/freekiosk/commit/0e9534de50b54afa5bfdc436bd736e597b33b82a) · [Elternbereich, Kachel und Build `cefbae0`](https://github.com/4meinereiner/freekiosk/commit/cefbae0548c48bc64a996d9c1df7f293d66e607c).

Das ARM64-ZIP entpacken und den Hash von `app-release.apk` mit dem Wert in `app-release.apk.sha256` vergleichen. Auf Windows etwa mit `Get-FileHash .\app-release.apk -Algorithm SHA256`. Zuerst eine Eltern-Datensicherung erstellen und das A15 auswählen.

```text
adb devices
adb -s <A15-Seriennummer> install -r app-release.apk
adb -s <A15-Seriennummer> shell dumpsys package com.freekiosk.hoerwelt.v03
adb -s <A15-Seriennummer> shell dpm list-owners
adb -s <A15-Seriennummer> shell dumpsys activity activities
```

Versionscode 65, genau das bestehende Paket, Device Owner, aktiven Lock Task und erhaltene Einstellungen/Entitäts-IDs prüfen. Bei einem Installationsfehler keine Deinstallation oder Rücksetzung als Umweg verwenden. Die Anleitung installiert nur Hörwelt. Teams kommt separat aus der offiziellen Quelle.

[Hardware-Abnahme F1](hoerwelt-f1-geraeteabnahme.md)
