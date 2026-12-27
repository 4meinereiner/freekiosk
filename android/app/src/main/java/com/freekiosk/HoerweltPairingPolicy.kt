package com.freekiosk

import com.freekiosk.mqtt.HoerweltWindowPolicy.Window

/**
 * Pairing is deliberately a separate, bounded exception to the normal window policy.
 * Samsung creates a floating Activity plus a DialogFragment; only the primary application
 * window needs to be a verified pairing window, with passive lower windows behind it.
 */
internal object HoerweltPairingPolicy {
    const val TRANSITION_MS = 1_500L
    const val SETTINGS = "com.android.settings"
    const val SAMSUNG = "com.samsung.android.settings.bluetooth.SecBluetoothPairingDialog"
    const val AOSP = "com.android.settings.bluetooth.BluetoothPairingDialog"

    enum class Evidence { OWN, DIALOG, TRANSITION, REJECT }

    fun exact(pkg: String?, cls: String?) = pkg == SETTINGS && (cls == SAMSUNG || cls == AOSP)
    fun genericDialog(cls: String?) = cls == "android.app.Dialog" ||
        cls == "android.app.AlertDialog" || cls == "androidx.appcompat.app.AlertDialog"
    fun within(now: Long, end: Long) = end > 0 && now < end

    fun evidence(
        own: String, apps: List<Window>, primaryId: Int?, exactIds: Set<Int>,
        dialogIds: Set<Int>, resumedSettingsClass: String?,
    ): Evidence {
        // A live Settings activity other than the two verified classes is never an exception.
        if (apps.any { it.pkg != null && it.pkg != own && it.pkg != SETTINGS }) return Evidence.REJECT
        if (apps.any { it.pkg == SETTINGS } && resumedSettingsClass != null &&
            !exact(SETTINGS, resumedSettingsClass)) return Evidence.REJECT
        val primary = apps.singleOrNull { it.id == primaryId } ?: return Evidence.TRANSITION
        if (primary.pkg == own && apps.all { it.pkg == own }) return Evidence.OWN
        if (primary.pkg != SETTINGS) return Evidence.TRANSITION
        // Android may expose the invisible Activity window separately from the actual dialog.
        // Another active/focused app or a window above the primary is not a trusted stack.
        val behind = apps.filter { it.id != primary.id }
        if (behind.any { it.active || it.focused || it.layer >= primary.layer }) return Evidence.TRANSITION
        if (behind.any { it.pkg == null &&
            it.bounds.right > it.bounds.left && it.bounds.bottom > it.bounds.top }) return Evidence.TRANSITION
        val exactPrimary = primary.id in exactIds
        val exactBehindDialog = primary.id in dialogIds &&
            behind.any { it.pkg == SETTINGS && it.id in exactIds }
        // Usage events corroborate the Activity class, never replace the live Settings
        // foreground/window checks or become a billing sample.
        val exactResumed = exact(SETTINGS, resumedSettingsClass)
        return if (exactPrimary || exactBehindDialog || exactResumed) Evidence.DIALOG else Evidence.TRANSITION
    }

    /** A single transition cannot be extended by repeated ambiguous events. */
    class Transition {
        private var since: Long? = null
        fun allow(now: Long): Boolean {
            val start = since ?: now.also { since = it }
            return now >= start && now - start < TRANSITION_MS
        }
        fun confirmed() { since = null }
    }
}
