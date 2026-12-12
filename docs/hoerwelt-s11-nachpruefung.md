# Hörwelt S1.1 · Nachprüfung

Der [Sicherheitsbericht zu Code 70](hoerwelt-s11-sicherheit.md) dokumentiert die Ausgangsbefunde. Diese Nachprüfung behandelt die hohen npm-Befunde und den verwalteten PIN-Speicherpfad. Teams, der administrative GitHub-Signaturschutz und die Geräteabnahme haben eigene Freigabekriterien.

## Prüfprotokoll und Test-APK

- Build-Checkpoint `8b8e2507f722f1a1fb48aeb0e15189300bf9ef8f` auf `hoerwelt-instandsetzung`.
- Android `2.0.0-hoerwelt.19-s11`, VersionCode `72`, Paket `com.freekiosk.hoerwelt.v03`, ausschließlich ARM64.
- APK-SHA-256 `15f66fc4db8fc247b6a453023367fba8f884920644d43d678780f9f5310833e3`. Das heruntergeladene APK wurde gegen den im Artefakt enthaltenen SHA-256-Wert geprüft.
- Zertifikat-SHA-256 `ef4597f1c2e0be478f0b2348a824db722132927ef79cac4ed5f9ba7b464e8582`. Der isolierte Signaturjob bestätigt das vorhandene Hörwelt-Zertifikat und APK-Signaturschema v2 und v3.
- [Signierter Testbuild mit Prüfsumme und Manifest](https://github.com/4meinereiner/freekiosk/actions/runs/48921083333/artifacts/16594650571) · [CI-Gesamtlauf](https://github.com/4meinereiner/freekiosk/actions/runs/48921083333) · [npm-Evidenz und SBOM](https://github.com/4meinereiner/freekiosk/actions/runs/48921083333/artifacts/16594220034) · [Maven-/Metro-Evidenz und native JUnit-XML](https://github.com/4meinereiner/freekiosk/actions/runs/48921083333/artifacts/16594097856)

| Prüfung | Ergebnis |
| --- | --- |
| npm-Produktion | 22 Befunde. 0 kritisch, 0 hoch, 16 mittel, 6 niedrig. Code 70 hatte 41 Befunde, davon 14 hoch. |
| npm gesamt | 46 Befunde. 0 kritisch, 0 hoch, 40 mittel, 6 niedrig. Code 70 hatte 64 Befunde, davon 18 hoch. |
| Android-Maven-Laufzeit | 182 aufgelöste Koordinaten im Debug-/Release-Gesamtscan. OSV meldet 0 Advisories. |
| Metro-Quellenkarte | 1.021 Quelldateien. `query-string`, `decode-uri-component` und `image-size` erscheinen nicht im Release-Bundle. |
| Automatische Tests | 80 JavaScript-Tests in 14 Suiten und 36 native Tests in 9 Suiten bestanden. Der Metro-Test prüfte dieselbe PNG-Datei als Pfad und Buffer. |
| HA | 12 Vertragstests und die isolierte Konfigurationsprüfung bestanden. HA 0.3.2 bleibt am Prüfcheckpoint `c83c9c2`. Die vorhandenen H1.2/H1.3-Prüfungen bleiben Grundlage für die eingesetzte Integration. |
| Geräteabnahme | A14, A15, Upgrade, reale PIN-Migration, MQTT/TLS, Kiosk und Teams bleiben manuelle Freigabenachweise. |

## Änderungen

| Bereich | Änderung |
| --- | --- |
| Eltern-PIN | Der verwaltete Android-Build verwendet für neue Verifier native PBKDF2-HMAC-SHA-256 mit 600.000 Iterationen und einen 32-Byte-Salt aus `SecureRandom`. Er speichert den versionierten Verifier im Keychain. Der native Algorithmus setzt Android-API 26 oder höher voraus. Ist er nicht verfügbar, sperrt der verwaltete Pfad den Elternzugang. |
| PIN-Bestand | Der vorhandene Verifier wird zunächst mit dem ursprünglichen Algorithmus geprüft. Erst nach korrekter PIN, bestätigtem Schreiben und Lesen des neuen Keychain-Eintrags werden die älteren AsyncStorage-Einträge und der alte ADB-Verifier entfernt. Die ADB-Schnittstelle zur Entwicklung bleibt verfügbar. Die alte administrative Intent-Konfiguration bleibt im verwalteten Build gesperrt. |
| PIN-Fehlerverhalten | Der Versuch wird vor dem Prüfen gespeichert und zurückgelesen. Beschädigte Zähler, verlorene Schreibvorgänge, parallele Versuche und nicht lesbare Keychain-Daten geben den Elternzugang nicht frei. Die einmalige Migration ist bei bestehendem, lesbarem PIN-Nachweis möglich. Ein dauerhaft defekter Keychain erfordert eine autorisierte Wiederherstellung. |
| Navigation | Die vorhandenen npm-Bereiche lösen React Navigation Core 7.25.1 und Routers 7.6.6 auf. Core benötigt `query-string` und den betroffenen Decoder nicht mehr. React Native bleibt 0.82.0. |
| Build-Werkzeuge | Der geprüfte, nicht erzwungene Lockdateivorschlag aktualisiert unter anderem Babel, die CLI-Serverabhängigkeiten, YAML, Matcher und WebSockets. |
| Metro-Bildparser | Metro 0.83.3 verwendet über eine auf Metro begrenzte Vorgabe `image-size` 2.3.0. Der Adapter erhält den vom Bundler erwarteten aufrufbaren Export und führt Dateipfad und Buffer auf dieselbe Byteschnittstelle zurück. Lokale JavaScript-Builds benötigen jetzt Node 22 oder höher. CI nutzt bereits Node 22. |
| Lieferkette | Die CI verifiziert npm-Integritätswerte, archiviert die vollen Audits und stoppt bei Fehlern des Auditdienstes sowie hohen oder kritischen Befunden im Gesamt- oder Produktionsbaum. Der getrennte Signaturjob hängt vom erfolgreichen Build ab. |
| MQTT und Home Assistant | Der Netty-Stand bleibt 4.1.142.Final. Die vorhandenen TLS-, ACL-, Discovery-Migrations- und Vertragsgrenzen gelten weiterhin. Reale Tests auf den beiden Samsung-Geräten und im produktiven Heimnetz stehen separat aus. |

Die PIN-Aktualisierung schreibt ein neues Verifier-Format. Ein älteres APK versteht diesen Datensatz nicht. Für eine Wiederherstellung gilt deshalb der dokumentierte autorisierte Geräteverwaltungsweg. Wenn nach bestätigtem Keychain-Schreiben die Bereinigung ausfällt, kann der neue Verifier bereits gespeichert sein. Solange die Datenspeicher nicht zuverlässig arbeiten, sperrt die Prüfung den Elternzugang. Vor der ersten Inbetriebnahme und im bestehenden Gerät muss sichergestellt sein, dass ein funktionsfähiger Keychain und ein nachweisbarer Elternzugang zur Verfügung stehen. [Android SecretKeyFactory](https://developer.android.com/reference/javax/crypto/SecretKeyFactory) · [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Freigabepunkte außerhalb der CI

| Voraussetzung | Stand |
| --- | --- |
| GitHub-Produktionssignierung | Der Prüfbranch ist laut API ungeschützt. Die Detailabfrage scheitert an der Berechtigung der GitHub-Verbindung. Für einen produktiven Workflow müssen zuständige Repository-Administratoren den Signaturzugriff an einen geschützten Ref und eine getrennt freigegebene GitHub-Umgebung binden. Der getrennte CI-Job begrenzt die Secrets im Testbuild. Er ersetzt den Schutz vor Änderungen am Workflow durch Personen mit Schreibzugriff nicht. |
| Teams | Für die betreute Teams-Freigabe fehlen ein vertrauenswürdiger Microsoft-Signaturnachweis, eine durchsetzbare Begrenzung auf Familienkontakte und Gerätebelege zur Telefonie. Die Vertrauensliste bleibt geschlossen. Das elternverwaltete Google-Konto ist der vorgesehene offizielle Installationsweg. |
| Praxis | Update des ersten Samsung-Geräts, PIN-Migration und Wiederherstellung, Device Owner und LockTask, reale MQTT-TLS-Verbindung, Home Assistant, Zeitbudgets, Medien, Neustart und Langzeitbetrieb werden nach der [Abnahmecheckliste](hoerwelt-s11-abnahme.md) geprüft. Die Ergebnisse entscheiden über das Update des zweiten Geräts. |
| Verbleibende mittlere und niedrige Befunde | Audit-Rohdaten, Graphen und Modulnachweise werden weiter archiviert. Die Datenbank- und Paketgrenzen der Prüfung gelten wie im [Ausgangsbericht](hoerwelt-s11-sicherheit.md). |

[GitHub-Branchschutz](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) · [GitHub-Umgebungsfreigaben](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)

## Reichweite der verbleibenden npm-Hinweise

Die direkten npm-Advisories im Nachlauf betreffen den XML-Parser der React-Native-CLI und die Dateimustersuche über glob und minimatch. Weitere Meldungen bilden deren transitive Pfade ab. Der XML-Parser verarbeitet im untersuchten Android-Build lokale Projekt- und Plattformkonfigurationen. Die Musterbibliotheken werden von Build-, Lint- und Testwerkzeugen genutzt. Aus ihnen ergibt sich im untersuchten App-Pfad kein eigener Eingang über MQTT oder Home Assistant. Ein Produktionsbaum-Eintrag von React Native kann sich auf sein Buildwerkzeug beziehen, auch wenn React-Native-Laufzeitcode im APK enthalten ist. [Aufgelöste Befundliste](hoerwelt-s11-abhaengigkeitsnachlauf.md)
