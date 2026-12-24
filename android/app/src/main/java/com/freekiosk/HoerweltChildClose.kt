package com.freekiosk

import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import java.util.concurrent.ConcurrentHashMap

/** Child-requested close is session-local, not a budget or a saved parent setting.
 * Android finishes locked tasks when their packages are removed from the Lock Task list.
 * Restore only the original permitted list; never enable Overview or exit Lock Task.
 */
internal object HoerweltChildClose {
    private val held = ConcurrentHashMap.newKeySet<String>()

    fun hold(packages: Set<String>) { held.addAll(packages) }
    fun opened(pkg: String) { held.remove(pkg) }
    fun isHeld(pkg: String): Boolean = pkg in held

    fun targets(allowed: Set<String>, requested: String, protectedPackages: Set<String>): Set<String> =
        (if (requested.isEmpty()) allowed else allowed.intersect(setOf(requested))) - protectedPackages

    fun reduced(original: Set<String>, targets: Set<String>, own: String): Set<String>? =
        if (own !in original || own in targets) null else original - targets

    // Called on the main looper with the child launcher in the foreground.
    fun finishTasks(context: Context, owner: DevicePolicyManager, targets: Set<String>): Boolean {
        fun locked() = context.getSystemService(ActivityManager::class.java)?.lockTaskModeState ==
            ActivityManager.LOCK_TASK_MODE_LOCKED
        if (!locked()) return false
        val admin = ComponentName(context, DeviceAdminReceiver::class.java)
        val before = owner.getLockTaskPackages(admin).toSet()
        val remaining = reduced(before, targets, context.packageName) ?: return false
        if (before == remaining) return targets.none { owner.isLockTaskPermitted(it) }
        var removed = false
        var restored = false
        try {
            owner.setHoerweltLockTaskPackages(context, admin, remaining.toTypedArray())
            removed = targets.none { owner.isLockTaskPermitted(it) } &&
                owner.isLockTaskPermitted(context.packageName) && locked()
        } catch (_: Exception) {
            // An Android/OEM policy failure must not be reported as a successful close.
        } finally {
            restored = runCatching {
                owner.setHoerweltLockTaskPackages(context, admin, before.toTypedArray())
                val expected = HoerweltTeams.visiblePackages(HoerweltLockTaskPolicy.childPackages(
                    before.toTypedArray(), HoerweltLockTaskPolicy.systemSettingsPackages(context)),
                    HoerweltTeams.active()).toSet()
                owner.getLockTaskPackages(admin).toSet() == expected
            }.getOrDefault(false)
        }
        if (!restored) android.util.Log.e("HoerweltChildClose", "Lock Task package restoration failed")
        return removed && restored && locked()
    }
}
