# Hörwelt S1.1 · Sicherheitsbericht und Prüfprotokoll

Dieser Bericht dokumentiert Code 70. Der aktuelle signierte Teststand und die Bewertung der behobenen Befunde stehen in der [Nachprüfung zu Code 72](hoerwelt-s11-nachpruefung.md).

Stand 11.12.2026. Android-Ausgangsstand Code 68, getesteter Code `0e188ae`, Dokumentationsstand `d113506`. Der Android-Prüfstand `2ceefe293a2844afbba9aeab20bf99d967644f94` enthält Code 70, `2.0.0-hoerwelt.17-s11`. Code 69 auf `45e33c6` war der signierte Vorlauf. Home Assistant 0.3.2 auf `c83c9c2` ist der unveränderte H1.2-/H1.3-Referenzstand. Für bestehende Installationen gelten deren Sicherheits- und Migrationsnachweise weiter. [S1](hoerwelt-android-sicherheitsabnahme.md) · [H1.3](https://github.com/4meinereiner/hoerwelt-ha/blob/c83c9c2/docs/h13.md)

## Signierter Testbuild und automatisierte Abnahme

Der ARM64-Testbuild trägt Paket-ID `com.freekiosk.hoerwelt.v03`, VersionCode `70` und VersionName `2.0.0-hoerwelt.17-s11`. Die CI hat mit `apksigner` die Signatur geprüft und den Zertifikatfingerabdruck mit Code 68 abgeglichen. Der Testbuild ist für die betreute Praxisabnahme vorgesehen. Die produktive Freigabe bleibt gesperrt.

- [Signierte APK, SHA-256-Datei, Signaturnachweis und Android-Manifest](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/artifacts/16551424682)
- APK-SHA-256 `86ca87ecd5e08f8a693bfa6bccae48727175d48a740ed18c29041285eea4e269`
- SHA-256 des Hörwelt-Signaturzertifikats `ef4597f1c2e0be478f0b2348a824db722132927ef79cac4ed5f9ba7b464e8582`
- [CI-Gesamtlauf](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576) · [Build-/Testprotokoll](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/job/150159748826) · [Unabhängiger Signaturjob](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/job/150168296418)
- [npm-Audits, Lockdatei, Baum und CycloneDX-SBOM](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/artifacts/16550856814) · [Gradle-Graphen, OSV, Metro-Quellenkarte, APK-Inhaltsliste und native JUnit-XML](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/artifacts/16551578341)

| Prüfung | Beobachtung |
|---|---|
| JavaScript | 74 Tests in 14 Suiten bestanden, einschließlich drei PIN-Fehlerfällen. |
| HA-Vertrag | 12 Tests bestanden. |
| Isolierte HA-Konfigurationsprüfung | Bestanden mit Image-Digest `sha256:03c0f60f78b6957be16883a996aca11ba3b8bb9cdde4110e6f926a85cdcb2c6d`. H1.3 enthält je 120 bestandene Labortests für Core 2026.11.0 und 2026.12.0. |
| Native Android Release-Unit-Tests | Bestanden. Zeit- und Wochenregeln, Mitternacht, Uhrenwechsel, getrennte Budgets, LockTask-Policy, Teams-Prüfschranken, MQTT-Nachrichtengrenzen und Durchsagen-Vertrag. |
| Release mit R8 und ARM64 | Build und Paketprüfung bestanden. Signaturjob prüfte Paket-ID, VersionCode, ABI und die Device-Owner-relevanten Manifestbestandteile. |
| Maven-Laufzeitgraph | OSV meldete für 182 geprüfte Koordinaten in der zusammengeführten Debug-/Release-Menge null Advisories. Der Code-69-Vorlauf meldete sieben Advisories in zwei Netty-Modulen. Der Scan ist auf den ausgewiesenen Maven-Umfang begrenzt. |
| Emulator, Samsung A14/A15 und Heimnetz | Ausstehend. Die Geräteabnahme enthält Upgrade, Device Owner, Kiosk, reale MQTT-/TLS-Verbindung, Zeitbudgets, Teams und Langzeitstabilität. |

Maven Central lieferte in zwei Zwischenläufen HTTP 429. Die Wiederholungsversuche prüften die betroffenen Schritte. Nettys Android-R8-Kompatibilität führte zu einer separaten Korrektur vor dem erfolgreichen Lauf. Die lokale Arbeitsumgebung war am Schluss vorübergehend offline. Die Prüfsumme und Signatur für Code 70 stammen aus den CI-Nachweisen. Code 69 wurde zusätzlich lokal anhand seines Archivs nachgeprüft.

## JavaScript und tatsächlich ausgelieferte Komponenten

| npm-Audit-Einträge | Ausgang | S1.1 |
|---|---:|---:|
| Vollständiger Baum | 61 | 64 |
| Produktionsbaum gesamt | 38 | 41 |
| Kritisch, Produktionsbaum | 3 | 0 |
| Hoch, Produktionsbaum | 15 | 14 |
| Mittel, Produktionsbaum | 19 | 20 |
| Niedrig, Produktionsbaum | 1 | 7 |
| Kritisch, vollständiger Baum | 3 | 0 |
| Hoch, vollständiger Baum | 19 | 18 |

Gemessen mit `npm ci`, beiden npm-Audits, Lockdatei und CycloneDX-Ausgabe in GitHub Actions. Vier installierte Lockpakete wurden innerhalb bestehender Bereiche aktualisiert. Sechs niedrig eingestufte CLI-Folgeeinträge beziehen sich auf die verbleibende XML-Parser-Meldung. Gegenüber Code 69 verschwindet mit Nano ID ein weiterer hoher Paketbefund. Datenbankänderungen können die Zahlen zusätzlich verändern. [Abhängigkeitsbefunde mit Versionen, Pfaden und Advisories](hoerwelt-s11-abhaengigkeiten.md)

| Paket | Umgesetzt | Beleg und Reststand |
|---|---|---|
| cross-spawn | 7.0.6 → 7.1.2 | Prozessstart in Node-Werkzeugen und Tests. npm meldet nach dem Update keinen Eintrag. Unix-CI und lokale Windows-Werkzeuge haben unterschiedliche Einsatzbedingungen. [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) · [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) |
| fast-xml-parser | 4.5.3 → 4.5.7 | XML-Auswertung in plattformspezifischen CLI-Werkzeugen. npm ordnet den Paketbefund niedrig ein. Die Rohdaten führen noch das niedrige GHSA-474x-hrwr-fgx4 und das moderate GHSA-7cfw-w2rf-f3jc. Externes XML in der Hörwelt-Laufzeit und eine betroffene APK-Funktion sind nicht belegt. [Advisories des Projekts](https://github.com/NaturalIntelligence/fast-xml-parser/security/advisories) |
| shell-quote | 1.8.3 → 1.12.0 | Shellargumente der Entwicklungs- und Build-Werkzeuge. npm meldet nach dem Update keinen Eintrag. [GHSA-w7jw-789q-3m8p](https://github.com/advisories/GHSA-w7jw-789q-3m8p) · [GHSA-395f-4hp3-45gv](https://github.com/advisories/GHSA-395f-4hp3-45gv) |
| nanoid | 3.3.11 → 3.3.18 | Die Metro-Quellenkarte enthält `nanoid/non-secure` im Navigationsbundle. Das Update liegt im bestehenden `^3.3.11`-Bereich. [GHSA-28wg-ghj8-5hjv](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) · [GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8) · [GHSA-xwg4-73v4-xw9w](https://github.com/advisories/GHSA-xwg4-73v4-xw9w) |
| Navigation | Offene Freigabeprüfung | `@react-navigation/core@7.12.4 → query-string@7.1.3 → decode-uri-component@0.2.2`. Der Pfad gehört zum Laufzeitgraph. Der Registry-Befund bleibt hoch. Die hohe Meldung CVE-2026-118664 nennt 0.5.1 als korrigierte Version. `query-string@7.1.3` verlangt `^0.2.2`, wodurch 0.5.1 außerhalb des zugesagten Bereichs liegt. Der vorhandene `NavigationContainer` hat keine konfigurierte `linking`-Eigenschaft. Der Android-Manifestbefund zeigt keinen BROWSABLE-Filter. Diese statischen Befunde begrenzen zwei naheliegende Eingänge. Im Quelltext aller 112 App-TS-/TSX-Dateien gab es keinen direkten Aufruf des betroffenen Query-Parsers. Der installierte React-Navigation-Container deaktiviert Linking ohne Konfiguration. `getStateFromPath` parst Query-Strings, der untersuchte Hinweg `getPathFromState` serialisiert sie. Die statisch untersuchten Hörwelt-Pfade liefern keinen erreichbaren externen Aufruf. Eine kompatible Korrektur und die dynamische Bestätigung bleiben offen. [GHSA-vcc3-ghjq-m6fr](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) · [GHSA-qr28-fpjm-wq7f](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) |

Die npm-SBOM beschreibt den aufgelösten Installationsgraph. Die Modulquellenkarte des Metro/Hermes-Release-Bundles und APK-Dateiliste sind die zusätzlichen Paketierungsbelege. Android-Maven-, native .so-, Gradle-Plugin- und DEX-Inhalte benötigen eigene Nachweise. Ein Gesamtwert für im APK erreichbare kritische oder hohe Schwachstellen ist erst mit diesem Nachweis und konkreter Codepfadanalyse belastbar.

## Android-Härtung und Regression

| Bereich | Ergebnis bzw. Freigabepunkt |
|---|---|
| Eltern-PIN und Keystore | Der verwaltete Build sperrt bei fehlendem oder beschädigtem Nachweis. Gültige bestehende Keychain- und Legacy-Nachweise sind weiter prüfbar. Die Migration entfernt den alten Klartext erst nach erfolgreich verifiziertem Schreiben. Drei neue Jest-Tests prüfen die Schutzpfade. Frische verwaltete Einrichtung und reale Wiederherstellung nach Keystore-Ausfall bleiben gesonderte Abnahmepunkte. |
| MQTT | Die S1-Grenzen zu gespeicherten Zustellungen, Payload-Größe, Validierung und vertraulichen Logs bleiben Grundlage. Vertragstests prüfen die vorhandenen Schnittstellen. Der Client prüft Retain und Bytezahl vor UTF-8/JSON. Bei aktivem TLS verwendet er HiveMQ 1.3.12 mit Standard-Trust-Manager und JSSE-Endpunktidentifikation auf Android ab API 24. Zertifikat und Hostname erfordern einen Praxisnachweis. [TLS-Initialisierung](https://github.com/hivemq/hivemq-mqtt-client/blob/v1.3.12/src/main/java/com/hivemq/client/internal/mqtt/handler/ssl/MqttSslInitializer.java) |
| Optionaler HTTP-Dienst | Die HA-Integration nutzt MQTT. Der HTTP-Dienst bleibt optional und im verwalteten Betrieb standardmäßig deaktiviert. Muss er für separate FreeKiosk-Anwendungsfälle aktiv sein, sind Reichweite und Schlüsselprüfung separat zu prüfen. Der Dienst bindet mit `NanoHTTPD(port)` ohne explizite Beschränkung auf Loopback. Schlüssel kommen via Header oder HTTP Basic vor das Routing. Steuerung hängt zusätzlich von `allowControl` ab. Auch der lesende Foto-/Statuspfad ist sensibel. Eine Aktivierung ohne isoliertes Netz ist ein Freigabeblocker. Kurz vor `parseBody` fehlt ein anwendungsspezifisches JSON-Größenlimit. |
| Netzwerk-Standards | Das Android-Manifest verweist auf eine Netzwerk-Konfiguration, die für WebView-/Bestandsfunktionen Klartext und nutzerinstallierte CAs zulässt. Das ist eine eigene App-weite Angriffsfläche. Die Konfiguration ist kein Beleg dafür, welchen Trust Manager der MQTT-Client verwendet. MQTT-TLS und Hostnamenprüfung sind separat im Geräte-/Brokerpfad nachzuweisen. |
| Administration | Der verwaltete Launcher nimmt weiterhin keine alten administrativen Konfigurations-Intents entgegen. Device Owner, LockTask, Kiosk und vorhandene Elternverwaltung bleiben Funktions- und Geräteabnahmepunkte. |
| HA und Zeitverwaltung | Die HA-Integrationsdateien und H1.3-Migration bleiben am Prüfcheckpoint. Android-seitig prüfen die Vertragstests die MQTT-Fixtures. Die isolierte HA-Konfigurationsprüfung lädt das generierte H1-Testpaket. H1.3 enthält vorhandene Core-Protokolle mit jeweils 120 bestandenen Prüfungen unter 2026.11.0 und 2026.12.0. Der aktuelle Android-Vertragslauf ergänzt sie. Die reale Kombination mit Code 70 erfordert die Geräteabnahme. |

## Hohe JavaScript-Restbefunde im Build

| Befunde | Rolle und Risikogrenze |
|---|---|
| Babel SystemJS-Transform und Browserslist | Babel-/Preset- und Zielbrowserauflösung im Node-Graph. Verarbeitete Build-Quellen und Zielkonfigurationen sind sicherheitsrelevante Eingaben. |
| body-parser, compression, joi, launch-editor | React-Native-CLI-Server, Konfigurationsprüfung und Editor-Aufruf. Die GitHub-CI startet keinen interaktiven Metro-Entwicklungsserver. |
| brace-expansion, minimatch, picomatch | Dateimuster in Lint, Test, Build-Dateisuche oder Metro-Graph. Relevanz entsteht insbesondere durch Muster und Dateipfade des Checkouts. |
| flatted, js-yaml, lodash | Lint-Cache, Lint-/Testkonfigurationen und Hilfsfunktionen. Eingaben aus ungeprüften Branches und Dependency-Skripte bleiben ein CI-Risiko. |
| image-size | Metro verarbeitet Build-Ressourcen auf dem Runner. Android-Bilddecoder zur Laufzeit sind separat zu betrachten. |
| tmp | `patch-package` läuft bei `npm ci` im Postinstall-Schritt. Der Installationszeitpunkt macht das Paket für die Build-Umgebung relevant. |
| ws | Node-Modul in Metro, DevTools und RN-Buildwerkzeugen. Native Android-WebSockets sind separat zu betrachten. |

Jeder dieser Einträge steht mit aufgelöster Version, Pfad und Advisory in der [Abhängigkeitsmatrix](hoerwelt-s11-abhaengigkeiten.md). Die Gruppen außerhalb der Navigationskette und von React Native selbst erschienen nicht in der ausgewerteten Metro-Quellenkarte. Die abschließende Korrektur- und Kompatibilitätsprüfung für verbleibende hohe Node-Befunde ist offen.

## Laufzeit und Ressourcen

Der Android-MQTT-Client verwendet mit Standardintervall 30 Sekunden bis zu 2.880 periodische Zustandsmeldungen je Gerät und Tag bei durchgehender Verbindung, zuzüglich Ereignissen. Der Timer wird bei Trennung gestoppt. Explizites Trennen entfernt den Netzwerk-Callback und gibt WLAN- und CPU-Wake-Locks frei. Akku, Laufzeit, CPU, tatsächliche Zustandsfrequenz und Datenbankwachstum auf den beiden Geräten und im Heimnetz sind noch nicht gemessen.

## Build und Lieferkette

Die CI nutzt Lockinstallation mit `npm ci`. Actions sind an Commit-SHAs gebunden. Der Checkout speichert keine Anmeldeinformationen für Folgeschritte. Die Gradle-Distribution wird gegen die offizielle SHA-256-Prüfsumme verifiziert. Der Build-Job installiert und prüft Abhängigkeiten ohne Zugriff auf Signatur-Secrets. Ein separater Job ohne Projekt-Checkout, npm oder Gradle signiert eine aus dem Build-Job stammende APK. Er prüft das bekannte Hörwelt-Zertifikat, die Paket-ID, ARM64 und die Device-Owner-Komponente. [GitHub CI-Sicherheit](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions) · [Gradle-Prüfsummen](https://gradle.org/release-checksums/)

Der Signierer vertraut weiterhin dem vorgelagerten Build-Artefakt und den GitHub-Runnern. Die Branch-API meldet `protected: false`. Die Detailsicht der Schutzregeln erfordert weitergehenden GitHub-Zugriff. Wer den Workflow selbst ändern kann, wird durch getrennte Jobs allein nicht eingeschränkt. Vor produktiver Signierung sind ein tatsächlich geschützter Signaturzweig beziehungsweise eine geschützte Signatur-Umgebung und separate Freigabe erforderlich. Schutz des Prüfbranches und spätere manuelle Freigabe mit einem geprüften Checkout bleiben erforderlich. Die Audits und Graphen bleiben als CI-Nachweise sichtbar. Eine Signatur für die Praxisprüfung ist keine produktive Freigabe. Vollständige Maven-Integritätsmetadaten und eine verlässliche automatisierte produktive Sperre für jeden verbleibenden hohen Befund sind eigene Freigabepunkte.

## Teams und private Bereitstellung

Die Play-Installation mit elternverwaltetem Google-Konto ist der vorgesehene offizielle Pilotweg. Hörwelt verlangt weiterhin Play-Herkunft, bekannten Signer, Eltern-PIN, Device Owner, LockTask und Überwachung der Pilotfreigabe. Die Teams-Vertrauensliste in `HoerweltTeams.kt` ist leer. Für Familienkontaktgrenzen, Google Play Services, Hintergrundbetrieb, Push und Telefonie fehlen Gerätenachweise. Das Google-Konto für den Bezug und das Microsoft-Konto für die Nutzung sind getrennt zu verwalten. Microsoft dokumentiert elterliche Zustimmung und eingeschränkte Standardauffindbarkeit Minderjähriger. [Offizieller Play-Eintrag](https://play.google.com/store/apps/details?id=com.microsoft.teams) · [Microsoft-Kinderkonten](https://support.microsoft.com/en-us/teams/personal/get-started/learn-about-your-profile-in-microsoft-teams-personal) · [Android-Benachrichtigungen](https://support.microsoft.com/en-us/teams/notifications-settings/troubleshoot-notifications-in-microsoft-teams-mobile-apps) Favoriten und Familienchats sind kein Beleg für verbindliche Kontaktgrenzen. Microsoft dokumentiert die Auffindbarkeit und Android-Einstellungen für Benachrichtigungen. Das liefert keinen Nachweis einer serverseitig verbindlichen Kontaktliste oder der Anrufzustellung auf lokaler Samsung-Firmware. Kontotyp und Altersvoraussetzungen, Benachrichtigungsrecht, Akkuverhalten, Audio-Fokus, Bluetooth, aus- und eingehende Anrufe, Ruhezeiten, Kiosk-Rückkehr und Fortsetzung des Hörspiels sind getrennt zu prüfen. [Teams F1.1 und zugelassener Bezugsweg](hoerwelt-f11-teams.md) · [Offizieller Download](https://www.microsoft.com/microsoft-teams/download-app) · [Teams-Benachrichtigungen unter Android](https://support.microsoft.com/en-us/teams/notifications-settings/troubleshoot-notifications-in-microsoft-teams-mobile-apps) · [Teams Free und Auffindbarkeit](https://support.microsoft.com/de-de/teams/free/settings/manage-what-contact-information-others-can-view-in-microsoft-teams-free)

Beide Repositorys sind am Prüfdatum öffentlich. Für eine spätere private Bereitstellung eignen sich ein zugriffsbeschränktes GitHub-Repository für Quellcode und authentifizierte Testartefakte sowie eine kontrollierte lokale HA-Installation aus einem geprüften Integrationspaket. HACS dokumentiert fehlende Unterstützung privater Repositorys. Actions-Artefakte erfordern Anmeldung und Repository-Leserecht und laufen ab. Bei privaten Repositorys hängen Umgebungs-Secrets und vorgeschriebene Prüfer vom GitHub-Tarif ab. Ein ausdrücklich autorisierter lokaler Signaturschritt ist eine Option. [Artefaktzugriff](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts) · [Umgebungsfreigaben](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments) [HACS-Dokumentation](https://hacs.xyz/docs/faq/private_repositories/)

## Native Android-Abhängigkeiten

| Direkt festgelegte Komponente | Stand | Einsatz und Sicherheitsbefund |
|---|---|---|
| Gradle, AGP und Kotlin | Gradle 8.13, AGP 8.12.0, Kotlin 2.1.20 | Build-Werkzeuge. Der RN-Gradle-Plugin-Katalog benennt AGP und Kotlin. Die Wrapper-Distribution hat eine verifizierte SHA-256-Vorgabe. Der vollständige Advisory-Nachweis aller transitiven Build-Plugins ist offen. [RN-Plugin-Katalog](https://github.com/react/react-native/blob/v0.82.0/packages/gradle-plugin/gradle/libs.versions.toml) |
| Android SDK und NDK | SDK 36, Build Tools 36.0.0, NDK 27.1.12297006 | Werkzeuge für Build und Paketprüfung. Sicherheitsupdates des Betriebssystems und von System-WebView liegen im Gerätebetrieb. |
| React Android und Hermes | React Native 0.82.0, Hermes aktiviert | JS-Engine und native Bridge im Release-APK vorgesehen. Abhängigkeitsgraph, .so-Dateien und Metro-Quellen belegen unterschiedliche Teile. |
| AndroidX MediaRouter | 1.8.1 | Android-Medienintegration. Aufgelöste transitive AndroidX-Versionen separat prüfen. |
| HiveMQ MQTT Client | 1.3.12 | Laufzeitclient für MQTT. Sicherheitsbedingte Änderungen an TLS und Client-Abhängigkeiten erfordern getrennte Regressionstests. [Maven-Metadaten](https://central.sonatype.com/artifact/com.hivemq/hivemq-mqtt-client/1.3.12) |
| NanoHTTPD | `org.nanohttpd:nanohttpd:2.3.1` | Optionaler HTTP-Dienst. CVE-2020-13697 ist dem separaten Maven-Paket `nanohttpd-nanolets` zugeordnet. Die direkte Deklaration ist das Basispaket. Ob Nanolets zusätzlich aufgelöst werden, zeigt der Gradle-Graph. [GHSA-pr5m-4w22-8483](https://github.com/advisories/GHSA-pr5m-4w22-8483) |
| WebView, lokaler Speicher und Keychain | npm-Direktabhängigkeiten in der Matrix | Die Wrapper und Android-Systemkomponenten haben getrennte Updatewege. Die PIN-Prüfung wurde geändert. Der System-WebView-Stand muss am jeweiligen Gerät überprüft werden. |

OSV prüft die aufgelösten Maven-Koordinaten des Debug- und Release-Laufzeitpfads. Ein Datenbanktreffer ist einzeln zu bewerten. Der Scan umfasst nicht automatisch Gradle-Build-Plugins, native Binärbibliotheken, den Android-Systemstand oder das Betriebssystem des Build-Runners. Für alle übrigen Komponenten bleibt ein eigener Freigabenachweis erforderlich.


### Netty im HiveMQ-Laufzeitgraph

Der Vorlauf mit Code 69 erfasste je 181 aufgelöste Maven-Koordinaten für Debug und Release. OSV meldete für `com.hivemq:hivemq-mqtt-client:1.3.12 → netty-codec` und `netty-handler` sieben Advisories auf Version 4.1.130.Final. Android verwendet HiveMQ als ausgehenden MQTT-Client. Der optionale HTTP-Dienst verwendet NanoHTTPD. Die Release-BOM vereinheitlicht Netty auf 4.1.142.Final innerhalb derselben Serie. HiveMQ 1.3.17 übernimmt Netty 4.1.136, HiveMQ 1.4.2 verwendet 4.1.140. Der BOM-Wechsel erreicht die aktuellere 4.1-Version und lässt die MQTT-API unangetastet. [Netty-Versionen](https://netty.io/downloads.html) · [HiveMQ-Release-Notes](https://github.com/hivemq/hivemq-mqtt-client/releases) · [Nativer Vorlauf](https://github.com/4meinereiner/freekiosk/actions/runs/48828999516/artifacts/16547109486)

| Advisory | Schweregrad laut GHSA | Betroffene Funktion und Relevanz | Korrigiert ab Netty 4.1 |
|---|---|---|---|
| [CVE-2026-59901](https://github.com/advisories/GHSA-558v-64gr-wgg4) | Hoch | Bzip2-Decoder, keine Bzip2-Pipeline im MQTT-App-Code festgestellt. | 4.1.136.Final |
| [CVE-2026-42583](https://github.com/advisories/GHSA-mj4r-2hfc-f8p6) | Hoch | LZ4-Decoder, keine LZ4-Pipeline im MQTT-App-Code festgestellt. | 4.1.133.Final |
| [CVE-2026-44249](https://github.com/advisories/GHSA-3qp7-7mw8-wx86) | Hoch | Netty-IPv6-Subnetzfilter, Hörwelt stützt die Geräteberechtigungen auf MQTT-Broker-ACL. | 4.1.135.Final |
| [CVE-2026-75595](https://github.com/advisories/GHSA-c4c3-7fpv-j4q5) | Kritisch | Serverseitige TLS-/SNI- und mTLS-Routenauswahl. Der Hörwelt-Netty-Pfad ist Client. | 4.1.137.Final |
| [CVE-2026-50010](https://github.com/advisories/GHSA-c653-97m9-rcg9) | Hoch | Hostnamenprüfung bei einem speziell übergebenen einfachen X509 Trust Manager. Hörwelt übergibt keinen eigenen Trust Manager. | 4.1.135.Final |
| [CVE-2026-75596](https://github.com/advisories/GHSA-fccg-mwvh-qqg4) | Mittel | Serverseitige SNI-Verarbeitung. Der Hörwelt-Netty-Pfad ist Client. | 4.1.137.Final |
| [CVE-2026-45416](https://github.com/advisories/GHSA-x4gw-5cx5-pgmh) | Hoch | Serverseitige SNI-Verarbeitung mit Vorab-Reservierung. Der Hörwelt-Netty-Pfad ist Client. | 4.1.135.Final |

Der R8-Zwischenlauf auf `00fcfa9` bestand die nativen Tests. Die Release-Paketierung meldete zwei fehlende Java-LDAP-Klassen, die Netty in TLS-Fehlerdiagnosen für JDK-Server und OpenSSL referenziert. Die Korrektur betrifft genau `javax.naming.ldap.LdapName` und `Rdn`. Die CI sperrt Pakete mit Netty-tcnative. Hörwelt nutzt den ausgehenden JSSE-Pfad mit Hostnamenprüfung. [R8-Protokoll](https://github.com/4meinereiner/freekiosk/actions/runs/48832487498/job/150152711580) · [Netty TLS-Client-/Server-Auswahl](https://github.com/netty/netty/blob/netty-4.1.142.Final/handler/src/main/java/io/netty/handler/ssl/SslContext.java)

## Verbleibende Freigabepunkte

| Bereich | Offener Nachweis |
|---|---|
| APK-Laufzeit | Drei hohe npm-Einträge bilden die Navigations-/Decoder-Kette. Statische Pfadprüfung eingegrenzt. Kompatible Korrektur und Gerätetest offen. |
| Build-Werkzeuge | Hohe CI-Restbefunde und die Build-Plugin-/SDK-Integritätsnachweise müssen vor produktiver Freigabe abschließend bewertet werden. |
| Signaturschlüssel | Geschützter Signaturweg und getrennte Freigabeberechtigung in GitHub sind ausstehend. |
| Eltern-PIN | Bestehende Geräte behalten ihren vorgesehenen Nachweis. Autorisierte Wiederherstellung und initiale PIN-Provisionierung ohne vorhandenen Verifier brauchen eine Geräteprüfung. Der bestehende JS-Ersatzpfad für fehlendes Web Crypto kann einen nicht kryptografischen Verifier und einen Salt aus `Math.random()` erzeugen. Ein Fehler im Versuchszähler wird bisher wie ein leerer Zähler behandelt. Eine versionsgeführte native Verifier-Migration und Härtung des Versuchszählers bleiben Freigabepunkte. |
| MQTT und HTTP | TLS-Konfiguration und getrennte Geräte-ACL müssen in der konkreten Installation bestätigt werden. HTTP bleibt deaktiviert. |
| Teams | Vertrauenswürdige Microsoft-Signaturreferenz, durchsetzbare Familienkontaktgrenzen und zuverlässige beaufsichtigte Telefonie sind ausstehend. |
| Geräte und Heimnetz | Gerätetest, Upgrade, Kiosk, HA-Livekopplung, CPU, Akku und Datenbankwachstum stehen auf der [gemeinsamen Abnahmeliste](hoerwelt-s11-abnahme.md). |
