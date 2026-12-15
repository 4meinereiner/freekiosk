# Hörwelt QR-Scanner im Kiosk

## Ursache

Auf dem Samsung Galaxy A15 war Hörwelt VersionCode 74 als Device Owner in LockTask aktiv. Android meldete die Hörwelt-Kameraberechtigung als erteilt. Beim Öffnen des QR-Scanners startete Hörwelt dennoch `android.content.pm.action.REQUEST_PERMISSIONS`. Android startete `GrantPermissionsActivity` des Google Permission Controllers erfolgreich. Bei mehreren Versuchen wurde rund 420 bis 530 ms später die Hörwelt-Hauptaktivität aus dem Hörwelt-Prozess in den Vordergrund geholt. Direkt danach protokollierte Android den Aufruf des Hörwelt-Toasts. Das passt zum Rückholpfad der Hörwelt-Vordergrundkontrolle für fremde Fenster. Der beobachtete Start war keine Android-LockTask-Verweigerung.

## Korrektur

Hörwelt 75 öffnet den integrierten Scanner mit vorhandener Kameraberechtigung direkt. Bei fehlender Berechtigung im gesperrten Kiosk bleibt der Scanner geschlossen. Die Elternoberfläche erklärt dann den Weg über die Android-App-Einstellungen oder die manuelle Schlüsseleingabe. Nur außerhalb von LockTask kann der normale Android-Dialog aus dem weiterhin autorisierten Elternbereich angefragt werden. Die Kiosk-Vordergrundkontrolle, Device-Owner-Richtlinien, App-Sperren und Home Assistant 0.3.4 bleiben unverändert.

## Prüfung

Die Regressionstests prüfen den direkten Scannerpfad bei erteilter Berechtigung, das Auslassen des Dialogs bei fehlender Berechtigung unter LockTask und die Autorisierungsprüfung vor einem Dialog außerhalb von LockTask. Die Korrektur wird als reguläres Update mit der [universellen Windows-Signierung](hoerwelt-signieren-und-aktualisieren.md) installiert.
