package com.freekiosk.mqtt

import android.app.ActivityManager
import android.app.KeyguardManager
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
import android.os.PowerManager
import com.freekiosk.HoerweltLockTaskPolicy
import com.freekiosk.HoerweltMediaControl
import com.freekiosk.HoerweltTeams
import com.freekiosk.MainActivity
import org.json.JSONArray

internal class HoerweltRemoteApps(private val context: Context) {
    fun allowedPackages(): Set<String> = readAllowedPackages().orEmpty()

    fun readAllowedPackages(): Set<String>? = runCatching {
        val keys = arrayOf("@kiosk_managed_apps", "@kiosk_display_mode", "@kiosk_external_app_mode",
            "@kiosk_external_app_package")
        val values = readHoerweltSettings(context, *keys)
        val apps = JSONArray(values[keys[0]] ?: "[]")
        buildSet {
            for (i in 0 until apps.length()) {
                val entry = apps.getJSONObject(i)
                val pkg = entry.optString("packageName")
                if (pkg == HoerweltTeams.PACKAGE || entry.optBoolean("showOnHomeScreen") ||
                    entry.optBoolean("launchOnBoot") || entry.optBoolean("keepAlive")) add(pkg)
            }
            if (values[keys[1]] == "external_app" && values[keys[2]] != "multi") {
                values[keys[3]]?.takeUnless { it == HoerweltTeams.PACKAGE }?.let { add(it) }
            }
        }.filterTo(mutableSetOf(), HoerweltMediaControl::validPackage)
    }.getOrNull()

    fun installed(pkg: String): Boolean = context.packageManager.getLaunchIntentForPackage(pkg) != null

    fun canAdvertise(packageName: String, observed: Set<String>): Boolean {
        val pm = context.packageManager
        if (pm.getLaunchIntentForPackage(packageName) == null) return false
        if (packageName in observed) return true
        // Future apps can be recognized before the first session if they expose a media service.
        return listOf("android.media.browse.MediaBrowserService", "androidx.media3.session.MediaLibraryService",
            "androidx.media3.session.MediaSessionService").any { action ->
            pm.queryIntentServices(Intent(action).setPackage(packageName), 0).isNotEmpty()
        }
    }

    fun open(packageName: String, launcher: MainActivity?): String? {
        val am = context.getSystemService(ActivityManager::class.java) ?: return "kiosk_unavailable"
        val dpm = context.getSystemService(DevicePolicyManager::class.java) ?: return "kiosk_unavailable"
        if (!dpm.isDeviceOwnerApp(context.packageName) ||
            am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_LOCKED ||
            !dpm.isLockTaskPermitted(packageName)) return "kiosk_not_permitted"
        if (HoerweltLockTaskPolicy.isSettingsPackage(packageName, HoerweltLockTaskPolicy.systemSettingsPackages(context))) {
            return "kiosk_not_permitted"
        }
        if (context.getSystemService(PowerManager::class.java)?.isInteractive != true ||
            context.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked != false) return "display_not_available"
        val launch = context.packageManager.getLaunchIntentForPackage(packageName) ?: return "app_not_installed"
        if (launcher == null || launcher.isFinishing || launcher.isDestroyed) return "launcher_unavailable"
        return try {
            launcher.startOverlayServiceFromNative(packageName)
            context.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            null
        } catch (_: Exception) {
            "android_launch_denied"
        }
    }
}

internal fun readHoerweltSettings(context: Context, vararg keys: String): Map<String, String> {
    val slots = keys.joinToString(",") { "?" }
    val values = mutableMapOf<String, String>()
    SQLiteDatabase.openDatabase(context.getDatabasePath("RKStorage").path, null,
        SQLiteDatabase.OPEN_READONLY).use { db ->
        db.rawQuery("SELECT key,value FROM catalystLocalStorage WHERE key IN ($slots)", arrayOf(*keys)).use { rows ->
            while (rows.moveToNext()) values[rows.getString(0)] = rows.getString(1)
        }
    }
    return values
}
