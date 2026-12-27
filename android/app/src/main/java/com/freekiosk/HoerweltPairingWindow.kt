package com.freekiosk

import android.app.KeyguardManager
import android.app.admin.DevicePolicyManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.util.Log
import com.freekiosk.mqtt.HoerweltWindowPolicy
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
    const val PACKAGE = HoerweltPairingPolicy.SETTINGS
    const val SAMSUNG_DIALOG = HoerweltPairingPolicy.SAMSUNG
    const val AOSP_DIALOG = HoerweltPairingPolicy.AOSP
    const val MAX_MS = 45_000L
    private val handler by lazy { Handler(Looper.getMainLooper()) }
    private var cleanupNeeded = true
    private var context: Context? = null
    private var device: BluetoothDevice? = null
    private var until = 0L
    private val exactIds = mutableSetOf<Int>()
    private val dialogIds = mutableSetOf<Int>()
    private val transition = HoerweltPairingPolicy.Transition()
    private var seenDialog = false
    private var beganWall = 0L
    private var lastSource: String? = null
    private val timeout = Runnable { context?.let { revoke(it, "timeout") } }

    fun exactDialog(pkg: String?, cls: String?) = HoerweltPairingPolicy.exact(pkg, cls)

    fun within(now: Long, end: Long) = HoerweltPairingPolicy.within(now, end)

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
        beganWall = System.currentTimeMillis()
        handler.postDelayed(timeout, MAX_MS)
        val success = runCatching {
            val current = owner.getLockTaskPackages(admin(c))
            val normal = HoerweltLockTaskPolicy.childPackages(current, HoerweltLockTaskPolicy.systemSettingsPackages(c))
            owner.setLockTaskPackages(admin(c), (normal + PACKAGE).distinct().toTypedArray())
            owner.isLockTaskPermitted(PACKAGE)
        }.getOrDefault(false)
        Log.i("HoerweltPairing", "Temporary Settings allowance opened=$success; max_ms=$MAX_MS")
        if (!success) revoke(c, "grant_failed")
        return success
    }

    /** Also reconciles a persisted Android package allowance after process death. */
    fun revoke(c: Context, reason: String = "lifecycle"): Boolean {
        if (!BuildConfig.HOERWELT_MANAGED_BUILD) return true
        if (!cleanupNeeded && until == 0L) return true
        if (until != 0L) Log.i("HoerweltPairing", "Revoke pairing allowance: $reason, last_source=$lastSource")
        handler.removeCallbacks(timeout)
        until = 0L
        exactIds.clear()
        dialogIds.clear()
        transition.confirmed()
        seenDialog = false
        beganWall = 0L
        lastSource = null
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
        !c.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE).getBoolean("child_device_locked", false) &&
        c.getSystemService(PowerManager::class.java)?.isInteractive == true &&
        c.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == false

    /** Only an idempotent normal-policy refresh may retain the existing grant.
     * Any actual policy change, off-main caller or expired/locked lease removes it.
     */
    fun keepForUnchangedPolicy(c: Context, current: Array<String>, desired: Array<String>): Boolean =
        Looper.myLooper() == Looper.getMainLooper() && PACKAGE in current &&
            current.filterNot { it == PACKAGE }.toSet() == desired.toSet() &&
            active(c) && bonding()

    private fun bonding() = runCatching { device?.bondState == BluetoothDevice.BOND_BONDING }.getOrDefault(false)

    /** Accessibility emits both Activity and generic Dialog/widget events during Samsung's launch.
     * Record evidence, but do not revoke for a non-foreground event. The live window snapshot
     * is reconciled on the monitor's main looper after the event (200ms).
     */
    fun windowChanged(c: Context, pkg: String?, cls: String?, windowId: Int) {
        if (until == 0L) return
        if (!active(c)) { revoke(c, "inactive_on_window"); return }
        if (pkg != PACKAGE || windowId < 0 || !bonding()) return
        // Do not log view text, titles, Bluetooth names or addresses.
        Log.d("HoerweltPairing", "Settings window event class=$cls id=$windowId")
        if (exactDialog(pkg, cls)) exactIds.add(windowId)
        else if (HoerweltPairingPolicy.genericDialog(cls)) dialogIds.add(windowId)
        else if (cls == "com.android.settings.Settings" ||
            (cls != null && (cls.startsWith("com.android.settings.") ||
                cls.startsWith("com.samsung.android.settings.")) && cls.endsWith("Activity"))) {
            // An explicitly different Activity cannot inherit the pairing class of a reused window.
            exactIds.remove(windowId)
            dialogIds.remove(windowId)
            revoke(c, "other_settings_activity")
        }
    }

    /** The current Activity class can corroborate an OEM DialogFragment whose Accessibility
     * event reports only a framework Dialog. Never use usage history as foreground proof alone.
     */
    private fun resumedSettingsClass(c: Context): String? = runCatching {
        val now = System.currentTimeMillis()
        if (beganWall <= 0L || now < beganWall || now - beganWall > MAX_MS + 2_000L) return null
        val events = c.getSystemService(UsageStatsManager::class.java)?.queryEvents(beganWall, now) ?: return null
        val event = UsageEvents.Event()
        var resumed: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.packageName != PACKAGE) continue
            when (event.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> resumed = event.className
                UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED ->
                    if (resumed == event.className) resumed = null
            }
        }
        resumed
    }.getOrNull()

    fun sourceFor(c: Context, apps: List<HoerweltWindowPolicy.Window>, primaryId: Int?): String? {
        if (!active(c) || !bonding()) return null
        val resumed = resumedSettingsClass(c)
        return when (HoerweltPairingPolicy.evidence(c.packageName, apps, primaryId, exactIds, dialogIds, resumed)) {
            HoerweltPairingPolicy.Evidence.DIALOG -> "bluetooth_pairing_dialog"
            HoerweltPairingPolicy.Evidence.TRANSITION -> "bluetooth_pairing_transition"
            HoerweltPairingPolicy.Evidence.REJECT -> "bluetooth_pairing_reject"
            HoerweltPairingPolicy.Evidence.OWN -> null
        }
    }

    /** Return true only if this observation remains authorized after all revocation checks.
     * A 1.5 s uncertain transition is separate from the absolute 45 s deadline.
     */
    fun reconcile(c: Context, source: String, pkg: String?, lockedByParent: Boolean): Boolean {
        if (!BuildConfig.HOERWELT_MANAGED_BUILD) return false
        if (until == 0L || lockedByParent || !active(c)) {
            revoke(c, if (lockedByParent) "parent_lock" else "inactive_or_expired")
            return false
        }
        if (manager(c)?.isLockTaskPermitted(PACKAGE) != true) {
            revoke(c, "allowance_removed_by_policy")
            return false
        }
        if (source != lastSource) {
            Log.d("HoerweltPairing", "Observation source=$source package=$pkg")
            lastSource = source
        }
        if (source == "bluetooth_pairing_dialog" && bonding()) {
            seenDialog = true
            transition.confirmed()
            return true
        }
        if (source == "bluetooth_pairing_transition" && bonding()) {
            if (transition.allow(SystemClock.elapsedRealtime())) return true
            revoke(c, "transition_timeout")
            return false
        }
        if (pkg == c.packageName && !seenDialog && source != "bluetooth_pairing_reject") return false // wait for the OS dialog
        revoke(c, if (pkg == c.packageName) "returned_to_launcher" else "unverified_foreground:$source")
        return false
    }
}
