package com.freekiosk

import android.app.KeyguardManager
import android.app.admin.DevicePolicyManager
import android.bluetooth.BluetoothDevice
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import com.freekiosk.mqtt.isRestrictedKiosk

/**
 * Android grants packages, not activities, in Lock Task. This is a bounded OEM exception,
 * not a component-level OS security boundary. Only an intentional local bond can open it.
 * The active lease is never persisted; normal policy is restored at boot/service start.
 * Calls run on the main looper (accessibility, Bluetooth receiver, monitor).
 */
internal object HoerweltPairingWindow {
    const val PACKAGE = "com.android.settings"
    const val SAMSUNG_DIALOG = "com.samsung.android.settings.bluetooth.SecBluetoothPairingDialog"
    const val AOSP_DIALOG = "com.android.settings.bluetooth.BluetoothPairingDialog"
    const val MAX_MS = 45_000L
    private val handler by lazy { Handler(Looper.getMainLooper()) }
    private var cleanupNeeded = true
    private var context: Context? = null
    private var device: BluetoothDevice? = null
    private var until = 0L
    private var dialogWindowId: Int? = null
    private val timeout = Runnable { context?.let(::revoke) }

    fun exactDialog(pkg: String?, cls: String?) = pkg == PACKAGE &&
        cls in setOf(SAMSUNG_DIALOG, AOSP_DIALOG)

    fun within(now: Long, end: Long) = end > 0 && now < end

    private fun manager(c: Context) = c.getSystemService(DevicePolicyManager::class.java)
    private fun admin(c: Context) = ComponentName(c, DeviceAdminReceiver::class.java)

    fun begin(c: Context, target: BluetoothDevice): Boolean {
        if (!BuildConfig.HOERWELT_MANAGED_BUILD || !isRestrictedKiosk(c) ||
            !FreeKioskAccessibilityService.isRunning() || !MainActivity.kioskScreenActive ||
            c.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE).getBoolean("child_device_locked", false) ||
            !revoke(c)) return false
        val owner = manager(c) ?: return false
        if (!owner.isDeviceOwnerApp(c.packageName)) return false
        val app = c.applicationContext
        cleanupNeeded = true
        context = app
        device = target
        until = SystemClock.elapsedRealtime() + MAX_MS
        dialogWindowId = null
        handler.postDelayed(timeout, MAX_MS)
        val success = runCatching {
            val current = owner.getLockTaskPackages(admin(c))
            val normal = HoerweltLockTaskPolicy.childPackages(current, HoerweltLockTaskPolicy.systemSettingsPackages(c))
            owner.setLockTaskPackages(admin(c), (normal + PACKAGE).distinct().toTypedArray())
            owner.isLockTaskPermitted(PACKAGE)
        }.getOrDefault(false)
        if (!success) revoke(c)
        return success
    }

    /** Also reconciles a persisted Android package allowance after process death. */
    fun revoke(c: Context): Boolean {
        if (!BuildConfig.HOERWELT_MANAGED_BUILD) return true
        if (!cleanupNeeded && until == 0L) return true
        handler.removeCallbacks(timeout)
        until = 0L
        dialogWindowId = null
        device = null
        context = null
        val owner = manager(c) ?: return false
        if (!owner.isDeviceOwnerApp(c.packageName)) return false
        val revoked = runCatching {
            val current = owner.getLockTaskPackages(admin(c))
            if (PACKAGE in current) owner.setLockTaskPackages(admin(c), current.filterNot { it == PACKAGE }.toTypedArray())
            !owner.isLockTaskPermitted(PACKAGE)
        }.getOrElse {
            android.util.Log.e("HoerweltPairing", "Cannot revoke temporary pairing allowance", it)
            false
        }
        cleanupNeeded = !revoked
        return revoked
    }

    private fun active(c: Context): Boolean = within(SystemClock.elapsedRealtime(), until) &&
        isRestrictedKiosk(c) && MainActivity.kioskScreenActive &&
        FreeKioskAccessibilityService.isRunning() &&
        c.getSystemService(PowerManager::class.java)?.isInteractive == true &&
        c.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == false

    /** A settings class name alone is insufficient: require an actual pending bond and window id. */
    fun windowChanged(c: Context, pkg: String?, cls: String?, windowId: Int) {
        if (until == 0L) return
        if (!active(c)) { revoke(c); return }
        if (pkg == c.packageName && dialogWindowId == null) return
        val bonding = runCatching { device?.bondState == BluetoothDevice.BOND_BONDING }.getOrDefault(false)
        if (exactDialog(pkg, cls) && windowId >= 0 && bonding) {
            dialogWindowId = windowId
        } else revoke(c)
    }

    fun allowsDialog(c: Context, windowId: Int, pkg: String?): Boolean =
        active(c) && pkg == PACKAGE && dialogWindowId == windowId &&
            runCatching { device?.bondState == BluetoothDevice.BOND_BONDING }.getOrDefault(false)

    /** Called even without accessibility events, including screen-off and process restart. */
    fun reconcile(c: Context, source: String, pkg: String?, lockedByParent: Boolean) {
        if (!BuildConfig.HOERWELT_MANAGED_BUILD) return
        if (until == 0L || lockedByParent || !active(c)) { revoke(c); return }
        if (source == "bluetooth_pairing_dialog") return
        if (pkg == c.packageName && dialogWindowId == null) return
        revoke(c)
    }
}
