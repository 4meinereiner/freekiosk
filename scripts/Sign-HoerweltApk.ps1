#Requires -Version 5.1
[CmdletBinding()]
param(
    [string]$BuildDirectory = (Get-Location).Path,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{40}$')][string]$ApprovedCommit,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ApprovedSha256
)
$ErrorActionPreference = 'Stop'
$repo = '4meinereiner/freekiosk'
$branch = 'hoerwelt-instandsetzung'
$certificate = 'ef4597f1c2e0be478f0b2348a824db722132927ef79cac4ed5f9ba7b464e8582'
$approvedHash = $ApprovedSha256.ToLowerInvariant()
$directory = (Resolve-Path -LiteralPath $BuildDirectory).Path
$apk = Join-Path $directory 'app-unsigned.apk'
$metadata = Get-Content -Raw -LiteralPath (Join-Path $directory 'build.json') | ConvertFrom-Json
$checksum = (Get-Content -Raw -LiteralPath (Join-Path $directory 'app-unsigned.apk.sha256')).Trim()
$hash = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant()
if ($metadata.repository -cne $repo -or $metadata.ref -cne "refs/heads/$branch" -or
    $metadata.workflow -cne "$repo/.github/workflows/hoerwelt-build.yml@refs/heads/$branch" -or
    $metadata.commit -cne $ApprovedCommit.ToLowerInvariant() -or [string]$metadata.run -notmatch '^[1-9][0-9]*$' -or
    [string]$metadata.attempt -notmatch '^[1-9][0-9]*$' -or $metadata.apk_sha256 -cne $hash -or
    $checksum -cne "$hash  app-unsigned.apk" -or $hash -cne $approvedHash) {
    throw 'APK, Herkunft oder Prüfsumme stimmen nicht mit der unabhängigen Freigabe überein.'
}
$runUri = "https://api.github.com/repos/$repo/actions/runs/$($metadata.run)/attempts/$($metadata.attempt)"
$run = Invoke-RestMethod -Uri $runUri -Headers @{'User-Agent'='Hoerwelt-Local-Signing'; Accept='application/vnd.github+json'}
if ($run.conclusion -cne 'success' -or $run.event -cne 'push' -or $run.head_branch -cne $branch -or
    $run.head_sha -cne $metadata.commit -or $run.path -cne '.github/workflows/hoerwelt-build.yml' -or
    $run.repository.full_name -cne $repo -or [string]$run.id -cne [string]$metadata.run -or
    [string]$run.run_attempt -cne [string]$metadata.attempt) {
    throw 'Der geprüfte GitHub-Lauf gehört nicht zu diesem freigegebenen Build.'
}

$cache = Join-Path $env:LOCALAPPDATA 'HoerweltLocalSigning.json'
$preferences = if (Test-Path -LiteralPath $cache) {
    try { Get-Content -Raw -LiteralPath $cache | ConvertFrom-Json } catch { $null }
}
function Find-BuildTools($sdk) {
    if (-not $sdk) { return }
    $root = Join-Path $sdk 'build-tools'
    if (-not (Test-Path -LiteralPath $root -PathType Container)) { return }
    Get-ChildItem -LiteralPath $root -Directory |
        Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'aapt2.exe')) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'zipalign.exe')) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'apksigner.bat')) } |
        Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
}
$tools = $null
foreach ($sdk in @($preferences.sdk, $env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, (Join-Path $env:LOCALAPPDATA 'Android\Sdk'))) {
    $tools = Find-BuildTools $sdk
    if ($tools) { break }
}
if (-not $tools) {
    $sdk = Read-Host 'Android-SDK-Verzeichnis'
    $tools = Find-BuildTools $sdk
}
if (-not $tools) { throw 'Android SDK Build Tools nicht gefunden.' }
$aapt = Join-Path $tools.FullName 'aapt2.exe'
$aligner = Join-Path $tools.FullName 'zipalign.exe'
$signer = Join-Path $tools.FullName 'apksigner.bat'

function Get-HoerweltVersion($path) {
    $badging = (& $aapt dump badging $path) -join "`n"
    if ($LASTEXITCODE -ne 0 -or $badging -notmatch "(?m)^native-code: 'arm64-v8a'\s*$" -or
        $badging -notmatch "(?m)^package: name='com\.freekiosk\.hoerwelt\.v03' versionCode='([1-9][0-9]*)' versionName='[^']+'") {
        throw 'Paketname, APK-Version oder ARM64-ABI ungültig.'
    }
    return $Matches[1]
}
$version = Get-HoerweltVersion $apk
$oldErrorAction = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    $unsigned = & $signer verify --verbose $apk 2>&1
    $verifyExit = $LASTEXITCODE
} finally { $ErrorActionPreference = $oldErrorAction }
if ($verifyExit -eq 0 -or "$unsigned" -notmatch 'DOES NOT VERIFY') {
    throw 'Die Datei ist nicht als unsignierte APK verifiziert worden.'
}

function Read-LocalSetting($label, $previous) {
    if ($previous) {
        $value = Read-Host "$label [Enter: $previous]"
        if (-not $value) { return $previous }
        return $value
    }
    return Read-Host $label
}
$keystore = Read-LocalSetting 'Pfad zum bestehenden lokalen Hoerwelt-Keystore' $preferences.keystore
if (-not (Test-Path -LiteralPath $keystore -PathType Leaf)) { throw 'Keystore wurde nicht gefunden.' }
$keystore = (Resolve-Path -LiteralPath $keystore).Path
$alias = Read-LocalSetting 'Alias des bisherigen Hoerwelt-Schluessels' $preferences.alias
if ([string]::IsNullOrWhiteSpace($alias)) { throw 'Ein Alias ist erforderlich.' }
$confirmation = Read-Host "Geprüften Hoerwelt-Build $version lokal signieren? [j/ja]"
if ($confirmation.Trim() -notmatch '^(j|ja)$') { Write-Output 'Signierung abgebrochen.'; return }

$signed = Join-Path $directory "hoerwelt-$version-signed.apk"
if (Test-Path -LiteralPath $signed) { throw 'Die geprüfte Zieldatei existiert bereits.' }
$temporary = Join-Path $directory ('.hoerwelt-signing-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temporary | Out-Null
$aligned = Join-Path $temporary 'aligned.apk'
$unverified = Join-Path $temporary 'unverified.apk'
try {
    & $aligner -P 16 4 $apk $aligned
    if ($LASTEXITCODE -ne 0) { throw 'zipalign fehlgeschlagen.' }
    & $signer sign --ks $keystore --ks-key-alias $alias --v4-signing-enabled false --out $unverified $aligned
    if ($LASTEXITCODE -ne 0) { throw 'Lokale Signierung fehlgeschlagen.' }
    $signature = & $signer verify --verbose --print-certs $unverified
    if ($LASTEXITCODE -ne 0) { throw 'APK-Signatur ungültig.' }
    $signers = @($signature | Select-String '^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]{64})$')
    if ($signers.Count -ne 1 -or $signers[0].Matches[0].Groups[1].Value.ToLowerInvariant() -cne $certificate) {
        throw 'Das Zertifikat stimmt nicht mit der bisher installierten Hoerwelt-App überein.'
    }
    if ((Get-HoerweltVersion $unverified) -cne $version) { throw 'APK-Version stimmt nach Signierung nicht überein.' }
    & $aligner -c -P 16 4 $unverified
    if ($LASTEXITCODE -ne 0) { throw 'APK-Ausrichtung ungültig.' }
    Move-Item -LiteralPath $unverified -Destination $signed
} finally {
    foreach ($file in @($aligned, $unverified)) {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    }
    Remove-Item -LiteralPath $temporary
}
@{sdk = $sdk; keystore = $keystore; alias = $alias} | ConvertTo-Json | Set-Content -LiteralPath $cache -Encoding UTF8
Get-FileHash -LiteralPath $signed -Algorithm SHA256
