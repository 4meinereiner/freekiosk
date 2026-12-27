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

    fun childFeatures(sdk: Int, configuredFeatures: Int, homeResolvesToHoerwelt: Boolean = false): Int {
        val features = if (sdk >= Build.VERSION_CODES.P && homeResolvesToHoerwelt) {
            configuredFeatures or DevicePolicyManager.LOCK_TASK_FEATURE_HOME
        } else {
            configuredFeatures
        }
        return if (sdk >= Build.VERSION_CODES.R) {
            features or DevicePolicyManager.LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK
        } else {
            features
        }
    }

    /** Only add Home independently of notifications when Android resolves Home to our UI.
     * A chooser, the OEM launcher or the transparent HomeActivity must not qualify.
     * No additional packages are allowlisted. Direct Boot does not use this path.
     */
    @Suppress("DEPRECATION")
    fun homeResolvesToHoerwelt(context: Context): Boolean = runCatching {
        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val activity = context.packageManager.resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo
        activity != null && activity.packageName == context.packageName && activity.name == MainActivity::class.java.name
    }.getOrDefault(false)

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

internal fun DevicePolicyManager.setHoerweltLockTaskFeatures(
    admin: ComponentName,
    features: Int,
    context: Context? = null,
) {
    val home = context?.let(HoerweltLockTaskPolicy::homeResolvesToHoerwelt) ?: false
    setLockTaskFeatures(admin, HoerweltLockTaskPolicy.childFeatures(Build.VERSION.SDK_INT, features, home))
}

internal fun DevicePolicyManager.setHoerweltLockTaskPackages(
    context: Context,
    admin: ComponentName,
    packages: Array<String>,
) {
    val allowed = HoerweltLockTaskPolicy.childPackages(packages, HoerweltLockTaskPolicy.systemSettingsPackages(context))
    val desired = HoerweltTeams.visiblePackages(allowed, HoerweltTeams.active())
    // Do not tear down the pairing Activity on a redundant, unchanged whitelist refresh.
    // A real policy change still removes Settings, and the monitor closes the lease.
    val current = getLockTaskPackages(admin)
    val retainPairing = HoerweltPairingWindow.keepForUnchangedPolicy(context, current, desired)
    if (retainPairing) return // no DPM write is needed; current is already the desired list plus Settings
    if (HoerweltPairingWindow.PACKAGE in current) {
        android.util.Log.i("HoerweltPairing", "Normal policy update removes temporary Settings allowance")
    }
    setLockTaskPackages(admin, desired)
}
