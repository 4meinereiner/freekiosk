# Hörwelt unter Windows aktualisieren

1. Das unsignierte GitHub-Actions-Paket vom geprüften Lauf auf `hoerwelt-instandsetzung` laden und entpacken.
2. Die Commit-SHA und den APK-Hash aus dem unabhängigen Buildnachweis übernehmen. PowerShell im entpackten Ordner öffnen und das [Signierungsskript](../scripts/Sign-HoerweltApk.ps1) ausführen:

```powershell
& 'C:\Pfad\Sign-HoerweltApk.ps1' -ApprovedCommit '<freigegebene-commit-sha>' -ApprovedSha256 '<freigegebene-apk-sha256>'
```

3. Keystore und Alias beim ersten Lauf angeben. Das Skript kann Pfad und Alias lokal wiederverwenden. Passwortabfragen bleiben bei `apksigner`. Mit `j` oder `ja` bestätigen.
4. Die geprüfte Datei `hoerwelt-<VersionCode>-signed.apk` über die bereits installierte App installieren. Zuerst ein Gerät aktualisieren. Auf diesem Gerät QR-Kopplung, Testdurchsage und bisherige Funktionen prüfen.

Das Skript prüft Commit, APK-Hash, geschützten GitHub-Lauf, Paketnamen, ARM64 und das bisherige Hörwelt-Zertifikat. Die APK wird ausschließlich lokal signiert. Das Skript installiert keine App und speichert keine Kennwörter.
