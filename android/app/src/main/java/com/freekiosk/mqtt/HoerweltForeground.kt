package com.freekiosk.mqtt

import android.app.ActivityManager
import android.app.AppOpsManager
import android.app.KeyguardManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.graphics.Rect
import android.view.accessibility.AccessibilityWindowInfo
import com.freekiosk.FreeKioskAccessibilityService
import com.freekiosk.HoerweltPairingWindow

/** Window metadata only. Usage events are a diagnostic hint, never a billing sample. */
internal class HoerweltForeground(private val context: Context) {
    data class Observation(
        val interactive: Boolean, val locked: Boolean, val kiosk: Boolean,
        val packageName: String?, val source: String, val reliable: Boolean,
        val accessibility: Boolean, val usageAccess: Boolean,
        val candidatePackage: String? = null, val windowDetails: List<String> = emptyList()
    )

    fun read(includeUsageHint: Boolean = false): Observation {
        val interactive = context.getSystemService(PowerManager::class.java)?.isInteractive == true
        val locked = context.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked != false
        val kiosk = isRestrictedKiosk(context)
        val service = FreeKioskAccessibilityService.instance
        val ops = context.getSystemService(AppOpsManager::class.java)
        @Suppress("DEPRECATION")
        val usage = ops?.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(),
            context.packageName) == AppOpsManager.MODE_ALLOWED
        fun result(pkg: String?, source: String, confirmed: Boolean = false,
                   candidate: String? = pkg, details: List<String> = emptyList()) =
            Observation(interactive, locked, kiosk, pkg, source, confirmed, service != null, usage, candidate, details)
        if (!interactive || locked) return result(null, if (locked) "locked" else "screen_off")
        if (!kiosk) return result(null, "parent_or_unlocked_kiosk")
        if (service == null) return result(null, "accessibility_unavailable")
        val windows = runCatching { service.windows }.getOrNull()
        if (!windows.isNullOrEmpty()) {
            val active = windows.firstOrNull { it.isActive } ?: windows.firstOrNull { it.isFocused }
            val live = runCatching { service.rootInActiveWindow?.let { root ->
                root.windowId to root.packageName?.toString()?.takeIf { it.isNotBlank() }
            } }.getOrNull()
            val liveId = live?.first
            val livePackage = live?.second
            val primary = active ?: windows.singleOrNull { it.id == liveId }
            val apps = windows.filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION }.map { window ->
                val fromWindow = runCatching { window.root?.packageName?.toString() }.getOrNull()
                    ?.takeIf { it.isNotBlank() }
                val fromLive = livePackage.takeIf { liveId == window.id }
                val pkg = if (fromWindow != null && fromLive != null && fromWindow != fromLive) null
                    else fromWindow ?: fromLive
                val bounds = Rect().also { window.getBoundsInScreen(it) }
                HoerweltWindowPolicy.Window(window.id, window.layer, pkg, window.isActive, window.isFocused,
                    HoerweltWindowPolicy.Bounds(bounds.left, bounds.top, bounds.right, bounds.bottom))
            }
            val candidate = apps.singleOrNull { it.id == primary?.id }?.pkg
            // No titles, view texts, URLs or content; local metadata only.
            val details = windows.take(12).map { window ->
                val app = apps.firstOrNull { it.id == window.id }
                "${app?.pkg ?: "?"} id=${window.id} type=${window.type} layer=${window.layer}" +
                    " active=${window.isActive} focus=${window.isFocused} bounds=${app?.bounds ?: "-"}"
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                windows.any { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && it.isInPictureInPictureMode })
                return result(null, "picture_in_picture", candidate = candidate, details = details)
            if (active != null && active.type != AccessibilityWindowInfo.TYPE_APPLICATION)
                return result(null, "system_window", true, candidate, details)
            val dialog = apps.singleOrNull { it.id == primary?.id }
            if (dialog != null && HoerweltPairingWindow.allowsDialog(context, dialog.id, dialog.pkg) &&
                apps.all { it.id == dialog.id || (it.pkg == context.packageName &&
                    it.layer < dialog.layer && !it.active && !it.focused) })
                return result(dialog.pkg, "bluetooth_pairing_dialog", true, details = details)
            val checked = HoerweltWindowPolicy.classify(apps, primary?.id)
            return result(checked.pkg, checked.source, checked.reliable, candidate, details)
        }
        val hint = if (usage && includeUsageHint) usageHint() else null
        val source = when {
            hint != null -> "usage_events_hint"
            windows == null -> "window_query_failed"
            windows.isEmpty() -> "windows_empty"
            else -> "active_application_unconfirmed"
        }
        return result(hint, source)
    }

    private fun usageHint(): String? = runCatching {
        val now = System.currentTimeMillis()
        val manager = context.getSystemService(UsageStatsManager::class.java) ?: return null
        val recent = manager.queryEvents(now - 5_000L, now) ?: return null
        val event = UsageEvents.Event()
        var candidate: String? = null
        while (recent.hasNextEvent()) {
            recent.getNextEvent(event)
            when (event.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> candidate = event.packageName
                UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED ->
                    if (candidate == event.packageName) candidate = null
            }
        }
        candidate
    }.getOrNull()
}

internal fun isRestrictedKiosk(context: Context): Boolean =
    context.getSystemService(ActivityManager::class.java)?.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_LOCKED
