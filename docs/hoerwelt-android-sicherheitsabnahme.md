# Hörwelt · Android-Sicherheitsprüfung und Gesamtabnahme

## Geltungsbereich

Geprüfter Ausgangsstand ist Android [b08c2af](https://github.com/4meinereiner/freekiosk/commit/b08c2af) auf `hoerwelt-instandsetzung`. Referenz ist HA [c83c9c2](https://github.com/4meinereiner/hoerwelt-ha/tree/c83c9c2) (0.3.2). H1.2/H1.3 auf HA 2026.11 und 2026.12 bleiben für diesen HA-Quellstand belegt. Android-Änderungen an der MQTT-Eingangsprüfung erfordern zusätzlich eine Prüfung der Android-Integration mit dem Paket und Broker im Heimnetz. [H1.2/H1.3-Nachweise](https://github.com/4meinereiner/hoerwelt-ha/blob/c83c9c2/docs/h13.md)

## Quellprüfung und Änderungen

| Bereich | Ergebnis | Abnahmegrenze |
| --- | --- | --- |
| App-Identität und Geräteschutz | Paket, Device Owner, PIN-Elternmodus, Lock Task, bestehende Elternfreigaben und Signaturschlüssel werden weiter verwendet. Native Zeitüberwachung ist als nicht exportierter Dienst deklariert. Der verwaltete Build schließt die alten Konfigurations-Intents am öffentlich erreichbaren Launcher. ADB-Installation und Diagnose bleiben verfügbar. | Update ohne Deinstallation und Verhalten des Launchers, Neustart, Overlay und Systemdialoge auf beiden Geräten prüfen. Das separat installierbare Entwicklerpaket behält die Legacy-Konfiguration. |
| Lokaler HTTP-Dienst | Im verwalteten Build braucht der optionale HTTP-Dienst einen API-Schlüssel. MQTT-Zugangsdaten werden beim Verbindungsaufbau nicht mehr protokolliert. | Optionalen HTTP-Dienst im Kinderbetrieb deaktiviert lassen, sofern er nicht erforderlich ist. Der Schlüssel allein bietet keinen Transportschutz. Nach Quellenprüfung verbleiben praktische Tests für WebView-Navigation, Installer und Plattformkomponenten. |
| MQTT | Eingehende als retained markierte Steuerzustellungen und Steuerpayloads über 16 KiB werden vor dem Decodieren verworfen. Retained Discovery, Verfügbarkeit und Zustandsveröffentlichungen bleiben erhalten. | MQTT 3.1.1 liefert live weitergeleitete Aufträge mit eigenen Retain-Regeln. Die Android-Prüfung ersetzt keine Broker-ACL. Für beide Clients Zertifikat mit Hostname, getrennte Konten und Topic-Berechtigungen prüfen. MQTT-Konfiguration auf den Geräten bleibt erhalten. |
| Home Assistant | H1-Policy prüft Revision und Auftragsalter sowie den Tag bei Zusatzzeit. Für Durchsagen bleibt der separate signierte Vertrag aktiv. Der alte Discovery-Modus bleibt kompatibel. | Keinen Legacy-Bedienpfad produktiv freigeben. H1.3-Migration, nicht übertragene Altverweise und ACL gemeinsam prüfen. |
| Zeitverwaltung | Dauer wird anhand von `elapsedRealtime` berechnet. Uhr- und Zeitzonensprünge oder unbelegte Lücken werden im vorhandenen Vertrag behandelt. Kontinuierlich belegte Wiedergabe über mehrere Mitternächte wird kalendertaggenau einschließlich Sommerzeittag verteilt. | Neustart mit laufendem Budget, Tageswechsel, Offline-Betrieb und getrennte App-/Geräteregeln an beiden Geräten praktisch abnehmen. |
| Ressourcen | Native Überwachung läuft im Sekundentakt und verarbeitet auch Ereignisse. Verbindungs-, Bildschirm- und Medienbeobachtung wurden auf Quelltextebene geprüft. | Kein belastbarer Hardwarewert für CPU, RAM, Aufwachen oder Akku. Messung bei Ruhe, Hörspiel, WLAN-Ausfall und Wiedereinwahl erforderlich. |
| Teams | Offizieller Play-Bezug unter elterlicher Aufsicht akzeptiert. Der bestehende Pilot verlangt zusätzlich ein verifiziertes Signaturzertifikat, eine lokale PIN-Freigabe und aktiven Lock Task. Die Signaturliste wird erst mit einem vertrauenswürdigen Play-Referenznachweis ergänzt. Der Pilot bleibt geschlossen. | Store-Bezug und Signatur nachweisen. Mikrofon, Benachrichtigung, eingehendes Klingeln, tatsächliche Verbindung, Links und Ablauf der Freigabe auf Samsung prüfen. Familienfavoriten ersetzen keine Sicherheitsgrenze für Kontakte. |
| Veröffentlichung | Build für isolierte Geräteabnahme. | Kein Release und keine Installation auf produktiven Geräten ohne Freigabe. |

[Android Lock Task](https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode) · [Android SystemClock](https://developer.android.com/reference/android/os/SystemClock) · [Teams-Bezug](https://support.microsoft.com/de-de/teams/platform/download-the-mobile-app-for-microsoft-teams) · [Teams-Benachrichtigungen](https://support.microsoft.com/de-de/teams/notifications-settings/troubleshoot-notifications-in-microsoft-teams-mobile-apps) · [MQTT-Integration](https://www.home-assistant.io/integrations/mqtt/)

## Geräteabnahme

Zuerst ein isoliertes A15 mit Backup und Wiederherstellungsmöglichkeit verwenden. Zweites Gerät erst nach erfolgreicher erster Abnahme prüfen. Pro Test Code, APK-SHA-256, Android/One UI, Teams-Version, Kontoart, Netz und Ergebnis notieren. Keine Kontodaten, PINs oder Inhalte von Unterhaltungen in das Protokoll übernehmen.

| Prüfung | Erwartung | Status |
| --- | --- | --- |
| Signiertes Update | VersionCode 68, gleiches Paket und gleiches Zertifikat. Gerät bleibt Device Owner. Lokale Regeln, PIN und MQTT-Identität bleiben erhalten. | Gerät offen |
| Lokaler Schutz | Elternoberfläche verlangt PIN. Kiosk bleibt nach normalem Start, App-Wechsel, Sperrbildschirm, Neustart und Verbindungsabbruch wirksam. | Gerät offen |
| MQTT und HA | TLS-Zertifikat und Zugriff je Gerät stimmen. Gewöhnliche Medienaktionen, Elternaktionen und Durchsagen erreichen das richtige Gerät. Fehlgeschlagene Versuche ändern keine Regeln. H1.3-Altbedienelemente kehren nach Discovery nicht aktiv zurück. | Heimnetz offen |
| Zeitbudget | Geräte- und App-Limits, Wochenplan, Zusatzzeit, Sperren, Tageswechsel, Uhrkorrektur, Neustart und Offline-Betrieb jeweils getrennt prüfen. | Gerät offen |
| Laufzeit und Ressourcen | Ausgangswert und Werte nach je 30 Minuten mit ausgeschaltetem Display in Ruhe, Wiedergabe und WLAN-Unterbrechungen erfassen. CPU, PSS, Akku und MQTT-Wiederverbindungen protokollieren. Wiederholte Ein-/Ausschaltung darf keine steigende Zahl von Tasks oder Abos hinterlassen. | Gerät offen |
| Teams-Installation und Signatur | Offizielles Play-Paket mit elternverwaltetem Konto beziehen, Paket und Zertifikat am Referenzgerät mit `apksigner` prüfen. Teams bleibt bei fehlendem oder abweichendem Referenznachweis geschlossen. | Referenz und Gerät offen |
| Teams-Klingeln und Medien | Nach freigegebenem Referenznachweis eingehenden und ausgehenden Call, Display aus, längere Ruhe, WLAN-Neuanmeldung und Neustart separat testen. Während Wiedergabe und Durchsage Klingeln, Audio-Fokus, Annahme, Gespräch und Rückkehr in Hörwelt beobachten. | Gerät offen |
| Teams-Auswege und Widerruf | Prüfen, ob Links, Share-Flows, Browser, Kontaktaufnahme und Systemdialoge innerhalb der Schutzgrenzen bleiben. Ablauf und Widerruf müssen Lock-Task-Freigabe entziehen. Kein unbegleiteter Kinderbetrieb ohne nachgewiesene Kontaktgrenze. | Gerät offen |

Für Teams gelten die ergänzenden [Bezugs- und Signaturregeln](hoerwelt-f11-teams.md) und die [F1-Gerätecheckliste](hoerwelt-f1-geraeteabnahme.md). Familienkalender, Intercom und Hörspielübertragung bleiben zurückgestellt.

## Verifizierter Testbuild

- [Signierte ARM64-APK mit SHA-256-Datei](https://github.com/4meinereiner/freekiosk/actions/runs/48793310600/artifacts/16527865208), VersionCode 68, Paket `com.freekiosk.hoerwelt.v03`. Prüfsumme der APK `aac82ff6baed39aedb5d7436d00a6f27d9821e392edc80907bee69b8934046fb`.
- [Build-Code `0e188ae`](https://github.com/4meinereiner/freekiosk/commit/0e188aee559c3dffac964b645b74c59ce2560ad2) · [GitHub Actions](https://github.com/4meinereiner/freekiosk/actions/runs/48793310600). 71 JavaScript-Tests in 13 Suiten, 12 HA-Vertragstests, native Android-Release-Unit-Tests und die isolierte HA-Konfigurationsprüfung bestanden. Die neue Mitternachtsprüfung deckt zwei lokale Tageswechsel mit einem 23-Stunden-Tag ab. `apksigner`, Version, ARM64 und Kiosk-Komponenten wurden im fertigen Paket geprüft.
- Das Zertifikat der APK entspricht dem bisherigen Hörwelt-Zertifikat mit SHA-256 `ef4597f1c2e0be478f0b2348a824db722132927ef79cac4ed5f9ba7b464e8582`. Das ist der Nachweis für Hörwelt. Die Signatur der separat installierten Teams-App bleibt offen.
- Ein erster Lauf scheiterte beim Kompilieren eines noch nicht angepassten Durchsage-Tests. Der Test wurde auf den neuen gemeinsamen MQTT-Eingangsvertrag umgestellt und der vollständige Lauf bestand.

## Offene Sicherheitsbefunde zur Freigabe

Der npm-Lauf meldete 61 Befunde im gesamten Baum. `npm audit --omit=dev` meldete **38 Befunde** im als Produktion markierten Baum, davon 3 kritisch, 15 hoch, 19 moderat und 1 niedrig. Die drei kritisch markierten Pakete sind `cross-spawn`, `fast-xml-parser` und `shell-quote`. Der Lockfile-Vergleich findet diese unter anderem in Node-Prozessaufrufen, React-Native-Debug-Werkzeugen und den Plattform-CLIs. Der Produktionsbaum enthält Bauwerkzeuge. Diese Zuordnung beweist weder, dass ein Paket über den fertigen Android-Build erreichbar ist, noch, dass der Produktionsbuild frei von Auswirkungen ist. `@react-navigation/core` und `query-string` gehören zur Navigations-Abhängigkeitskette und erfordern eine separate Laufzeitprüfung. Vor einer produktiven Freigabe sind die Erreichbarkeit, zulässige Dependency-Updates und die Gradle-/Maven-Abhängigkeitsprüfung offen. Der signierte Build ist für die isolierte Abnahme bestimmt.

Die Eltern-PIN verwendet geschützte Speicherung und einen Legacy-Wiederherstellungspfad. Auf eingerichteten Geräten ist die Fehlerreaktion bei nicht zugänglicher oder fehlender Keystore- und Altdatenbasis gesondert abzunehmen. Ein nicht erreichbarer PIN-Speicher darf keine unbeabsichtigte Elternfreigabe ergeben. Das wurde in diesem Build nicht auf Hardware nachgewiesen.
