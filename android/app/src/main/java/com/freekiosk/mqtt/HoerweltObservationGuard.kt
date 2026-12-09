package com.freekiosk.mqtt

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import com.freekiosk.DeviceAdminReceiver

/** Device Owner fallback when the ordinary, session-scoped enforcement has no reliable evidence. */
internal class HoerweltObservationGuard(private val context: Context, private val prefs: SharedPreferences) {
    private val key = "time_observation_suspended"
    private val admin = ComponentName(context, DeviceAdminReceiver::class.java)
    var failures: Set<String> = emptySet()
        private set

    fun reconcile(required: Set<String>) {
        val tracked = prefs.getStringSet(key, emptySet()).orEmpty().toMutableSet()
        if (required.isEmpty() && tracked.isEmpty()) { failures = emptySet(); return }
        val manager = context.getSystemService(DevicePolicyManager::class.java)
        if (manager?.isDeviceOwnerApp(context.packageName) != true) {
            failures = required + tracked
            return
        }
        fun save() = prefs.edit().putStringSet(key, tracked.toSet()).commit()
        val denied = mutableSetOf<String>()
        for (pkg in tracked - required) {
            val released = runCatching {
                val installed = context.packageManager.getLaunchIntentForPackage(pkg) != null ||
                    manager.isPackageSuspended(admin, pkg)
                !installed || manager.setPackagesSuspended(admin, arrayOf(pkg), false).isEmpty()
            }.getOrElse { it is android.content.pm.PackageManager.NameNotFoundException }
            if (released) {
                tracked.remove(pkg)
                if (!save()) denied.add(pkg)
            } else denied.add(pkg)
        }
        for (pkg in required) {
            val suspended = runCatching {
                if (manager.isPackageSuspended(admin, pkg)) return@runCatching true
                // Journal ownership before changing Android policy so a process restart can undo it.
                tracked.add(pkg)
                if (!save()) return@runCatching false
                manager.setPackagesSuspended(admin, arrayOf(pkg), true).isEmpty()
            }.getOrDefault(false)
            if (!suspended) denied.add(pkg)
        }
        failures = denied
    }
}
