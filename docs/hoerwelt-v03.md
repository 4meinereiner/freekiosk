# Hörwelt V0.3 (separate test branch)

## Identity and shared budget
- User-provided MQTT device name is a display name, not a routing key. Prefix is freekiosk-test/hoerwelt-<deviceId>; Android ID + package variant suffix distinguishes devices and builds. If Android ID unavailable, locally persisted UUID. No common fixed topic.
- On each device, total daily listening time is the union of observed PLAYING intervals across all media sessions, not the sum of each app. Per-app limits remain independent. Zero means unlimited. All observed media sessions are included, including apps not intended for children; later allowlist possible.
- Global limit and global manual block are separate from app limit and app manual block. No automatic resume. Local rules act only while monitor runs and notification permission is available. Generic commands can still briefly start a blocked app. Not a security-grade lock.
- New MQTT state: media/device/state; commands set/device/limit_minutes (integer 0–1440) and set/device/blocked (ON/OFF), not retained. HA main device gets total listening, observed gap, permission and effective rule sensors, total limit and manual global block.
- Sampling gaps >15 s after a known playing sample are excluded, counted as observed gap duration, not inferred listening. Process death/permission-loss gaps and midnight-crossing samples may not be measured. All counters are estimates, not proof of audio output.
- Device/app names and entity IDs must be verified in HA. Multiple physical devices require separate MQTT permissions if desired. Test with two phones and simultaneous sessions.

## Stable signing (owner action required)
Never paste keys/passwords into chat, commit them, or publish them as artifacts. Generate and back up a private JKS offline on your PC. Example keytool command (passwords prompted):
```
keytool -genkeypair -storetype JKS -keystore hoerwelt-release.jks -alias hoerwelt -keyalg RSA -keysize 3072 -validity 10000
keytool -list -v -keystore hoerwelt-release.jks -alias hoerwelt
```
In GitHub repository Settings > Secrets and variables > Actions, create repository secrets HOERWELT_KEYSTORE_B64 (base64 of JKS bytes), HOERWELT_STORE_PASSWORD, HOERWELT_KEY_PASSWORD, HOERWELT_KEY_ALIAS and variable HOERWELT_CERT_SHA256 (certificate SHA-256 from keytool, colon-separated or plain hex). Use strong random passwords without line breaks or properties escape characters (e.g. hex); secure backups required. On Windows PowerShell copy base64 directly to clipboard with [Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path .\hoerwelt-release.jks).Path)) | Set-Clipboard; clear clipboard afterward. Review workflow and dependencies before granting signing secrets; protect repository write access. Never use public debug keystore for stable builds.
CI uses a distinct stable package com.freekiosk.hoerwelt.v03 only with complete configuration and matching certificate. No secrets: disposable signed APK com.freekiosk.hoerwelt.v03.test (cannot update next disposable build). Incomplete config fails closed. Stable future builds must use same key, package and increasing versionCode. This does not sign or upgrade existing V0.2 or original FreeKiosk; one initial reconfiguration is unavoidable. No key generated/uploaded by assistant.
