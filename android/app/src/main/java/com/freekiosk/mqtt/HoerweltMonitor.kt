package com.freekiosk.mqtt

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSession
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.freekiosk.HoerweltMediaControl
import com.freekiosk.HoerweltMediaListener
import org.json.JSONObject
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Native, app-scoped media monitoring. All mutable state runs on the main looper.
 * No notification content is read. No media metadata is retained by MQTT.
 */
internal class HoerweltMonitor(
    private val context: Context,
    private val client: KioskMqttClient,
    private val discoveryPrefix: String,
    private val allowControl: Boolean
) {
    private val handler = Handler(Looper.getMainLooper())
    private val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    private val listener = ComponentName(context, HoerweltMediaListener::class.java)
    private val prefs = context.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE)
    private val known = prefs.getStringSet("packages", emptySet())!!.filter { HoerweltMediaControl.validPackage(it) }.toMutableSet()
    private val advertised = mutableSetOf<String>()
    private val previous = mutableMapOf<String, Sample>()
    private val registrations = mutableMapOf<MediaSession.Token, Pair<MediaController, MediaController.Callback>>()
    private val lastPause = mutableMapOf<String, Long>()
    private var running = false
    private var listening = false
    private data class Sample(val day: String, val at: Long, val playing: Boolean)
    private val activeListener = MediaSessionManager.OnActiveSessionsChangedListener { requestRefresh() }
    private val tick = object : Runnable {
        override fun run() {
            if (!running) return
            try { refresh() } catch (e: Exception) {
                android.util.Log.w("HoerweltMonitor", "Refresh failed", e)
                previous.clear()
            } finally {
                if (running) handler.postDelayed(this, 5000L)
            }
        }
    }

    fun start() = handler.post {
        if (!running) { running = true; handler.post(tick) }
    }
    fun stop() = handler.post {
        running = false
        handler.removeCallbacks(tick)
        if (listening) runCatching { manager.removeOnActiveSessionsChangedListener(activeListener) }
        listening = false
        registrations.values.forEach { (c, cb) -> runCatching { c.unregisterCallback(cb) } }
        registrations.clear()
        previous.clear()
    }
    fun onConnected() = handler.post {
        advertised.clear()
        requestRefresh()
    }
    fun requestRefresh() {
        handler.removeCallbacks(tick)
        if (running) handler.postDelayed(tick, 200L)
    }

    private fun day(): String = SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(Date())
    private fun label(pkg: String): String = try {
        val pm = context.packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (_: Exception) { pkg }
    private fun used(pkg: String, today: String): Long =
        if (prefs.getString("day:$pkg", "") == today) prefs.getLong("used:$pkg", 0L) else 0L
    private fun limit(pkg: String): Int = prefs.getInt("limit:$pkg", 0)
    private fun manual(pkg: String): Boolean = prefs.getBoolean("blocked:$pkg", false)
    private fun blocked(pkg: String): Boolean = HoerweltTime.blocked(manual(pkg), limit(pkg), used(pkg, day()))

    fun targeted(params: JSONObject?): JSONObject {
        val pkg = params?.optString("package").orEmpty()
        val action = params?.optString("action").orEmpty().trim().lowercase(Locale.ROOT)
        if (action == "play" && HoerweltMediaControl.validPackage(pkg) && blocked(pkg)) {
            return JSONObject().put("executed", false).put("confirmed", false).put("error", "playback_blocked")
                .put("package", pkg).put("action", action).put("request_id", params?.optString("request_id").orEmpty())
        }
        return HoerweltMediaControl.targeted(context, params)
    }
    fun policy(params: JSONObject?): JSONObject {
        val pkg = params?.optString("package").orEmpty()
        val action = params?.optString("action").orEmpty()
        val value = params?.optString("value").orEmpty()
        val result = JSONObject().put("package", pkg).put("action", action)
        if (!known.contains(pkg)) return result.put("executed", false).put("error", "unknown_app")
        when (action) {
            "blocked" -> {
                if (value !in setOf("ON", "OFF")) return result.put("executed", false).put("error", "invalid_value")
                prefs.edit().putBoolean("blocked:$pkg", value == "ON").apply()
            }
            "limit_minutes" -> {
                val n = value.toDoubleOrNull()
                if (n == null || !n.isFinite() || n !in 0.0..1440.0 || n != n.toInt().toDouble()) {
                    return result.put("executed", false).put("error", "invalid_limit")
                }
                prefs.edit().putInt("limit:$pkg", n.toInt()).apply()
            }
            else -> return result.put("executed", false).put("error", "unknown_policy")
        }
        requestRefresh()
        return result.put("executed", true).put("confirmed", true).put("blocked", blocked(pkg))
    }

    private fun syncCallbacks(sessions: List<MediaController>) {
        val tokens = sessions.map { it.sessionToken }.toSet()
        (registrations.keys - tokens).forEach { token ->
            registrations.remove(token)?.let { (c, cb) -> runCatching { c.unregisterCallback(cb) } }
        }
        sessions.forEach { c ->
            if (!registrations.containsKey(c.sessionToken)) {
                val callback = object : MediaController.Callback() {
                    override fun onPlaybackStateChanged(state: PlaybackState?) { requestRefresh() }
                    override fun onMetadataChanged(metadata: MediaMetadata?) { requestRefresh() }
                    override fun onSessionDestroyed() { requestRefresh() }
                }
                runCatching {
                    c.registerCallback(callback, handler)
                    registrations[c.sessionToken] = c to callback
                }
            }
        }
    }

    private fun refresh() {
        val sessions: List<MediaController>? = try {
            val found = HoerweltMediaControl.sessions(context)
            if (!listening) {
                manager.addOnActiveSessionsChangedListener(activeListener, listener, handler)
                listening = true
            }
            found
        } catch (_: SecurityException) {
            if (listening) runCatching { manager.removeOnActiveSessionsChangedListener(activeListener) }
            listening = false
            null
        }
        syncCallbacks(sessions.orEmpty())
        val byApp = sessions.orEmpty().filter { HoerweltMediaControl.validPackage(it.packageName) }.groupBy { it.packageName }
        if (known.addAll(byApp.keys)) prefs.edit().putStringSet("packages", known.toSet()).apply()
        val now = SystemClock.elapsedRealtime()
        val today = day()
        val connected = client.isConnected()
        if (connected) {
            client.publish("${client.deviceTopicPrefix}/media_monitor", JSONObject()
                .put("permission", sessions != null).put("packages", JSONArray(known.sorted())).toString(), qos = 0, retained = false)
        }
        for (pkg in known.sorted()) {
            val matching = byApp[pkg].orEmpty()
            val playing = matching.any { it.playbackState?.state == PlaybackState.STATE_PLAYING }
            val prev = previous[pkg]
            var total = used(pkg, today)
            if (sessions != null && prev != null) {
                total += HoerweltTime.credited(prev.playing, prev.day, today, now - prev.at)
            }
            if (total != used(pkg, today) || prefs.getString("day:$pkg", "") != today)
                prefs.edit().putString("day:$pkg", today).putLong("used:$pkg", total).apply()
            if (sessions == null) previous.remove(pkg) else previous[pkg] = Sample(today, now, playing)

            val isBlocked = HoerweltTime.blocked(manual(pkg), limit(pkg), total)
            var enforcement = if (isBlocked) "waiting" else "allowed"
            if (isBlocked && sessions == null) enforcement = "permission_required"
            if (isBlocked && playing) {
                enforcement = "pause_requested"
                if (now - (lastPause[pkg] ?: -5000L) >= 2000L) {
                    lastPause[pkg] = now
                    for (c in matching.filter { it.playbackState?.state == PlaybackState.STATE_PLAYING }) {
                        val actions = c.playbackState?.actions ?: 0L
                        try {
                            if (actions and PlaybackState.ACTION_PAUSE != 0L) c.transportControls.pause()
                            else if (actions and PlaybackState.ACTION_STOP != 0L) c.transportControls.stop()
                            else enforcement = "unsupported"
                        } catch (_: Exception) { enforcement = "failed" }
                    }
                }
            } else if (isBlocked && sessions != null) enforcement = "not_playing"

            if (!connected) continue
            val selected = HoerweltMediaControl.select(matching)
            val data = if (selected != null) HoerweltMediaControl.snapshot(selected) else JSONObject()
                .put("playback", if (sessions == null) "permission_required" else if (matching.isEmpty()) "inactive" else "ambiguous")
                .put("title", JSONObject.NULL).put("position_ms", JSONObject.NULL).put("estimated_position_ms", JSONObject.NULL)
                .put("duration_ms", JSONObject.NULL).put("speed", JSONObject.NULL).put("supported_actions", 0)
            data.put("package", pkg).put("app", label(pkg)).put("active", matching.isNotEmpty())
                .put("playing", playing).put("sessions", matching.size).put("day", today).put("listened_seconds", total / 1000)
                .put("blocked", manual(pkg)).put("effective_block", isBlocked).put("limit_minutes", limit(pkg))
                .put("enforcement", enforcement).put("permission", sessions != null)
            if (advertised.add(pkg)) publishDiscovery(pkg)
            client.publish("${client.deviceTopicPrefix}/media/app/$pkg/state", data.toString(), qos = 0, retained = false)
        }
    }

    private fun publishDiscovery(pkg: String) {
        val deviceId = "hoerwelt_${client.deviceId}_$pkg"
        // HA discovery node IDs prohibit dots; package names cannot contain hyphens.
        val nodeId = HoerweltTime.discoveryNodeId(deviceId)
        val prefix = client.deviceTopicPrefix
        val stateTopic = "$prefix/media/app/$pkg/state"
        val cmd = "$prefix/set/app/$pkg"
        val device = JSONObject().put("identifiers", JSONArray().put(deviceId)).put("name", "${label(pkg)} (Hörwelt)")
            .put("manufacturer", "Hörwelt").put("model", pkg).put("via_device", "freekiosk_${client.deviceId}")
        fun publish(kind: String, id: String, name: String, extra: JSONObject.() -> Unit) {
            val cfg = JSONObject().put("unique_id", "${deviceId}_$id").put("name", name)
                .put("device", device).put("availability_topic", client.availabilityTopic)
            cfg.extra()
            client.publish("$discoveryPrefix/$kind/$nodeId/$id/config", cfg.toString(), qos = 1, retained = true)
        }
        fun sensor(id: String, name: String, template: String, unit: String? = null) {
            publish("sensor", id, name) {
                put("state_topic", stateTopic).put("value_template", template).put("expire_after", 30)
                if (unit != null) put("unit_of_measurement", unit)
            }
        }
        sensor("playback", "Wiedergabestatus", "{{ value_json.playback }}")
        sensor("title", "Titel", "{{ value_json.title | default('', true) | truncate(250, true, '') }}")
        sensor("position", "Hörposition", "{{ (value_json.estimated_position_ms / 1000) | round(1) if value_json.estimated_position_ms is not none else 'None' }}", "s")
        sensor("duration", "Dauer", "{{ (value_json.duration_ms / 1000) | round(1) if value_json.duration_ms is not none else 'None' }}", "s")
        sensor("speed", "Geschwindigkeit", "{{ value_json.speed if value_json.speed is not none else 'None' }}")
        sensor("listened", "Hörzeit heute", "{{ value_json.listened_seconds }}", "s")
        sensor("enforcement", "Sperrstatus", "{{ value_json.enforcement }}")
        sensor("actions", "Medienfunktionen", "{{ value_json.supported_actions }}")
        if (!allowControl) return
        for ((action, name) in listOf("play" to "Play", "pause" to "Pause", "stop" to "Stop", "next" to "Weiter", "previous" to "Zurück", "fast_forward" to "Vorspulen", "rewind" to "Zurückspulen")) {
            publish("button", action, name) { put("command_topic", "$cmd/$action").put("payload_press", "PRESS").put("retain", false) }
        }
        publish("switch", "blocked", "Wiedergabesperre") {
            put("state_topic", stateTopic).put("value_template", "{{ 'ON' if value_json.blocked else 'OFF' }}")
            put("command_topic", "$cmd/blocked").put("payload_on", "ON").put("payload_off", "OFF").put("retain", false)
        }
        publish("number", "limit", "Tageslimit") {
            put("state_topic", stateTopic).put("value_template", "{{ value_json.limit_minutes }}")
            put("command_topic", "$cmd/limit_minutes").put("min", 0).put("max", 1440).put("step", 1)
            put("unit_of_measurement", "min").put("mode", "box").put("retain", false)
        }
    }
}
