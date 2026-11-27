# Hoerwelt parallel media test

This is a disposable test build, NOT a replacement for the existing Device Owner app.

- Package: com.freekiosk.hoerwelt.test; Kotlin namespace remains com.freekiosk.
- No HOME filter, Device Admin provisioning or boot receiver. Accessibility disabled.
- MQTT controls: media only. Separate device ID and topic prefix freekiosk-test/hoerwelt-test.
- Do not activate kiosk/lock mode or REST/cloud access. Use the original app as launcher.
- Install with adb install app-release.apk (no uninstall or reset of original).
- Launch with adb shell am start -n com.freekiosk.hoerwelt.test/com.freekiosk.MainActivity.
- Set the local broker and MQTT credentials manually, ideally a temporary restricted broker user.
- Grant notification access only for targeted media session commands. System-wide media keys do not require it.
- Listen on freekiosk-test/hoerwelt-test/media_result before sending commands.
- Global: publish PRESS (non-retained) to set/media_pause, set/media_play, set/media_stop or set/remote_playpause.
- Targeted: publish {"package":"de.ph1b.audiobook","action":"status","request_id":"test-1"} to set/media_control.
- Repeat with action pause/play/stop if supported. Query status after each command.
- Verify with Voice foreground, background, and screen off. A successful dispatch alone is not proof of playback.
- Test APK uses a disposable private CI signing key. Subsequent test builds require uninstalling ONLY com.freekiosk.hoerwelt.test first. Never remove com.freekiosk.
- Cleanup: revoke notification access, disconnect MQTT, adb uninstall com.freekiosk.hoerwelt.test. Retained HA test discovery entries may need separate cleanup.
- App suspension and Device Owner functions are not tested by this build.
