# Hörwelt S1.3 · Unsigned APK aus GitHub, Signatur unter Windows

Die Umstellung erfolgt in [PR 1](https://github.com/4meinereiner/freekiosk/pull/1) gegen den geschützten Branch `hoerwelt-instandsetzung`. Android-Code 72, Version `2.0.0-hoerwelt.19-s11`, Paket `com.freekiosk.hoerwelt.v03` und ARM64 sind die Abnahmebasis. Der Administrator hat die lokale Signatur mit dem bisherigen Zertifikat, ein Schlüsselbackup und das Entfernen der Repository-Signatur-Secrets bestätigt. Branchschutz für Android-`main` und `hoerwelt-instandsetzung` war zusätzlich über die Repository-API sichtbar. Die administrativen Secret-Einstellungen wurden dabei nicht eingesehen.

## Build und Schutz

- Der Android-Workflow nutzt gepinnte Actions und `contents: read`. Der abschließende Pflichtcheck hat keine Token-Berechtigungen. GitHub führt weder einen Signaturjob noch ein Signatur-Environment in diesem Workflow aus.
- npm-Integritätsprüfung, Audit-Sperre, JavaScript-, Android- und HA-Tests sowie der HA-Image-Digest bleiben erhalten. Der bisherige native Signatur-Gate ist vor das Staging der unsignierten APK verschoben. Fehlende, leere oder belastete Maven-OSV-Berichte blockieren das APK-Artefakt.
- Der Build prüft die ZIP-Struktur, ARM64, Paket und Version, die administrativen Manifestbestandteile, APK-Signaturblock sowie JAR-Signatureinträge. `apksigner verify` muss melden, dass die APK nicht verifiziert werden kann. Das Archiv enthält die Prüfausgaben, `build.json`, SHA-256 und den Maven-Bericht. Die Hashdateien und Metadaten stammen aus dem gleichen Lauf. Maßgeblich für die Autorisierung sind zusätzlich der geschützte Ref, die separat geprüfte SHA und die erfolgreichen Checks im GitHub-Lauf.
- Der Wiki-Job benötigt zum vorgesehenen Push Schreibrechte. Auf dem Entwicklungsbranch sind sie auf den Wiki-Job für `main` im Originalrepo begrenzt. Die Korrektur für den aktuellen Defaultbranch liegt in [PR 2](https://github.com/4meinereiner/freekiosk/pull/2), der nur den Wiki-Workflow ändert. Ein Merge auf `main` kann dessen bestehende Wiki-Synchronisierung auslösen.

## Inventar der vor Arbeitsbeginn vorhandenen Branches

| Branch | APK-Workflow | Fixierung und Folge |
| --- | --- | --- |
| hoerwelt-instandsetzung | S1.2 mit GitHub-Signaturjob im Ausgangsstand. PR 1 entfernt Job, Eingabe und Secret-Referenzen. | Build und Wiki vollständig gepinnt. |
| main | Kein APK-Workflow. Wiki mit `actions/checkout@v4`. | Erst PR 2 behebt den aktiven ungepinnten Wiki-Aufruf. |
| hoerwelt-ha-preparation | Älterer Gradle-Release-Build ohne Signatur-Secret-Referenzen im Workflow. Unsigned nicht belegt. | Bewegliche Tags in Build und Wiki. |
| hoerwelt-v0.1 und hoerwelt-v0.1-parallel | Ältere Builds ohne Signatur-Secret-Referenzen. Das belegt keine Unsigned-Paketierung. | Bewegliche Tags in Build und Wiki. |
| hoerwelt-v0.2-parallel | Älterer Build ohne Signatur-Secret-Referenzen. | Bewegliche Tags in Build und Wiki. |
| hoerwelt-v0.3-parallel und hoerwelt-v0.4-parallel | Historische CI-Signatur mit alten Secret-Namen. | Bewegliche Tags in Build und Wiki. Ohne Schlüsselkopie können diese Jobs nicht mit dem Hörwelt-Schlüssel signieren. |

Historische Branches als Referenz behalten. Wenn ihre Workflows weiterhin ausführbar bleiben sollen, pro benötigtem Branch zuerst die Action-Referenzen pinnen, den Build auf bewusst unsignierte Ausgaben umstellen und alte Signaturpfade entfernen. Wenn Archive keinen laufenden CI-Betrieb brauchen, kann ein Administrator die alten Workflows auf den betreffenden Branches per geprüftem Commit entaktivieren. Die Git-Historie enthält die früheren Definitionen weiterhin. Keine Organisations- oder Environment-Kopie des Schlüssels für diese Definitionen freigeben.

**Repositoryweite SHA-Pflicht** unter **Settings → Actions → General → Actions permissions** erst aktivieren, wenn PR 2 übernommen und der Wiki-Workflow geprüft ist. Der Android-Workflow ist vollständig gepinnt. Historische Workflows mit Tags würden bei erneuter Ausführung nicht funktionieren. Für einen Betrieb ohne Funktionsverlust muss der Administrator vorher entscheiden, ob diese Altworkflows noch gebraucht werden. Die Einstellung wurde im Rahmen dieses Auftrags nicht geändert.

## Windows · APK autorisieren und signieren

1. Den zur Signatur freigegebenen vollständigen Commit aus der überprüften Änderung festhalten. Erst den Push-Lauf dieses Commits auf dem geschützten `hoerwelt-instandsetzung` verwenden. Im GitHub-Lauf prüfen, dass Event **push**, Branch, SHA und Laufversuch stimmen und **Hörwelt verification** erfolgreich ist. Ein PR-Testbuild verwendet GitHubs temporären Merge-Commit und dient als Nachweis für den PR. Den APK-Download aus genau diesem autorisierten Push-Lauf entpacken.
2. PowerShell im entpackten Ordner öffnen. Android SDK Build Tools 36.0.0 lokal verwenden. Die Felder für Commit, Lauf und Versuch anhand des vorher überprüften GitHub-Laufs ausfüllen. Keystorepfad und Alias nur lokal eintragen. Die Kennwörter interaktiv von `apksigner` abfragen lassen.

```powershell
$ErrorActionPreference = 'Stop'
$approvedCommit = '<vollständige geprüfte Commit-SHA>'
$approvedRun = '<GitHub-Run-ID>'
$approvedAttempt = '<GitHub-Run-Attempt>'
$approvedCertificate = 'ef4597f1c2e0be478f0b2348a824db722132927ef79cac4ed5f9ba7b464e8582'
$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$bt = Join-Path $sdk 'build-tools\36.0.0'
$apk = Join-Path $PWD 'app-unsigned.apk'
$aligned = Join-Path $PWD 'app-aligned.apk'
$signed = Join-Path $PWD 'hoerwelt-72-signed.apk'

function Assert-HoerweltPackage($path) {
    $badging = (& "$bt\aapt2.exe" dump badging $path) -join "`n"
    if ($LASTEXITCODE -ne 0 -or
        $badging -notmatch "(?m)^package: name='com\.freekiosk\.hoerwelt\.v03' versionCode='72' versionName='2\.0\.0-hoerwelt\.19-s11'" -or
        $badging -notmatch "(?m)^native-code: 'arm64-v8a'\s*$") {
        throw 'Paket-ID, Version oder ABI stimmt nicht.'
    }
}

$m = Get-Content -Raw -LiteralPath 'build.json' | ConvertFrom-Json
$hash = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant()
$listedHash = (Get-Content -Raw -LiteralPath 'app-unsigned.apk.sha256').Trim()
if ($approvedCommit -notmatch '^[0-9a-f]{40}$' -or
    $m.repository -cne '4meinereiner/freekiosk' -or
    $m.ref -cne 'refs/heads/hoerwelt-instandsetzung' -or
    $m.workflow -cne '4meinereiner/freekiosk/.github/workflows/hoerwelt-build.yml@refs/heads/hoerwelt-instandsetzung' -or
    $m.commit -cne $approvedCommit -or $m.run -cne $approvedRun -or
    $m.attempt -cne $approvedAttempt -or $m.apk_sha256 -cne $hash -or
    $listedHash -cne "$hash  app-unsigned.apk") {
    throw 'Provenienz oder Prüfsumme weicht von der Freigabe ab.'
}
Assert-HoerweltPackage $apk
$previousErrorAction = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    $unsignedCheck = & "$bt\apksigner.bat" verify --verbose $apk 2>&1
    $unsignedExit = $LASTEXITCODE
} finally {
    $ErrorActionPreference = $previousErrorAction
}
if ($unsignedExit -eq 0 -or "$unsignedCheck" -notmatch 'DOES NOT VERIFY') {
    throw 'Unsigned-Prüfung lieferte ein unerwartetes Ergebnis.'
}
if ((Test-Path -LiteralPath $aligned) -or (Test-Path -LiteralPath $signed)) {
    throw 'Ein separates Verzeichnis ohne vorhandene Ausgabedateien verwenden.'
}
& "$bt\zipalign.exe" -P 16 4 $apk $aligned
if ($LASTEXITCODE -ne 0) { throw 'zipalign fehlgeschlagen.' }

$keystore = '<lokaler Keystorepfad>'
$alias = '<Alias des bisherigen Hörwelt-Schlüssels>'
& "$bt\apksigner.bat" sign --ks $keystore --ks-key-alias $alias --v4-signing-enabled false --out $signed $aligned
if ($LASTEXITCODE -ne 0) { throw 'Signierung fehlgeschlagen.' }

$signature = & "$bt\apksigner.bat" verify --verbose --print-certs $signed
if ($LASTEXITCODE -ne 0) { throw 'APK-Signatur ungültig.' }
$signers = @($signature | Select-String '^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]{64})$')
if ($signers.Count -ne 1 -or $signers[0].Matches[0].Groups[1].Value -cne $approvedCertificate) {
    throw 'Unerwartetes Signaturzertifikat. APK darf nicht installiert werden.'
}
Assert-HoerweltPackage $signed
& "$bt\zipalign.exe" -c -P 16 4 $signed
if ($LASTEXITCODE -ne 0) { throw 'APK-Ausrichtung ungültig.' }
Get-FileHash -LiteralPath $signed -Algorithm SHA256
```

3. Bei Erfolg Hash der signierten APK, Zertifikatsfingerabdruck, Commit, Run und Prüfer lokal protokollieren. Aktuelle installierte Paket-/Signaturkontinuität abgleichen und Geräteabnahme beim ersten Samsung beginnen. Eltern-PIN-Migration, Device Owner, Kiosk, Zeitbudgets und MQTT/TLS nach der [S1.1-Abnahmecheckliste](hoerwelt-s11-abnahme.md) nachweisen. Erst nach erfolgreichem Ergebnis das zweite Gerät aktualisieren. VersionCode 72 ist für bestehende Installationen mit höherem Code kein Upgrade. [Android apksigner](https://developer.android.com/tools/apksigner) · [Android zipalign](https://developer.android.com/tools/zipalign) · [GitHub Actions-Einstellungen](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)
