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
import com.freekiosk.MainActivity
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
    private val context: Context
) {
    companion object {
        @Volatile private var instance: HoerweltMonitor? = null
        @Synchronized fun get(context: Context): HoerweltMonitor =
            instance ?: HoerweltMonitor(context.applicationContext).also { instance = it }
    }
    private var mqtt: KioskMqttClient? = null
    private var lastCommand = ""
    fun recordCommand(command: String) { lastCommand = command }
    private var discoveryPrefix = "homeassistant"
    private var allowControl = false
    fun attach(client: KioskMqttClient, prefix: String, control: Boolean) = handler.post {
        mqtt = client; discoveryPrefix = prefix; allowControl = control
        advertised.clear(); openAdvertised.clear(); deviceAdvertised = false; requestRefresh()
    }
    fun detach(client: KioskMqttClient?) = handler.post { if (mqtt === client) mqtt = null }
    private val handler = Handler(Looper.getMainLooper())
    private val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    private val listener = ComponentName(context, HoerweltMediaListener::class.java)
    private val prefs = context.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE)
    private val rules = HoerweltRules(prefs)
    private val feedback = HoerweltFeedback(context)
    private val remoteApps = HoerweltRemoteApps(context)
    private val openAdvertised = mutableSetOf<String>()
    private var lastPlayingPackage: String? = null
    private val known = prefs.getStringSet("packages", emptySet())!!.filter { HoerweltMediaControl.validPackage(it) }.toMutableSet()
    private val advertised = mutableSetOf<String>()
    private val previous = mutableMapOf<String, Sample>()
    private val registrations = mutableMapOf<MediaSession.Token, Pair<MediaController, MediaController.Callback>>()
    private val lastPause = mutableMapOf<String, Long>()
    private var running = false
    private var eventPending = false
    private var devicePrevious: Sample? = null
    private var deviceAdvertised = false
    private var listening = false
    private data class Sample(val at: Long, val playing: Boolean)
    private val activeListener = MediaSessionManager.OnActiveSessionsChangedListener { requestRefresh() }
    private val tick = object : Runnable {
        override fun run() {
            if (!running) return
            try { refresh() } catch (e: Exception) {
                android.util.Log.w("HoerweltMonitor", "Refresh failed", e)
                previous.clear()
                devicePrevious = null
            } finally {
                if (running) handler.postDelayed(this, 5000L)
            }
        }
    }

    // Bounded coalescing: continuous metadata callbacks cannot postpone refresh forever.
    private val eventTick = Runnable {
        eventPending = false
        if (running) {
            handler.removeCallbacks(tick)
            tick.run()
        }
    }
    fun start() = handler.post {
        if (!running) { running = true; handler.post(tick) }
    }
    fun stop() = handler.post {
        running = false
        handler.removeCallbacks(tick)
        handler.removeCallbacks(eventTick)
        eventPending = false
        devicePrevious = null
        if (listening) runCatching { manager.removeOnActiveSessionsChangedListener(activeListener) }
        listening = false
        registrations.values.forEach { (c, cb) -> runCatching { c.unregisterCallback(cb) } }
        registrations.clear()
        previous.clear()
    }
    fun onConnected() = handler.post {
        advertised.clear()
        openAdvertised.clear()
        deviceAdvertised = false
        requestRefresh()
    }
    fun requestRefresh() {
        if (running && !eventPending) {
            eventPending = true
            handler.postDelayed(eventTick, 200L)
        }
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
    private fun deviceUsed(today: String): Long =
        if (prefs.getString("device_day", "") == today) prefs.getLong("device_used", 0L) else 0L
    private fun deviceMissing(today: String): Long =
        if (prefs.getString("device_day", "") == today) prefs.getLong("device_missing", 0L) else 0L
    private fun deviceLimit(): Int = prefs.getInt("device_limit", 0)
    private fun deviceManual(): Boolean = prefs.getBoolean("device_blocked", false)
    private fun deviceBlocked(): Boolean = rules.reasons(null,day(),deviceUsed(day())).isNotEmpty()
    private fun blocked(pkg:String):Boolean = rules.playbackSeconds(pkg,day()) == 0L
    fun localSnapshot():JSONObject {
        val today=day()
        fun scope(pkg:String?):JSONObject=rules.fields(JSONObject().put("package",pkg?:"").put("app",if(pkg==null)"Alle Medien" else label(pkg)).put("blocked",rules.manual(pkg)).put("limit_minutes",rules.base(pkg)).put("listened_seconds",rules.used(pkg,today)/1000),pkg,today,rules.used(pkg,today))
        return JSONObject().put("device",scope(null)).put("apps",JSONArray(known.sorted().map{scope(it)})).put("day",today)
            .put("mqtt_topic",mqtt?.deviceTopicPrefix.orEmpty()).put("last_command",lastCommand)
            .put("gap_seconds",deviceMissing(today)/1000)
            .put("permission",runCatching{HoerweltMediaControl.sessions(context);true}.getOrDefault(false)).put("monitor_running",running)
            .put("mqtt_connected",mqtt?.isConnected()==true).put("overlay",prefs.getBoolean("feedback_overlay",true)).put("speech",prefs.getBoolean("feedback_speech",true))
            .put("thresholds",prefs.getString("feedback_thresholds","10,5,1,0")).put("overlay_permission",android.provider.Settings.canDrawOverlays(context))
    }
    fun localFeedback(params:JSONObject):JSONObject {
        val edit=prefs.edit()
        if(params.has("overlay"))edit.putBoolean("feedback_overlay",params.getBoolean("overlay"))
        if(params.has("speech"))edit.putBoolean("feedback_speech",params.getBoolean("speech"))
        if(params.has("thresholds")){
            val s=params.getString("thresholds")
            if(s.isNotEmpty() && s.split(',').any{it !in setOf("15","10","5","2","1","0")})return JSONObject().put("executed",false)
            edit.putString("feedback_thresholds",s)
        }
        val ok=edit.commit();requestRefresh()
        return JSONObject().put("executed",ok)
    }

    private fun commandError(params: JSONObject?, reason: String, pkg: String? = null): JSONObject =
        JSONObject().put("executed", false).put("confirmed", false).put("error", reason)
            .put("package", pkg ?: params?.optString("package").orEmpty())
            .put("action", params?.optString("action").orEmpty())
            .put("request_id", params?.optString("request_id").orEmpty().take(128))

    fun targeted(params: JSONObject?): JSONObject {
        val pkg = params?.optString("package").orEmpty().trim()
        return guardedTransport(params, pkg, null, remoteApps.allowedPackages())
    }

    private fun guardedTransport(params: JSONObject?, pkg: String, session: MediaController?, allowed: Set<String>): JSONObject {
        val action = params?.optString("action").orEmpty().trim().lowercase(Locale.ROOT)
        if (!HoerweltMediaControl.validPackage(pkg) || pkg !in allowed) return commandError(params, "app_not_allowed", pkg)
        if (action !in setOf("pause", "stop", "status") && !rules.allowsRemoteStart(pkg, day())) {
            return commandError(params, "playback_blocked", pkg)
        }
        // Scope validation and dispatch both use the same normalized package and session.
        return HoerweltMediaControl.targeted(context, params, session)
    }

    private fun selectGlobal(sessions: List<MediaController>): MediaController? {
        val playing = sessions.indices.filter { sessions[it].playbackState?.state == PlaybackState.STATE_PLAYING }
        if (playing.size == 1) lastPlayingPackage = sessions[playing.single()].packageName
        return B2MqttContract.selectSession(sessions.map { it.packageName }, playing, lastPlayingPackage)?.let { sessions[it] }
    }

    fun global(params: JSONObject?): JSONObject {
        val action = when (params?.optString("action").orEmpty().trim().lowercase(Locale.ROOT)) {
            "playpause", "toggle", "headset" -> "toggle"
            "nexttrack" -> "next"
            "prevtrack" -> "previous"
            else -> params?.optString("action").orEmpty().trim().lowercase(Locale.ROOT)
        }
        val allowed = remoteApps.allowedPackages()
        val sessions = try {
            HoerweltMediaControl.sessions(context).filter { it.packageName in allowed }
        } catch (_: SecurityException) {
            return commandError(params, "notification_access_required")
        }
        val session = selectGlobal(sessions)
            ?: return commandError(params, if (sessions.isEmpty()) "no_active_session" else "ambiguous_session")
        val normalized = if (action == "toggle") {
            if (session.playbackState?.state == PlaybackState.STATE_PLAYING) "pause" else "play"
        } else action
        if (normalized == "seek" && params?.optString("package") != session.packageName) {
            return commandError(params, "selected_app_changed", session.packageName)
        }
        val dispatch = JSONObject().put("package", session.packageName).put("action", normalized)
            .put("request_id", params?.optString("request_id").orEmpty())
        if (normalized == "seek") dispatch.put("position_ms", params?.optLong("position_ms", -1L) ?: -1L)
        return guardedTransport(dispatch, session.packageName, session, allowed)
    }

    fun openApp(params: JSONObject?, launcher: MainActivity?): JSONObject {
        val pkg = params?.optString("package").orEmpty().trim()
        if (!HoerweltMediaControl.validPackage(pkg) || pkg !in remoteApps.allowedPackages()) {
            return commandError(params, "app_not_allowed", pkg)
        }
        if (!rules.allowsRemoteStart(pkg, day())) return commandError(params, "playback_blocked", pkg)
        val error = remoteApps.open(pkg, launcher)
        if (error != null) return commandError(params, error, pkg)
        return JSONObject().put("executed", true).put("confirmed", false).put("package", pkg)
            .put("action", "open").put("request_id", params?.optString("request_id").orEmpty().take(128))
    }

    private fun playerSnapshot(sessions: List<MediaController>?, allowed: Set<String>, today: String): JSONObject {
        val eligible = sessions.orEmpty().filter { it.packageName in allowed }
        val session = selectGlobal(eligible)
        return (session?.let(HoerweltMediaControl::snapshot) ?: JSONObject().put("playback", when {
            sessions == null -> "permission_required"
            eligible.isNotEmpty() -> "ambiguous"
            else -> "idle"
        })).put("package", session?.packageName ?: JSONObject.NULL)
            .put("app", session?.let { label(it.packageName) } ?: JSONObject.NULL)
            .put("allow_control", allowControl)
            .put("play_allowed", session?.let { rules.allowsRemoteStart(it.packageName, today) } ?: false)
    }

    fun policy(params:JSONObject?,source:String="ha"):JSONObject {
        val pkg=if(params?.optString("scope")=="device")null else params?.optString("package").orEmpty()
        val action=params?.optString("action").orEmpty()
        val result=JSONObject().put("package",pkg?:"").put("action",action).put("scope",if(pkg==null)"device" else "app")
        val error=if(pkg!=null && !known.contains(pkg))"unknown_app" else rules.change(pkg,action,params?.optString("value").orEmpty(),day(),source,if(params?.has("revision")==true)params.optLong("revision",-1) else null)
        if(error!=null)return result.put("executed",false).put("confirmed",false).put("error",error)
        requestRefresh()
        return result.put("executed",true).put("confirmed",true).put("revision",rules.revision(pkg)).put("blocked",if(pkg==null)deviceBlocked() else blocked(pkg))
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
        val calendar = java.util.Calendar.getInstance()
        val wallTime = calendar.timeInMillis
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).apply { timeZone = calendar.timeZone }.format(calendar.time)
        calendar.set(java.util.Calendar.HOUR_OF_DAY, 0)
        calendar.set(java.util.Calendar.MINUTE, 0)
        calendar.set(java.util.Calendar.SECOND, 0)
        calendar.set(java.util.Calendar.MILLISECOND, 0)
        val sinceMidnight = wallTime - calendar.timeInMillis
        // MediaSession timestamps share elapsedRealtime's time base and survive screen sleep.
        fun continuous(group: Collection<MediaController>, since: Long) = group.any {
            val state = it.playbackState
            state != null && state.state == PlaybackState.STATE_PLAYING && state.lastPositionUpdateTime in 1L..since
        }
        val devicePlaying = HoerweltTime.unionPlaying(byApp.values.map { group ->
            group.any { it.playbackState?.state == PlaybackState.STATE_PLAYING }
        })
        var deviceTotal = deviceUsed(today)
        var missing = deviceMissing(today)
        val dp = devicePrevious
        if (sessions != null && dp != null) {
            val confirmed = continuous(byApp.values.flatten(), dp.at)
            deviceTotal += HoerweltTime.todayCredit(dp.playing, now - dp.at, sinceMidnight, confirmed)
            if (!confirmed) missing += minOf(sinceMidnight, HoerweltTime.missingMs(dp.playing, now - dp.at))
        }
        if (deviceTotal != deviceUsed(today) || missing != deviceMissing(today) || prefs.getString("device_day", "") != today) {
            prefs.edit().putString("device_day", today).putLong("device_used", deviceTotal).putLong("device_missing", missing).apply()
        }
        devicePrevious = if (sessions == null) null else Sample(now, devicePlaying)
        val globalBlock = rules.reasons(null,today,deviceTotal).isNotEmpty()
        val client = mqtt
        if (client != null && client.isConnected()) {
            val allowed = remoteApps.allowedPackages()
            if (allowControl) {
                openAdvertised.retainAll(allowed)
                for (pkg in allowed) {
                    if (pkg !in openAdvertised && remoteApps.canAdvertise(pkg, known)) {
                        publishOpenDiscovery(client, pkg)
                        openAdvertised.add(pkg)
                    }
                }
            }
            client.publish("${client.deviceTopicPrefix}/media/player/state",
                playerSnapshot(sessions, allowed, today).toString(), qos = 0, retained = false)
            if (!deviceAdvertised) {
                publishDeviceDiscovery(client)
                deviceAdvertised = true
            }
            client.publish("${client.deviceTopicPrefix}/media/device/state", rules.fields(JSONObject()
                .put("day", today).put("listened_seconds", deviceTotal / 1000)
                .put("observed_gap_seconds", missing / 1000).put("playing", devicePlaying)
                .put("permission", sessions != null).put("limit_minutes", deviceLimit())
                .put("blocked", deviceManual()).put("effective_block", globalBlock),null,today,deviceTotal).toString(), qos = 0, retained = false)
            client.publish("${client.deviceTopicPrefix}/media_monitor", JSONObject()
                .put("permission", sessions != null).put("packages", JSONArray(known.sorted())).toString(), qos = 0, retained = false)
        }
        var feedbackSeconds: Long? = null
        var feedbackBlocked = false
        val playingPackages = mutableListOf<String>()
        for (pkg in known.sorted()) {
            val matching = byApp[pkg].orEmpty()
            val playing = matching.any { it.playbackState?.state == PlaybackState.STATE_PLAYING }
            val prev = previous[pkg]
            var total = used(pkg, today)
            if (sessions != null && prev != null) {
                total += HoerweltTime.todayCredit(prev.playing, now - prev.at, sinceMidnight, continuous(matching, prev.at))
            }
            if (total != used(pkg, today) || prefs.getString("day:$pkg", "") != today)
                prefs.edit().putString("day:$pkg", today).putLong("used:$pkg", total).apply()
            if (sessions == null) previous.remove(pkg) else previous[pkg] = Sample(now, playing)

            val appBlock = rules.reasons(pkg,today,total).isNotEmpty()
            val available = rules.playbackSeconds(pkg,today)
            val isBlocked = available == 0L
            if (playing) {
                playingPackages.add(pkg)
                feedbackBlocked = feedbackBlocked || isBlocked
                feedbackSeconds=HoerweltSchedule.minRemaining(feedbackSeconds,available)
            }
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

            if (client == null || !client.isConnected()) continue
            val selected = HoerweltMediaControl.select(matching)
            val data = if (selected != null) HoerweltMediaControl.snapshot(selected) else JSONObject()
                .put("playback", if (sessions == null) "permission_required" else if (matching.isEmpty()) "inactive" else "ambiguous")
                .put("title", JSONObject.NULL).put("position_ms", JSONObject.NULL).put("estimated_position_ms", JSONObject.NULL)
                .put("duration_ms", JSONObject.NULL).put("speed", JSONObject.NULL).put("supported_actions", 0)
            data.put("package", pkg).put("app", label(pkg)).put("active", matching.isNotEmpty())
                .put("playing", playing).put("sessions", matching.size).put("day", today).put("listened_seconds", total / 1000)
                .put("blocked", manual(pkg)).put("effective_block", isBlocked).put("limit_minutes", limit(pkg))
                .put("device_block", globalBlock).put("app_block", appBlock)
                .put("enforcement", enforcement).put("permission", sessions != null)
            rules.fields(data,pkg,today,total)
            data.put("device_block_reasons",JSONArray(rules.reasons(null,today,deviceTotal)))
            if (advertised.add(pkg)) publishDiscovery(client,pkg)
            client.publish("${client.deviceTopicPrefix}/media/app/$pkg/state", data.toString(), qos = 0, retained = false)
        }
        feedback.update(today+":"+playingPackages.joinToString(","), feedbackSeconds, devicePlaying, feedbackBlocked, sessions!=null)
    }

    private fun publishRules(cmd:String,publish:(String,String,String,JSONObject.()->Unit)->Unit) {
        publish("sensor","remaining","Resthörzeit dieser Regel"){put("value_template","{{ value_json.remaining_seconds if value_json.remaining_seconds is not none else 'None' }}").put("unit_of_measurement","s").put("expire_after",30)}
        publish("sensor","effective_limit","Effektives Tageslimit"){put("value_template","{{ value_json.effective_limit_minutes }}").put("unit_of_measurement","min").put("expire_after",30)}
        publish("sensor","rule_revision","Regelrevision"){put("value_template","{{ value_json.revision }}").put("expire_after",30)}
        publish("sensor","block_reasons","Sperrgründe dieser Regel"){put("value_template","{{ value_json.block_reasons | join(', ') or 'allowed' }}").put("expire_after",30)}
        if(!allowControl)return
        publish("number","bonus","Zusatzhörzeit heute"){put("value_template","{{ value_json.bonus_minutes }}").put("command_topic","$cmd/bonus_minutes").put("min",0).put("max",1440).put("step",1).put("mode","box").put("unit_of_measurement","min").put("retain",false)}
        publish("text","schedule","Wochenplan"){put("value_template","{{ value_json.schedule }}").put("command_topic","$cmd/schedule").put("min",1).put("max",255).put("retain",false)}
        publish("text","travel","Reisemodus bis"){put("value_template","{{ value_json.travel_until }}").put("command_topic","$cmd/travel_until").put("min",1).put("max",10).put("retain",false)}
    }
    private fun publishDeviceDiscovery(client: KioskMqttClient) {
        val id = "freekiosk_${client.deviceId}"
        val prefix = client.deviceTopicPrefix
        val stateTopic = "$prefix/media/device/state"
        val device = JSONObject().put("identifiers", JSONArray().put(id))
        fun publish(kind: String, suffix: String, name: String, extra: JSONObject.() -> Unit) {
            val cfg = JSONObject().put("unique_id", "${id}_$suffix").put("name", name)
                .put("device", device).put("availability_topic", client.availabilityTopic)
                .put("state_topic", stateTopic)
            cfg.extra()
            client.publish("$discoveryPrefix/$kind/$id/$suffix/config", cfg.toString(), qos = 1, retained = true)
        }
        publish("sensor", "total_listened", "Gesamthörzeit heute") {
            put("value_template", "{{ value_json.listened_seconds }}").put("unit_of_measurement", "s").put("expire_after", 30)
        }
        publish("sensor", "observed_gap", "Unbewertete Messlücken") {
            put("value_template", "{{ value_json.observed_gap_seconds }}").put("unit_of_measurement", "s").put("expire_after", 30)
        }
        publish("binary_sensor", "media_permission", "Medienzugriff") {
            put("value_template", "{{ 'ON' if value_json.permission else 'OFF' }}")
            put("payload_on", "ON").put("payload_off", "OFF").put("expire_after", 30)
        }
        publish("binary_sensor", "device_effective_block", "Gesamtsperre wirksam (Regel)") {
            put("value_template", "{{ 'ON' if value_json.effective_block else 'OFF' }}")
            put("payload_on", "ON").put("payload_off", "OFF").put("expire_after", 30)
        }
        publishRules("$prefix/set/device",::publish)
        if (!allowControl) return
        publish("switch", "limits_enabled", "Tageslimits aktiv") {
            put("value_template", "{{ 'ON' if value_json.limits_enabled else 'OFF' }}")
            put("command_topic", "$prefix/set/device/limits_enabled").put("retain", false)
        }
        publish("switch", "device_blocked", "Alle Medien sperren") {
            put("value_template", "{{ 'ON' if value_json.blocked else 'OFF' }}")
            put("command_topic", "$prefix/set/device/blocked").put("payload_on", "ON").put("payload_off", "OFF").put("retain", false)
        }
        publish("number", "device_limit", "Gesamtes Tageslimit") {
            put("value_template", "{{ value_json.limit_minutes }}")
            put("command_topic", "$prefix/set/device/limit_minutes").put("min", 0).put("max", 1440).put("step", 1)
                .put("unit_of_measurement", "min").put("mode", "box").put("retain", false)
        }
    }

    private fun appDevice(client: KioskMqttClient, pkg: String, id: String): JSONObject =
        JSONObject().put("identifiers", JSONArray().put(id)).put("name", "${label(pkg)} (${client.displayName})")
            .put("manufacturer", "Hörwelt").put("model", pkg).put("via_device", "freekiosk_${client.deviceId}")

    private fun publishOpenDiscovery(client: KioskMqttClient, pkg: String) {
        val id = "hoerwelt_${client.deviceId}_$pkg"
        val cfg = JSONObject().put("unique_id", "${id}_open").put("name", "App öffnen")
            .put("device", appDevice(client, pkg, id)).put("availability_topic", client.availabilityTopic)
            .put("command_topic", "${client.deviceTopicPrefix}/set/app/$pkg/open")
            .put("payload_press", "PRESS").put("retain", false)
        client.publish("$discoveryPrefix/button/${HoerweltTime.discoveryNodeId(id)}/open/config",
            cfg.toString(), qos = 1, retained = true)
    }

    private fun publishDiscovery(client: KioskMqttClient,pkg: String) {
        val deviceId = "hoerwelt_${client.deviceId}_$pkg"
        // HA discovery node IDs prohibit dots; package names cannot contain hyphens.
        val nodeId = HoerweltTime.discoveryNodeId(deviceId)
        val prefix = client.deviceTopicPrefix
        val stateTopic = "$prefix/media/app/$pkg/state"
        val cmd = "$prefix/set/app/$pkg"
        val device = appDevice(client, pkg, deviceId)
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
        publishRules(cmd){kind,id,name,extra->publish(kind,id,name){put("state_topic",stateTopic);extra()}}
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
