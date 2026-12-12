# Hörwelt S1.1 · Praktische Gesamtabnahme

Auf beiden Samsung-Geräten die bestehende Installation und dieselbe Geräteidentität verwenden. Die Freigabe erfordert einen berechtigten Elternzugang. Teams bleibt geschlossen, bis die eigene Sicherheitsabnahme vollständig vorliegt. Vor Beginn den [S1.1-Nachprüfungsbericht zu Code 72](hoerwelt-s11-nachpruefung.md) und seine Freigabepunkte prüfen.

Den ersten erfolgreichen Elternlogin nach dem Update mit der bestehenden PIN protokollieren, einschließlich erneuter Anmeldung nach einem Neustart. Bei fehlgeschlagener PIN-Migration bleibt das zweite Gerät auf seinem bisherigen Stand. Die autorisierte Wiederherstellung richtet sich nach dem Nachprüfungsbericht.

| Nr. | Abnahme | Nachweis |
|---|---|---|
| 1 | Erstes Gerät sichern und Update im betreuten Test durchführen. Paket, VersionCode, APK-Hash und den bisherigen Zertifikatfingerabdruck mit dem CI-Nachweis vergleichen. Nur als Update der bestehenden Installation installieren. | A14 oder A15, Ausgangs- und Zielversion, gleiche Signatur und Paket-ID. |
| 2 | Einstellungen vor und nach dem Update vergleichen. Geräteidentität, MQTT-Zuordnung, Wochenplanung, individuelle und globale Budgets, Eltern-PIN und App-Freigaben stichprobenartig prüfen. | Vergleich ohne PIN, MQTT-Passwort, Durchsageschlüssel oder Teams-Kontodaten im Protokoll. |
| 3 | Elternmodus mit dem bestehenden PIN öffnen. LockTask und Device Owner beim normalen Betrieb und nach Neustart prüfen. Test eines fehlenden oder beschädigten PIN-Nachweises nur auf einem separaten Testprofil. | Elternzugriff funktioniert mit bestehendem PIN. Sperrzustand und autorisierte Wiederherstellung im Testprofil belegt. |
| 4 | Broker-Zertifikat, Hostnamenprüfung, gerätespezifische Konten und ACL anhand der H1.2-Betriebsanleitung prüfen. Bei Verbindungsverlust bleiben lokale Limits wirksam. | Zuordnung beider Geräte, TLS und Brokerstatus. |
| 5 | Im vorhandenen HA die Hörwelt-Integration 0.3.2, Gerätestatus und Elternzentrale prüfen. Alternative unterstützte HA-Version nur in isolierter Umgebung prüfen. | HA-Version, Geräte, Admin- und Standardbenutzerverhalten. |
| 6 | H1.3-Prüfstatus und Alt-Entitäten ansehen. Falls eine Migration nötig ist, erst die Vorschau auswerten, vorhandene Abhängigkeiten prüfen und die bestätigte Nachkontrolle protokollieren. | Kein wirksamer administrativer Altpfad. Bereits gültigen H1.3-Nachweis bei unveränderter Installation wiederverwenden. |
| 7 | Hörzeit, Bildschirmzeit, Sperren, Zusatzzeit und Tageswechsel prüfen. Wochenwechsel und Sommer-/Winterzeit aus automatisierten Nachweisen übernehmen und gezielte Praxisfälle bei Abweichungen ergänzen. | Zeiten vor und nach Übergang, Zusatzzeit genau einmal, Budget konsistent. |
| 8 | Medien fortsetzen, pausieren und wechseln. Signierte Durchsage und zeitlich begrenzte Audio-Unterbrechung mit erlaubtem Medium prüfen. | Audioverhalten und fortgesetzte Budgeterfassung. |
| 9 | Teams auf einem beaufsichtigten Referenzgerät aus Google Play mit elternverwaltetem Konto beziehen und vor Freigabe die Konto- und Familienregeln prüfen. | Bezugsquelle, App-Version, zulässige Alters- und Datenschutzbedingungen. |
| 10 | Signatur der installierten offiziellen Teams-APK und eventueller Splits mit Android Build Tools prüfen. Vertrauenswürdige Referenz, Paket-ID und Zertifikat von beiden Geräten vergleichen. | Nachweis ohne Kontodaten. Bei Abweichung bleibt Teams geschlossen. |
| 11 | Verbindliche Einschränkung auf Familienkontakte für ein- und ausgehende Kommunikation und zulässige Geräteberechtigungen separat abnehmen. | Zulässige Kontakte funktionieren und unerwünschte Kontakte sind durchsetzbar gesperrt. |
| 12 | Erst nach den Teams-Sicherheitsvoraussetzungen eingehende und ausgehende Anrufe, Display aus, Hörspiel, Bluetooth, Audio-Fokus, Ruhezeiten, Kiosk-Rückkehr und zulässige Medienfortsetzung prüfen. | Uhrzeit, Richtung, Klingeln, Anzeige, Verbindung, Audio und Rückkehr jeweils separat. |
| 13 | Hörwelt und Teams im vorgesehenen Rahmen nach Geräte-/HA-Neustart und WLAN-Unterbrechung prüfen. | Sperren, Budgets, MQTT-Zuordnung, erneute Verbindung und Teams-Push. |
| 14 | Laufzeit und Akkuverbrauch im üblichen Familienbetrieb protokollieren. Auffällige CPU-, RAM-, Netzwerk- oder HA-Recorder-Entwicklung mit Zeitfenster und Ausgangswert erfassen. | Vergleichbare Messwerte als Grundlage für die Langzeitfreigabe. |
| 15 | Zweites Gerät mit demselben Artefakt aktualisieren. Schritte 1–8 und 13–14 für die zweite Identität nachweisen, Teams bei geplanter Verwendung ergänzen. | Kein Übersprechen von Budgets, Befehlen, Durchsagen oder Zuständen. |
| 16 | Ergebnisse pro Modell und HA-Version festhalten. Sicherheitsblocker und Abweichungen bewerten. Freigabe durch Elternadministrator, nachdem alle vorgesehenen Freigabepunkte erfüllt sind. | Datum, geprüfte Stände, Freigabeumfang und offene Punkte. |

## Wenn eine Prüfung fehlschlägt

Das zweite Gerät erst nach stabiler Prüfung des ersten aktualisieren. APK-Signatur- oder Paketabweichungen, unerreichbarer Elternzugang, unerwartete Freigabe oder veränderte Geräteidentität stoppen den Updateversuch. Einen fehlenden PIN-Nachweis behandelt der verwaltete S1.1-Build als Sperrfall. PIN-Werte und Schlüsselmaterial gehören nicht in Logs oder Tickets.

Zulässig ist die Wiederherstellung über einen zuvor autorisierten und getesteten Geräteverwaltungsweg mit verifiziertem PIN-Nachweis. Android Keystore-Schlüssel sind gerätegebunden. Ein kopierter Datensatz oder eine HA-Sicherung allein genügt deshalb nicht. Wenn keine nachgewiesene Wiederherstellung möglich ist, ist eine elternautorisierte Reprovisionierung als letzter Schritt separat zu planen. Android-Downgrade und Geräte-Reset sind keine Routineoptionen. Alte MQTT-Adminpfade dürfen durch Wiederherstellung nicht unbemerkt reaktiviert werden.
