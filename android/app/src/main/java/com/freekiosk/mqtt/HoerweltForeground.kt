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
import android.view.accessibility.AccessibilityWindowInfo
import com.freekiosk.FreeKioskAccessibilityService

/** Window metadata only. Usage events are a diagnostic hint, never a billing sample. */
internal class HoerweltForeground(private val context: Context) {
    data class Observation(
        val interactive: Boolean, val locked: Boolean, val kiosk: Boolean,
        val packageName: String?, val source: String, val reliable: Boolean,
        val accessibility: Boolean, val usageAccess: Boolean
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
        fun result(pkg: String?, source: String, confirmed: Boolean = false) =
            Observation(interactive, locked, kiosk, pkg, source, confirmed, service != null, usage)
        if (!interactive || locked) return result(null, if (locked) "locked" else "screen_off")
        if (!kiosk) return result(null, "parent_or_unlocked_kiosk")
        if (service != null) {
            val windows = runCatching { service.windows }.getOrNull().orEmpty()
            val active = windows.firstOrNull { it.isActive } ?: windows.firstOrNull { it.isFocused }
            if (active != null && active.type != AccessibilityWindowInfo.TYPE_APPLICATION)
                return result(null, "system_window", true)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                windows.any { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && it.isInPictureInPictureMode })
                return result(null, "multiple_windows")
            val candidates = windows.filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION }
                .mapNotNull { window -> runCatching { window.root?.packageName?.toString() }.getOrNull() }
                .toSet()
            if (candidates.size > 1) return result(null, "multiple_windows")
            val pkg = runCatching { active?.root?.packageName?.toString() }.getOrNull()
            if (pkg != null) return result(pkg, "accessibility_window", true)
        }
        val hint = if (usage && includeUsageHint) usageHint() else null
        return result(hint, if (hint == null) "unconfirmed" else "usage_events_hint")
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
