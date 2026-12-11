# Hörwelt F1.1 · Teams-Installation und Geräteabnahme

Stand 11.12.2026. Ergänzt den bestehenden [F1-Arbeitsstand](hoerwelt-f1-teams.md) und die [F1-Geräteabnahme](hoerwelt-f1-geraeteabnahme.md).

## Befund am Code und am Gerät

Die allgemeine App-Verwaltung nimmt `com.microsoft.teams` explizit aus dem Picker und der Liste verwalteter Apps. Der Elternbereich „Familienkommunikation“ richtet das Paket separat ein. Das Android-Manifest deklariert bereits eine spezifische Paketabfrage. Der Filter greift unabhängig vom Android-Installer. Die Teams-Freigabe liest den Installer dagegen separat. [Listencode am Ausgangsstand](https://github.com/4meinereiner/freekiosk/blob/efbfffefb8567b1ac04744215f6d970fb853de7a/src/components/settings/ManagedAppsSection.tsx)

Der frühere ADB-Befund war `package:com.microsoft.teams installer=null` nach einer vom Nutzer gemeldeten Installation via ADB aus APKMirror. Am 11.12. war an diesem Arbeitsplatz per ADB kein Gerät verbunden. Der aktuelle Paket-, Signing- und Push-Zustand bleibt offen.

| Prüfung | Bewertung |
|---|---|
| Paket installiert | Früher per ADB für das betroffene Gerät gemeldet. Hörwelt fragt dasselbe Paket im eigenen Android-Nutzer ab. Startpunkt und Aktivierungsstatus sind gesondert sichtbar. |
| Installationsquelle | Android meldete früher keine Quelle. Die Diagnose unterscheidet unbekannt, Google Play gemeldet und andere Quelle. |
| Signatur nachgewiesen | Offen. Für Android braucht es einen vertrauenswürdig beschafften Referenz-Signer derselben offiziellen App. Eine kryptografisch gültige APK oder eine Paket-ID allein genügt dafür nicht. |
| Unterstützter Installationsweg | Google Play ist für Android dokumentiert. Die bekannte APKMirror-/ADB-Installation ist für diesen Pilot nicht freigegeben. Hörwelt verlangt für den freigegebenen Pfad ein Play-Installersignal und ein bekanntes Signaturzertifikat. |
| Berechtigungen | Mikrofon für Sprache, Kamera für Video und Android-Benachrichtigungsrecht ab Android 13 separat prüfen. Akku-Ausnahme ist eine Einstellung, kein Funktionsnachweis. |
| Eingehende Anrufe und Push | Ungeprüft. Anrufzustellung, hörbares Klingeln, Anzeige, Annahme und tatsächliche Verbindung separat protokollieren. |
| Beaufsichtigte Testfreigabe | Gesperrt. Native Installationsprüfung, PIN, Device Owner, aktiver Lock Task, Zeitregeln und laufende Überwachung bleiben Voraussetzungen. |
| Verbindliche Familien-Kontaktliste | Eigenständige Anforderung offen. Favoriten, vorbereitete Familienchats und elterliche Kontozustimmung erzwingen keine beidseitige Kontaktbegrenzung. Selbstständiger Kinderbetrieb bleibt gesperrt. |

Für den Signaturnachweis auf einem separaten Referenzgerät die Teams-Version und die offiziell bezogene APK einschließlich installierter Splits erfassen. Mit Androids `apksigner verify --verbose --print-certs` die Signaturen prüfen, den SHA-256-Zertifikatfingerabdruck und seine Bezugsquelle dokumentieren und mit dem Zielgerät nach Abgleich der Paketidentität vergleichen. Einen Referenzfingerabdruck erst danach in den Quellcode aufnehmen. Bei Signerwechsel erneute Prüfung. Keine Änderung der Installationsquelle und kein Herabsetzen der Prüfkriterien. [Android-Installer-API](https://developer.android.com/reference/android/content/pm/PackageManager#getInstallSourceInfo(java.lang.String)) · [apksigner](https://developer.android.com/tools/apksigner) · [Android-App-Signierung](https://developer.android.com/studio/publish/app-signing)

## Bezug und Updates

| Weg | Eignung für Hörwelt |
|---|---|
| Microsoft-Downloadseite bzw. Google Play | Microsoft dokumentiert den Store als regulären Android-Bezug. Play verwaltet Updates. Ein elternverwaltetes Google-Konto ist für den offiziellen Installationsweg zugelassen. Installation und Updates erfolgen unter Aufsicht. Das Google-Konto für den Store und das für Teams verwendete Microsoft-Konto sind getrennt zu prüfen. |
| Android Enterprise / Managed Google Play | Offizielles Organisationsmodell. EMM kann ein verwaltetes Gerätekonto provisionieren, sodass das Kind keinen persönlichen Google-Login braucht. Google-Infrastruktur, Organisationsverwaltung und Geräte-Enrollment bleiben erforderlich. Ob Teams Free mit dem Kinderkonto in dieser konkreten Verwaltungskonfiguration funktioniert, ist offen. Separates Testgerät erforderlich, weil ein neuer Verwaltungsweg die bestehende Device-Owner-Konfiguration berühren kann. |
| Direkte Microsoft-APK / Galaxy Store / Drittanbieter-APK | Für die deutsche Teams-Free-Mobilapp wurde kein von Microsoft dokumentierter alternativer Bezug mit Updatepfad belegt. Ein generischer Intune-APK-Kanal liefert selbst keine vertrauenswürdige Microsoft-APK. |
| Mobile Website / PWA | Microsoft dokumentiert die mobile App als vorgesehenen Weg. Kein belegter Ersatz für Teams-Anrufe mit Hintergrundklingeln im Android-Kiosk. |

[Microsoft-Download](https://support.microsoft.com/de-de/teams/platform/download-the-mobile-app-for-microsoft-teams) · [Google Play, elterliche Genehmigungen](https://support.google.com/googleplay/answer/7039872?co=GENIE.Platform%3DAndroid) · [Play-Eintrag](https://play.google.com/store/apps/details?id=com.microsoft.teams) · [Microsoft Intune, Bereitstellung und Updates](https://learn.microsoft.com/en-us/intune/app-management/deployment/add-managed-google-play) · [Android Enterprise, verwaltete Gerätekonten](https://developers.google.com/android/work/play/emm-api/user-accounts?hl=de) · [Microsoft zu mobilen Browsern](https://support.microsoft.com/en-us/teams/meetings/i-can-t-join-a-meeting-in-microsoft-teams)

## Klingeln und Google Play-Dienste

Microsoft nennt Teams- und Android-Benachrichtigungseinstellungen sowie Hintergrund- und Akkuregeln, auch für Samsung. Die geprüfte Microsoft-Dokumentation bestätigt für die aktuelle Teams-Free-Android-App weder einen zwingenden FCM-Pfad für eingehende Anrufe noch einen zuverlässig unterstützten Betrieb ohne GMS. Google dokumentiert die Play-Infrastruktur als Voraussetzung seines regulären Android-FCM-Clients. Das beantwortet die Teams-spezifische Frage erst, wenn die Nutzung dieses Transports für den konkreten Build nachgewiesen ist. Google-Login und installierte Play-Dienste sind getrennte Merkmale.

Auf einem autorisierten, separaten A15 zuerst die offizielle Installation mit dokumentierter Version und Kontotyp prüfen. Dann bei identischer App und One UI WLAN mit Internet, Teams-Anmeldung, gleichzeitige Desktop-Sitzung, Teams-/Systemkanal, Android-Benachrichtigungsrecht, Nicht stören, Vollbildzugang ab Android 14, Samsung-Schlafzustand, Doze und Lock Task dokumentieren. Getrennt messen bei App im Vordergrund, Hörwelt im Vordergrund, Display aus, längerer Ruhe und nach Reboot/WLAN-Reconnect. Google-Login bei vorhandenen GMS und vollständig GMS-freie Testumgebung sind getrennte Testfälle. Systemdienste auf den Kindergeräten dafür nicht umkonfigurieren. Ein kontrollierter Vergleich muss dieselbe Teams-Version und denselben unterstützten Bezug nachweisen, sonst bleibt die GMS-Abhängigkeit offen.

[Teams-Benachrichtigungen](https://support.microsoft.com/de-de/teams/notifications-settings/troubleshoot-notifications-in-microsoft-teams-mobile-apps) · [Android-FCM-Voraussetzungen](https://firebase.google.com/docs/cloud-messaging/android/get-started?hl=de) · [Android Doze](https://developer.android.com/training/monitoring-device-state/doze-standby) · [Android Lock Task](https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode) · [Android Vollbild-Intents](https://developer.android.com/about/versions/14/behavior-changes-14#secure-fsi)

## F3 und gemeinsamer Audio-Fokus

Auf dem Android-Ausgangsstand ist F3 als HW-026 geplant. Eine integrierte F3-Implementierung oder ein F3-Testbuild ist auf den geprüften Branches nicht belegt. Beide Funktionen brauchen eigene Einstellungen und Laufzeitzustände. Teams-Sperre, Teams-Installation und Microsoft-Konto dürfen die lokale Intercom weder aktivieren noch sperren. F3 darf die Teams-Lock-Task-Freigabe weder setzen noch verlängern.

Die Phase-E-Ausgabe startet nur bei normalem Android-Audiomodus. Sie kann eine erlaubte Mediensitzung vor der Fokusanforderung pausieren und fordert temporären Fokus mit möglichem Ducking und beendet die Durchsage bei dauerhaftem oder transientem Fokusverlust ohne gezieltes Medien-Resume. Beim regulären Ende kann eine bestätigte, weiterhin erlaubte Mediensitzung fortgesetzt werden. Android-Audio-Fokus meldet Hörwelt keinen verlässlichen Teams-Anrufstatus. Ein verweigerter Fokus kurz vor einer Durchsage und die Audio-Routen für eingehende Anrufe sind daher Geräteprüfungen. Kein automatischer Teams-Resume und keine Ableitung von Anrufzuständen aus Benachrichtigungstext. [Phase-E-Audiocode](https://github.com/4meinereiner/freekiosk/blob/efbfffefb8567b1ac04744215f6d970fb853de7a/android/app/src/main/java/com/freekiosk/mqtt/HoerweltAudio.kt) · [Android-Audio-Fokus](https://developer.android.com/media/optimize/audio-focus)

| Geräteprüfung | Erwartung |
|---|---|
| Teams oder F3 klingelt während eines Hörspiels | Klingeln getrennt vom Gespräch prüfen. Kein unüberwachter Medien-Neustart. Je Player Pause, Absenkung, Position und Zeitregeln protokollieren. |
| Teams oder F3 unterbricht Durchsage | Kein Sprachmix im aktiven Gespräch und keine Wiedergabefortsetzung während des Calls. Fokusverlust und Audioweg separat erfassen. |
| Durchsage trifft aktives Teams- oder F3-Gespräch | Wiedergabe muss warten oder ausfallen, sofern Gesprächsschutz anders nicht sichergestellt werden kann. Kein Umgehen verweigerten Fokus. |
| Zweiter Call während des ersten Calls | Keine zweite Audioaufnahme oder überlagerte Gesprächsausgabe. Teams und F3 jeweils separat abschaltbar. |
| Gespräch endet, Fehler, Rückweg und Bluetooth | Mikrofon und Fokus sauber freigeben, Lautsprecher und Bluetooth prüfen. Medien nur nach bestätigter Sitzung und geltenden Regeln fortsetzen. |

Alle Geräteprüfungen offen. F2 und D sind zurückgestellt.

## Signierter Diagnose-Teststand

[ARM64-APK und SHA-256-Prüfsumme](https://github.com/4meinereiner/freekiosk/actions/runs/48775697695/artifacts/16519457181) · [CI-Nachweis](https://github.com/4meinereiner/freekiosk/actions/runs/48775697695). Build-Commit `4072d26`, Version `2.0.0-hoerwelt.14-f11`, Code 67. Die CI bestätigt das bestehende Hörwelt-Signaturzertifikat, Kiosk-Komponenten und die automatisierten Tests. Der Signaturnachweis für die separat installierte Microsoft-App bleibt offen.
