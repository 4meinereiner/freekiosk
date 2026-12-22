package com.freekiosk

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings

internal object HoerweltLockTaskPolicy {
    private const val ANDROID_SETTINGS_PACKAGE = "com.android.settings"

    /**
     * A managed device with a credential (or an indeterminate credential state)
     * must let Android complete the first unlock before the kiosk covers keyguard.
     * This is independent of the optional keyguard during an already-running kiosk.
     */
    fun waitForFirstUnlock(deviceSecure: Boolean?, userUnlocked: Boolean): Boolean =
        deviceSecure != false && !userUnlocked

    fun childFeatures(sdk: Int, configuredFeatures: Int): Int {
        return if (sdk >= Build.VERSION_CODES.R) {
            configuredFeatures or DevicePolicyManager.LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK
        } else {
            configuredFeatures
        }
    }

    fun isSettingsPackage(packageName: String, systemSettingsPackages: Set<String>): Boolean =
        packageName == ANDROID_SETTINGS_PACKAGE || packageName in systemSettingsPackages

    fun childPackages(packages: Array<String>, systemSettingsPackages: Set<String>): Array<String> =
        packages.filterNot { isSettingsPackage(it, systemSettingsPackages) }.distinct().toTypedArray()

    @Suppress("DEPRECATION")
    fun systemSettingsPackages(context: Context): Set<String> = context.packageManager
        .queryIntentActivities(
            Intent(Settings.ACTION_SETTINGS),
            PackageManager.MATCH_DEFAULT_ONLY or PackageManager.MATCH_SYSTEM_ONLY,
        )
        .mapNotNull { it.activityInfo?.packageName }
        .toSet()
}

internal fun DevicePolicyManager.setHoerweltLockTaskFeatures(admin: ComponentName, features: Int) {
    setLockTaskFeatures(admin, HoerweltLockTaskPolicy.childFeatures(Build.VERSION.SDK_INT, features))
}

internal fun DevicePolicyManager.setHoerweltLockTaskPackages(
    context: Context,
    admin: ComponentName,
    packages: Array<String>,
) {
    val allowed = HoerweltLockTaskPolicy.childPackages(packages, HoerweltLockTaskPolicy.systemSettingsPackages(context))
    setLockTaskPackages(admin, HoerweltTeams.visiblePackages(allowed, HoerweltTeams.active()))
}
