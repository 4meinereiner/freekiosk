package com.freekiosk

import android.Manifest
import android.app.KeyguardManager
import android.app.admin.DevicePolicyManager
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.freekiosk.mqtt.isRestrictedKiosk

/** Child-only audio accessory policy. Bluetooth class/UUID are hints, not identity or trust. */
internal object HoerweltBluetoothPolicy {
    private val audioClasses = setOf(
        BluetoothClass.Device.AUDIO_VIDEO_WEARABLE_HEADSET,
        BluetoothClass.Device.AUDIO_VIDEO_HANDSFREE,
        BluetoothClass.Device.AUDIO_VIDEO_HEADPHONES,
        BluetoothClass.Device.AUDIO_VIDEO_LOUDSPEAKER,
        BluetoothClass.Device.AUDIO_VIDEO_PORTABLE_AUDIO,
        BluetoothClass.Device.AUDIO_VIDEO_HIFI_AUDIO,
    )
    private val audioUuids = setOf("0000110b", "0000111e", "0000184e", "00001850")
    fun audioDevice(major: Int?, deviceClass: Int?, uuids: List<String>): Boolean {
        if (major != null && major in setOf(BluetoothClass.Device.Major.PERIPHERAL,
                BluetoothClass.Device.Major.COMPUTER, BluetoothClass.Device.Major.PHONE)) return false
        return (deviceClass != null && deviceClass in audioClasses) || uuids.any { uuid ->
            audioUuids.any { uuid.equals("$it-0000-1000-8000-00805f9b34fb", ignoreCase = true) }
        }
    }

    /** Unknown means the available profile proxies cannot establish the connection state. */
    fun connectionState(states: List<Int>): String = when {
        BluetoothProfile.STATE_CONNECTED in states -> "connected"
        BluetoothProfile.STATE_CONNECTING in states -> "connecting"
        BluetoothProfile.STATE_DISCONNECTING in states -> "disconnecting"
        BluetoothProfile.STATE_DISCONNECTED in states -> "disconnected"
        else -> "unknown"
    }
}

/**
 * Local dialog lease; all Bluetooth access is serialized on the main looper.
 * Only a bounded pairing-window policy exception; no Settings intents or automatic pairing confirmation,
 * remotely accessible commands, or cached successful connection claims.
 */
internal class HoerweltBluetoothAudio(private val context: ReactApplicationContext) {
    private val handler = Handler(Looper.getMainLooper())
    private var lease: Int? = null
    private var receiver: BroadcastReceiver? = null
    private var scanning = false
    private val found = linkedMapOf<String, BluetoothDevice>()
    private val proxies = mutableMapOf<Int, BluetoothProfile>()
    private var profileEpoch = 0
    private var profilesRequested = false
    private var message: String? = null
    private data class Pending(val action: String, val address: String, val until: Long)
    private var pending: Pending? = null
    // An OS pairing request may outlive the dialog; respect its timeout even after closing.
    private var pairing: Pending? = null
    private val adapter: BluetoothAdapter?
        get() = context.getSystemService(BluetoothManager::class.java)?.adapter

    private fun permitted(): Boolean =
        BuildConfig.HOERWELT_MANAGED_BUILD &&
            (context.currentActivity as? MainActivity)?.hasWindowFocus() == true &&
            MainActivity.kioskScreenActive && isRestrictedKiosk(context) &&
            context.getSystemService(DevicePolicyManager::class.java)?.isDeviceOwnerApp(context.packageName) == true &&
            context.getSystemService(PowerManager::class.java)?.isInteractive == true &&
            context.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == false

    private fun granted(permission: String) =
        ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

    private fun hasConnect() = Build.VERSION.SDK_INT < 31 || granted(Manifest.permission.BLUETOOTH_CONNECT)
    private fun hasScan() = if (Build.VERSION.SDK_INT >= 31) granted(Manifest.permission.BLUETOOTH_SCAN)
        else granted(Manifest.permission.ACCESS_FINE_LOCATION)

    private fun audio(device: BluetoothDevice): Boolean = runCatching {
        val klass = device.bluetoothClass
        HoerweltBluetoothPolicy.audioDevice(klass?.majorDeviceClass, klass?.deviceClass,
            device.uuids.orEmpty().map { it.uuid.toString() })
    }.getOrDefault(false)

    private fun profiles(target: BluetoothAdapter) {
        if (profilesRequested) return
        profilesRequested = true
        val epoch = ++profileEpoch
        val ids = mutableListOf(BluetoothProfile.A2DP)
        if (Build.VERSION.SDK_INT >= 33) ids.add(BluetoothProfile.LE_AUDIO)
        for (id in ids) runCatching {
            target.getProfileProxy(context, object : BluetoothProfile.ServiceListener {
                override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
                    handler.post {
                    if (lease != null && epoch == profileEpoch) {
                        proxies.put(profile, proxy)?.let { old ->
                            if (old !== proxy) runCatching { target.closeProfileProxy(profile, old) }
                        }
                    } else runCatching { target.closeProfileProxy(profile, proxy) }
                    }
                }
                override fun onServiceDisconnected(profile: Int) {
                    handler.post { if (epoch == profileEpoch) proxies.remove(profile) }
                }
            }, id)
        }
    }

    private fun state(device: BluetoothDevice): String = HoerweltBluetoothPolicy.connectionState(
        proxies.filterKeys { profile ->
            when (device.type) {
                BluetoothDevice.DEVICE_TYPE_CLASSIC -> profile == BluetoothProfile.A2DP
                BluetoothDevice.DEVICE_TYPE_LE -> profile == BluetoothProfile.LE_AUDIO
                else -> true
            }
        }.values.mapNotNull { proxy -> runCatching { proxy.getConnectionState(device) }.getOrNull() }
    )

    private fun row(device: BluetoothDevice, bonded: Boolean): WritableMap = Arguments.createMap().apply {
        putString("address", device.address)
        putString("name", device.name?.trim()?.take(100)?.takeIf { it.isNotBlank() } ?: "Bluetooth-Audiogerät")
        putString("connection", if (bonded) state(device) else "unknown")
    }

    private fun onMain(promise: Promise, block: () -> Any?) {
        handler.post {
            try { promise.resolve(block()) }
            catch (_: SecurityException) { promise.reject("permission", "Bluetooth-Berechtigung fehlt") }
            catch (_: Exception) { promise.reject("unavailable", "Bluetooth ist gerade nicht verfügbar") }
        }
    }

    fun open(id: Int, promise: Promise) = onMain(promise) {
        check(permitted())
        release()
        lease = id
        receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context, intent: Intent) {
                if (lease != id) return
                when (intent.action) {
                    BluetoothDevice.ACTION_FOUND -> {
                        if (!scanning || !hasConnect() || !permitted()) return
                        @Suppress("DEPRECATION")
                        val device = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE) ?: return
                        if (audio(device) && found.size < 60) found[device.address] = device
                    }
                    BluetoothDevice.ACTION_BOND_STATE_CHANGED -> {
                        @Suppress("DEPRECATION")
                        val device = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE) ?: return
                        if (pairing?.address == device.address && hasConnect()) {
                            val state = runCatching { device.bondState }.getOrNull()
                            if (state == BluetoothDevice.BOND_BONDED || state == BluetoothDevice.BOND_NONE) HoerweltPairingWindow.revoke(context, "bond_terminal:$state")
                            if (state == BluetoothDevice.BOND_NONE &&
                                intent.getIntExtra(BluetoothDevice.EXTRA_PREVIOUS_BOND_STATE, -1) == BluetoothDevice.BOND_BONDING) {
                                pairing = null
                                if (pending?.action == "pair" && pending?.address == device.address) {
                                    pending = null
                                    message = "rejected_pair"
                                }
                            }
                        }
                    }
                    BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> scanning = false
                    Intent.ACTION_SCREEN_OFF -> release()
                }
            }
        }
        try {
            // Bluetooth broadcasts may originate in the privileged Bluetooth process, not system UID.
            ContextCompat.registerReceiver(context, receiver!!, IntentFilter().apply {
                addAction(BluetoothDevice.ACTION_FOUND)
                addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED)
                addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
                addAction(Intent.ACTION_SCREEN_OFF)
            }, ContextCompat.RECEIVER_EXPORTED)
            snapshotValue()
        } catch (e: Exception) { release(); throw e }
    }

    fun snapshot(id: Int, promise: Promise) = onMain(promise) {
        check(lease == id)
        snapshotValue()
    }

    private fun snapshotValue(): WritableMap {
        val target = adapter
        val connect = hasConnect()
        val enabled = target?.isEnabled == true
        if (target != null && enabled && connect) profiles(target)
        else if (profilesRequested) releaseProfiles()
        val bonded = if (target != null && enabled && connect) target.bondedDevices.orEmpty().filter(::audio) else emptyList()
        if (scanning && !permitted()) stopScan()
        val now = SystemClock.elapsedRealtime()
        pairing?.let { job ->
            if (bonded.any { it.address == job.address } || now >= job.until) {
                pairing = null
                HoerweltPairingWindow.revoke(context, "bond_snapshot_terminal")
            }
        }
        pending?.let { job ->
            val device = bonded.firstOrNull { it.address == job.address }
            val connection = device?.let(::state)
            val confirmed = when (job.action) {
                "pair" -> device != null
                "connect" -> connection == "connected"
                "disconnect" -> connection == "disconnected"
                "on" -> enabled
                "off" -> !enabled
                else -> false
            }
            if (confirmed || now >= job.until) {
                message = if (confirmed) "confirmed_" + job.action else "timeout_" + job.action
                pending = null
            }
        }
        return Arguments.createMap().apply {
            putBoolean("supported", target != null)
            putBoolean("enabled", enabled)
            putBoolean("permission", connect && hasScan())
            putBoolean("scanning", scanning)
            putString("pending", pending?.action)
            putString("message", message)
            putArray("bonded", Arguments.createArray().apply { bonded.forEach { pushMap(row(it, true)) } })
            putArray("found", Arguments.createArray().apply {
                if (enabled && connect) found.values.filter { d -> bonded.none { it.address == d.address } }
                    .forEach { pushMap(row(it, false)) }
            })
        }
    }

    fun command(id: Int, action: String, address: String, promise: Promise) = onMain(promise) {
        check(lease == id && permitted() && hasConnect())
        val target = adapter ?: error("No adapter")
        message = null
        check(pending == null && (pairing == null || SystemClock.elapsedRealtime() >= pairing!!.until))
        when (action) {
            "on", "off" -> {
                stopScan()
                found.clear()
                val enabled = action == "on"
                if (target.isEnabled == enabled) return@onMain true
                // Device Owner exception to Android 13+ enable/disable restriction.
                @Suppress("DEPRECATION")
                val accepted = if (enabled) target.enable() else target.disable()
                if (accepted) pending = Pending(action, "", SystemClock.elapsedRealtime() + 10_000)
                accepted
            }
            "scan" -> {
                check(target.isEnabled && hasScan() && !scanning)
                found.clear()
                scanning = target.startDiscovery()
                if (scanning) {
                    handler.removeCallbacks(scanTimeout)
                    handler.postDelayed(scanTimeout, 18_000)
                }
                scanning
            }
            "pair" -> {
                check(target.isEnabled && hasScan())
                val device = found[address]?.takeIf(::audio) ?: error("Not a discovered audio device")
                check(device.bondState == BluetoothDevice.BOND_NONE)
                stopScan()
                // Android shows the Samsung/AOSP pairing activity from Settings.
                // The system is still responsible for consent; no simulated taps or PINs.
                if (!HoerweltPairingWindow.begin(context, device)) return@onMain false
                val accepted = try { device.createBond() } catch (e: Exception) {
                    HoerweltPairingWindow.revoke(context, "create_bond_exception"); throw e
                }
                if (!accepted) HoerweltPairingWindow.revoke(context, "create_bond_rejected")
                if (accepted) {
                    pending = Pending(action, address, SystemClock.elapsedRealtime() + 45_000)
                    pairing = pending
                }
                accepted
            }
            "connect", "disconnect" -> {
                check(target.isEnabled)
                val device = target.bondedDevices.firstOrNull { it.address == address && audio(it) }
                    ?: error("Not a bonded audio device")
                stopScan()
                // Older Android exposes no public app-level A2DP connect/disconnect API.
                // Try only the existing platform profile operation, never bypass hidden-API enforcement.
                // Device Owner is not Bluetooth-privileged. A false/blocked invocation is NOT success.
                var accepted = false
                for (proxy in proxies.values) {
                    val current = runCatching { proxy.getConnectionState(device) }.getOrNull()
                    if (action == "disconnect" && current != BluetoothProfile.STATE_CONNECTED) continue
                    val result = runCatching {
                        proxy.javaClass.getMethod(action, BluetoothDevice::class.java).invoke(proxy, device) == true
                    }.getOrDefault(false)
                    accepted = accepted || result
                }
                if (accepted) pending = Pending(action, address, SystemClock.elapsedRealtime() + 15_000)
                accepted
            }
            else -> false
        }
    }

    private val scanTimeout = Runnable { stopScan() }

    private fun stopScan() {
        handler.removeCallbacks(scanTimeout)
        if (scanning) runCatching { adapter?.cancelDiscovery() }
        scanning = false
    }

    fun close(id: Int) { handler.post { if (lease == id) release() } }
    fun destroy() { handler.post { release() } }

    private fun releaseProfiles() {
        profileEpoch++
        proxies.forEach { (id, proxy) -> runCatching { adapter?.closeProfileProxy(id, proxy) } }
        proxies.clear()
        profilesRequested = false
    }

    private fun release() {
        HoerweltPairingWindow.revoke(context, "audio_menu_closed")
        lease = null
        stopScan()
        receiver?.let { runCatching { context.unregisterReceiver(it) } }
        receiver = null
        releaseProfiles()
        found.clear()
        message = null
        pending = null
    }
}
