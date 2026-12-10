package com.freekiosk

import android.Manifest
import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import org.json.JSONObject

/** The pilot can only be opened locally from the PIN-protected settings. No grant survives process startup. */
internal object HoerweltTeams {
    const val PACKAGE = "com.microsoft.teams"
    private const val PILOT_MS = 15 * 60_000L
    @Volatile private var expiresAt = 0L
    @Volatile private var pendingRevocation = false

    fun needsReconciliation(): Boolean = expiresAt != 0L || pendingRevocation

    fun active(now: Long = SystemClock.elapsedRealtime()): Boolean = inWindow(now, expiresAt)

    fun inWindow(now: Long, end: Long): Boolean = end > 0 && now < end

    fun visiblePackages(packages: Array<String>, pilotActive: Boolean): Array<String> =
        if (pilotActive) packages else packages.filterNot { it == PACKAGE }.toTypedArray()

    private fun dpm(context: Context) = context.getSystemService(DevicePolicyManager::class.java)
    private fun admin(context: Context) = ComponentName(context, DeviceAdminReceiver::class.java)

    fun status(context: Context): JSONObject {
        val pm = context.packageManager
        @Suppress("DEPRECATION")
        val app = runCatching { pm.getApplicationInfo(PACKAGE, 0) }.getOrNull()
        fun grant(permission: String) = if (app == null) JSONObject.NULL else
            pm.checkPermission(permission, PACKAGE) == PackageManager.PERMISSION_GRANTED
        @Suppress("DEPRECATION")
        val play = app != null && runCatching { pm.getInstallerPackageName(PACKAGE) }.getOrNull() == "com.android.vending"
        return JSONObject().put("installed", app != null).put("enabled", app?.enabled == true)
            .put("play_install", play).put("supervised", active() && dpm(context)?.isLockTaskPermitted(PACKAGE) == true)
            .put("microphone", grant(Manifest.permission.RECORD_AUDIO))
            .put("camera", grant(Manifest.permission.CAMERA))
            .put("notifications", if (Build.VERSION.SDK_INT >= 33) grant(Manifest.permission.POST_NOTIFICATIONS) else JSONObject.NULL)
            .put("battery_exempt", if (app == null) JSONObject.NULL else
                context.getSystemService(PowerManager::class.java)?.isIgnoringBatteryOptimizations(PACKAGE) ?: JSONObject.NULL)
    }

    fun openWindow(context: Context): String? {
        val status = status(context)
        if (!status.optBoolean("installed") || !status.optBoolean("enabled")) return "teams_unavailable"
        if (!status.optBoolean("play_install")) return "teams_source_unconfirmed"
        val owner = dpm(context) ?: return "kiosk_unavailable"
        val am = context.getSystemService(ActivityManager::class.java)
        if (!owner.isDeviceOwnerApp(context.packageName) ||
            am?.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_LOCKED ||
            !owner.isLockTaskPermitted(context.packageName)) return "kiosk_not_locked"
        expiresAt = SystemClock.elapsedRealtime() + PILOT_MS
        return try {
            val admin = admin(context)
            owner.setHoerweltLockTaskPackages(context, admin, owner.getLockTaskPackages(admin) + PACKAGE)
            if (owner.isLockTaskPermitted(PACKAGE)) null else {
                closeWindow(context)
                "kiosk_not_permitted"
            }
        } catch (_: Exception) {
            closeWindow(context)
            "kiosk_not_permitted"
        }
    }

    fun closeWindow(context: Context): Boolean {
        expiresAt = 0
        val closed = runCatching {
            val owner = dpm(context)
            if (owner != null && owner.isDeviceOwnerApp(context.packageName)) {
                val admin = admin(context)
                val packages = owner.getLockTaskPackages(admin)
                if (PACKAGE in packages) {
                    // Preserve every other package exactly as currently configured.
                    owner.setLockTaskPackages(admin, visiblePackages(packages, false))
                }
            }
            owner?.isLockTaskPermitted(PACKAGE) != true
        }.getOrDefault(false)
        pendingRevocation = !closed
        return closed
    }
}
