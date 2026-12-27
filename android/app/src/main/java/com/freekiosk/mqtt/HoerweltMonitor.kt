package com.freekiosk.mqtt

import android.content.BroadcastReceiver
import android.content.IntentFilter
import android.media.AudioManager
import androidx.core.content.ContextCompat
import com.freekiosk.BuildConfig
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.util.Base64
import java.io.ByteArrayOutputStream
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSession
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.freekiosk.HoerweltMediaControl
import com.freekiosk.HoerweltChildClose
import com.freekiosk.HoerweltLockTaskPolicy
import com.freekiosk.HoerweltPairingWindow
import com.freekiosk.HoerweltTeams
import com.freekiosk.HoerweltMediaListener
import com.freekiosk.MainActivity
import org.json.JSONObject
import org.json.JSONArray
import java.util.TimeZone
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
        advertised.clear(); openAdvertised.clear(); deviceAdvertised = false; lastPublished = -5_000L; requestRefresh()
    }
    fun detach(client: KioskMqttClient?) = handler.post { if (mqtt === client) mqtt = null }
    private val handler = Handler(Looper.getMainLooper())
    private val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    private val listener = ComponentName(context, HoerweltMediaListener::class.java)
    private val prefs = context.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE)
    private val rules = HoerweltRules(prefs)
    private val feedback = HoerweltFeedback(context)
    private val foreground = HoerweltForeground(context)
    private val foregroundRetry = HoerweltForegroundRetry()
    private val observationGuard = HoerweltObservationGuard(context, prefs)
    private val unconfirmedSince = mutableMapOf<String, Long>()
    private val unreliableMediaHeld = mutableSetOf<String>()
    private val blockedPlayingSince = mutableMapOf<String, Long>()
    private val ineffectiveTransport = mutableSetOf<String>()
    private var lastAllowed = emptySet<String>()
    private var sample: Sample? = null
    private var lastExit = -5_000L
    private var lastExitReason: String? = null
    private var lastExitSource: String? = null
    private var lastStartBlockReason: String? = null
    private var lastConfirmedPackage: String? = null
    private var lastRequestedPackage: String? = null
    private var lastPublished = -5_000L
    private var observation = foreground.read()
    private var permissionAvailable = false
    private val remoteApps = HoerweltRemoteApps(context)
    private val openAdvertised = mutableSetOf<String>()
    @Volatile private var lastPlayingPackage: String? = null
    private val known = prefs.getStringSet("packages", emptySet())!!.filter { HoerweltMediaControl.validPackage(it) }.toMutableSet()
    private val advertised = mutableSetOf<String>()
    private val registrations = mutableMapOf<MediaSession.Token, Pair<MediaController, MediaController.Callback>>()
    private val lastPause = mutableMapOf<String, Long>()
    @Volatile private var running = false
    private var eventPending = false
    private var deviceAdvertised = false
    private var listening = false
    private data class Sample(
        val time: HoerweltBudget.Clock,
        val hearing: Map<String, Map<MediaSession.Token, Long>>,
        val visible: String?,
        val screenCategory: TimeCategory?
    )
    init {
        val established = setOf("de.ph1b.audiobook", "au.com.shiftyjelly.pocketcasts",
            "de.ard.audiothek", "com.amazon.mp3", "com.spotify.music")
        rules.migrate(known + remoteApps.allowedPackages().intersect(established))
    }
    private var noisyRegistered = false
    private val noisyReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, intent: Intent) {
            if (intent.action != AudioManager.ACTION_AUDIO_BECOMING_NOISY || !running ||
                !BuildConfig.HOERWELT_MANAGED_BUILD || !isRestrictedKiosk(context)) return
            // A route loss must never start playback. Limit the pause to authorized, currently
            // playing local media sessions; calls and parent warnings are not targeted.
            HoerweltAudio.get(context).audioRouteLost()
            val allowed = remoteApps.readAllowedPackages().orEmpty()
            val sessions = runCatching { HoerweltMediaControl.sessions(context) }.getOrNull().orEmpty()
            for (controller in sessions.filter { it.packageName in allowed &&
                it.playbackState?.state == PlaybackState.STATE_PLAYING }) stopForChild(controller)
            requestRefresh()
        }
    }
    private val activeListener = MediaSessionManager.OnActiveSessionsChangedListener { requestRefresh() }
    private val tick = object : Runnable {
        override fun run() {
            if (!running) return
            try { refresh() } catch (e: Exception) {
                android.util.Log.w("HoerweltMonitor", "Refresh failed", e)
                sample = null
                HoerweltTeams.closeWindow(context)
                HoerweltPairingWindow.revoke(context)
            } finally {
                if (running) handler.postDelayed(this, 1000L)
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
        if (!running) {
            HoerweltPairingWindow.revoke(context)
            HoerweltTeams.closeWindow(context)
            running = true
            if (BuildConfig.HOERWELT_MANAGED_BUILD && !noisyRegistered) runCatching {
                ContextCompat.registerReceiver(context, noisyReceiver,
                    IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED)
                noisyRegistered = true
            }
            handler.post(tick)
        }
    }
    fun stop() = handler.post {
        running = false
        HoerweltPairingWindow.revoke(context)
        if (noisyRegistered) runCatching { context.unregisterReceiver(noisyReceiver) }
        noisyRegistered = false
        HoerweltTeams.closeWindow(context)
        handler.removeCallbacks(tick)
        handler.removeCallbacks(eventTick)
        eventPending = false
        foregroundRetry.resetLaunch()
        foregroundRetry.blockReason(null, SystemClock.elapsedRealtime())
        sample = null
        if (listening) runCatching { manager.removeOnActiveSessionsChangedListener(activeListener) }
        listening = false
        registrations.values.forEach { (c, cb) -> runCatching { c.unregisterCallback(cb) } }
        registrations.clear()
    }
    fun onConnected() = handler.post {
        advertised.clear()
        openAdvertised.clear()
        deviceAdvertised = false
        lastPublished = -5_000L
        requestRefresh()
    }
    fun requestRefresh() {
        if (running && !eventPending) {
            eventPending = true
            handler.postDelayed(eventTick, 200L)
        }
    }

    private fun clock() = HoerweltBudget.Clock(SystemClock.elapsedRealtime(), System.currentTimeMillis(), TimeZone.getDefault())
    private fun day() = HoerweltBudget.accountingDay(clock().date, prefs.getString("latest_time_day", "").orEmpty())
    private fun label(pkg: String): String = try {
        val pm = context.packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (_: Exception) { pkg }
    private fun deviceMissing(today: String): Long =
        if (prefs.getString("gap_day", prefs.getString("device_day", "")) == today)
            prefs.getLong("device_missing", 0L) else 0L

    fun networkAudioBlock(): String? {
        if (!running) return "monitor_unavailable"
        return rules.decision(HoerweltAudio.NETWORK_SCOPE, day()).reasons.firstOrNull()
    }

    fun mayResume(pkg: String): Boolean = !HoerweltChildClose.isHeld(pkg) && launchError(pkg) == null && pkg in remoteApps.allowedPackages()

    private fun decision(pkg: String, today: String, mediaAccess: Boolean = permissionAvailable): TimeDecision {
        val base = rules.decision(pkg, today)
        if (!rules.needsObservation(pkg, today)) return base
        val missing = when (rules.category(pkg)) {
            TimeCategory.HEARING -> if (!mediaAccess) "media_access_required" else null
            TimeCategory.SCREEN, TimeCategory.EXEMPT ->
                if (!com.freekiosk.FreeKioskAccessibilityService.isRunning()) "foreground_access_required" else null
        }
        return if (missing == null) base else TimeDecision(0, base.reasons + missing)
    }

    private fun teamsPolicyError(today: String): String? = when {
        !running -> "monitor_unavailable"
        !com.freekiosk.FreeKioskAccessibilityService.isRunning() -> "foreground_access_required"
        else -> decision(HoerweltTeams.PACKAGE, today).reasons.firstOrNull()
    }

    fun teamsPilot(enable: Boolean): String? {
        if (!enable) {
            val closed = HoerweltTeams.closeWindow(context)
            requestRefresh()
            return if (closed) null else "kiosk_revoke_failed"
        }
        if (HoerweltTeams.PACKAGE !in remoteApps.allowedPackages()) return "app_not_allowed"
        teamsPolicyError(day())?.let { return it }
        return HoerweltTeams.openWindow(context).also { requestRefresh() }
    }

    private fun teamsStatus(): JSONObject = HoerweltTeams.status(context)
        .put("prepared", HoerweltTeams.PACKAGE in remoteApps.allowedPackages())
        .put("screen_exempt", rules.category(HoerweltTeams.PACKAGE) == TimeCategory.EXEMPT)

    /** Used by React, notification/app transitions and the native launch paths. */
    fun launchError(pkg: String): String? {
        val allowed = remoteApps.allowedPackages()
        if (pkg == HoerweltTeams.PACKAGE) {
            if (pkg !in allowed || !HoerweltTeams.active()) return "teams_supervision_required"
            return HoerweltTeams.installBlock(context) ?: teamsPolicyError(day())
        }
        if (pkg != context.packageName && rules.deviceLocked()) return "device_lock"
        if (pkg !in allowed) return if (isRestrictedKiosk(context)) "app_not_allowed" else null
        val today = day()
        val permission = if (rules.category(pkg) == TimeCategory.HEARING && rules.needsObservation(pkg, today))
            runCatching { HoerweltMediaControl.sessions(context) }.isSuccess else permissionAvailable
        return decision(pkg, today, permission).reasons.firstOrNull()
    }

    fun recordApprovedLaunch(pkg: String) {
        HoerweltChildClose.opened(pkg)
        val started = SystemClock.elapsedRealtime()
        handler.post {
            lastRequestedPackage = pkg
            foregroundRetry.resetLaunch()
            if (running && pkg != HoerweltTeams.PACKAGE && isRestrictedKiosk(context) &&
                pkg in remoteApps.allowedPackages() && launchError(pkg) == null) {
                foregroundRetry.beginLaunch(pkg, started)
                requestRefresh()
            }
        }
    }

    fun recordStartBlock(pkg: String, reason: String) {
        lastStartBlockReason = reason
        android.util.Log.w("HoerweltMonitor", "Start denied: package=$pkg reason=$reason")
        runCatching {
            recordReturn(reason, foreground.read(), SystemClock.elapsedRealtime(), "start_block", pkg)
        }
    }

    private fun scopeState(scope: String?, today: String, installed: Boolean = true,
                           mediaAccess: Boolean = permissionAvailable): JSONObject {
        val app = scope != null && scope != SCREEN_SCOPE
        val state = JSONObject().put("package", if (app) scope else "").put("app", when (scope) {
            null -> "Hörzeit"
            SCREEN_SCOPE -> "Bildschirmzeit"
            else -> label(scope)
        }).put("blocked", rules.manual(scope)).put("limit_minutes", rules.base(scope))
            .put("used_seconds", rules.used(scope, today) / 1000)
            .put("listened_seconds", if (scope == SCREEN_SCOPE) 0 else rules.listened(scope, today) / 1000)
            .put("installed", installed)
        if (scope != null && app) {
            val result = decision(scope, today, mediaAccess)
            val blocked = if (scope == HoerweltTeams.PACKAGE && !HoerweltTeams.active())
                listOf("teams_supervision_required") + result.reasons else result.reasons
            state.put("category", rules.category(scope).wire)
                .put("usage_active", sample?.visible == scope || sample?.hearing?.containsKey(scope) == true)
                .put("combined_remaining_seconds", result.remaining ?: JSONObject.NULL)
                .put("playback_seconds", result.remaining ?: JSONObject.NULL)
                .put("combined_block_reasons", JSONArray(blocked))
        }
        if (scope == null) state.put("device_lock_status", when {
            !rules.deviceLocked() -> "off"
            !observation.kiosk -> "parent_mode"
            observationGuard.failures.isNotEmpty() -> "android_block_failed"
            else -> "active"
        })
        return rules.fields(state, scope, today, rules.used(scope, today))
    }

    fun launcherFeedbackHost(activity: android.app.Activity?) = feedback.inlineHost(activity)

    fun launcherSnapshot(): JSONObject {
        val today = day()
        val allowed = remoteApps.readAllowedPackages() ?: error("App list unavailable")
        val installed = allowed.filter(remoteApps::installed).toSet()
        val sessions = runCatching { HoerweltMediaControl.sessions(context) }.getOrNull()
        val states = installed.map { pkg ->
            // Use PackageManager's update stamp to invalidate the visual icon cache.
            val stamp = runCatching { context.packageManager.getPackageInfo(pkg, 0).lastUpdateTime.toString() }.getOrNull()
            scopeState(pkg, today, mediaAccess = sessions != null).put("version_stamp", stamp ?: JSONObject.NULL)
        }
        val last = prefs.getString("launcher_last_media", null)?.takeIf { it in installed }
        val playing = sessions.orEmpty().filter {
            it.packageName in installed && it.playbackState?.state == PlaybackState.STATE_PLAYING
        }
        val packageName = playing.singleOrNull()?.packageName ?: last
        val player = if (packageName != null) {
            val candidates = sessions.orEmpty().filter { it.packageName == packageName }
            val selected = if (playing.size > 1) null else HoerweltMediaControl.select(candidates)
            val state = selected?.let(HoerweltMediaControl::snapshot) ?: JSONObject()
            val active = selected?.playbackState?.state == PlaybackState.STATE_PLAYING
            val capability = if (active) PlaybackState.ACTION_PAUSE else PlaybackState.ACTION_PLAY
            val transport = ((selected?.playbackState?.actions ?: 0L) and capability) != 0L
            state.put("package", packageName).put("app", label(packageName))
                .put("transport", if (transport && (active || !decision(packageName, today, sessions != null).blocked))
                    if (active) "pause" else "play" else JSONObject.NULL)
                .put("cover", selected?.let(::launcherCover) ?: JSONObject.NULL)
                .put("subtitle", selected?.metadata?.getString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE)
                    ?.takeIf { it.isNotBlank() && it != state.optString("title") } ?: JSONObject.NULL)
        } else JSONObject.NULL
        return JSONObject().put("device", scopeState(null, today)
                .put("daily_remaining_seconds", rules.dailyRemaining(null, today) ?: JSONObject.NULL))
            .put("screen", scopeState(SCREEN_SCOPE, today)
                .put("daily_remaining_seconds", rules.dailyRemaining(SCREEN_SCOPE, today) ?: JSONObject.NULL))
            .put("hearing_feedback", feedback.launcherText() ?: JSONObject.NULL)
            .put("apps", JSONArray(states)).put("player", player)
            .put("playing_packages", JSONArray(playing.map { it.packageName }.distinct()))
    }

    private fun launcherCover(controller: MediaController): String? = runCatching {
        val meta = controller.metadata ?: return null
        val bitmap = meta.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)
            ?: meta.getBitmap(MediaMetadata.METADATA_KEY_ART)
            ?: meta.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: return null
        val ratio = 128.0 / maxOf(bitmap.width, bitmap.height)
        val thumb = if (ratio < 1) Bitmap.createScaledBitmap(bitmap, (bitmap.width * ratio).toInt().coerceAtLeast(1),
            (bitmap.height * ratio).toInt().coerceAtLeast(1), true) else bitmap
        val bytes = ByteArrayOutputStream().use { out ->
            if (!thumb.compress(Bitmap.CompressFormat.JPEG, 74, out)) return null
            out.toByteArray()
        }
        "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
    }.getOrNull()

    private fun returnHistory(): JSONArray = runCatching {
        JSONArray(prefs.getString("local_return_history", "[]") ?: "[]")
    }.getOrElse { JSONArray() }

    // Local parent diagnostics only. A logging failure must never interrupt enforcement.
    private fun recordReturn(reason: String, active: HoerweltForeground.Observation, now: Long,
                             kind: String = "return", requested: String? = lastRequestedPackage) {
        runCatching {
            val previous = returnHistory()
            val entry = JSONObject().put("at", System.currentTimeMillis())
                .put("app", lastConfirmedPackage ?: JSONObject.NULL)
                .put("reason", reason).put("source", active.source).put("kind", kind)
                .put("observed_app", active.candidatePackage ?: JSONObject.NULL)
                .put("requested_app", requested ?: JSONObject.NULL)
                .put("windows", JSONArray(active.windowDetails))
                .put("duration", if (kind == "return") foregroundRetry.uncertainMillis(now) else 0L)
            val recent = JSONArray().put(entry)
            for (i in 0 until minOf(previous.length(), 19)) {
                previous.optJSONObject(i)?.let { recent.put(it) }
            }
            prefs.edit().putString("local_return_history", recent.toString()).apply()
        }.onFailure { android.util.Log.w("HoerweltMonitor", "Return history unavailable") }
    }

    fun localSnapshot(): JSONObject {
        val today = day()
        val active = foreground.read(includeUsageHint = true)
        val pkg = active.packageName
        val allowed = remoteApps.allowedPackages().filter(remoteApps::installed).sorted()
        return JSONObject().put("device", scopeState(null, today)).put("screen", scopeState(SCREEN_SCOPE, today))
            .put("apps", JSONArray(allowed.map { scopeState(it, today) })).put("day", today)
            .put("foreground", JSONObject().put("package", pkg ?: JSONObject.NULL).put("source", active.source)
                .put("reliable", active.reliable).put("interactive", active.interactive).put("locked", active.locked)
                .put("accessibility", active.accessibility).put("usage_access", active.usageAccess)
                .put("fallback_failed", JSONArray(observationGuard.failures.sorted()))
                .put("last_confirmed_app", lastConfirmedPackage ?: JSONObject.NULL)
                .put("observed_app", active.candidatePackage ?: JSONObject.NULL)
                .put("requested_app", lastRequestedPackage ?: JSONObject.NULL)
                .put("windows", JSONArray(active.windowDetails))
                .put("return_history", returnHistory())
                .put("last_exit_reason", lastExitReason ?: JSONObject.NULL)
                .put("last_exit_source", lastExitSource ?: JSONObject.NULL)
                .put("last_start_block_reason", lastStartBlockReason ?: JSONObject.NULL)
                .put("category", pkg?.takeIf { it in allowed }?.let { rules.category(it).wire } ?: JSONObject.NULL)
                .put("block_reasons", JSONArray(pkg?.takeIf { it in allowed }?.let { decision(it, today).reasons } ?: emptyList<String>())))
            .put("teams", teamsStatus())
            .put("mqtt_topic", mqtt?.deviceTopicPrefix.orEmpty()).put("last_command", lastCommand)
            .put("gap_seconds", deviceMissing(today) / 1000).put("permission", permissionAvailable).put("monitor_running", running)
            .put("mqtt_connected", mqtt?.isConnected() == true).put("overlay", prefs.getBoolean("feedback_overlay", true))
            .put("speech", prefs.getBoolean("feedback_speech", true)).put("thresholds", prefs.getString("feedback_thresholds", "10,5,1,0"))
            .put("overlay_permission", android.provider.Settings.canDrawOverlays(context))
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
        if (action !in setOf("pause", "stop", "status")) {
            launchError(pkg)?.let { return commandError(params, "playback_blocked", pkg).put("reason", it) }
        }
        // Scope validation and dispatch both use the same normalized package and session.
        return HoerweltMediaControl.targeted(context, params, session).also {
            if (action == "play" && it.optBoolean("executed")) HoerweltChildClose.opened(pkg)
        }
    }

    /** Local child action only: no MQTT command or parent policy mutation. */
    fun closeChildApps(requested: String, activity: MainActivity?): JSONObject {
        fun failed(reason: String) = JSONObject().put("executed", false).put("error", reason)
        if (activity?.hasWindowFocus() != true || !MainActivity.kioskScreenActive ||
            !isRestrictedKiosk(context) ||
            context.getSystemService(android.os.PowerManager::class.java)?.isInteractive != true ||
            context.getSystemService(android.app.KeyguardManager::class.java)?.isKeyguardLocked != false)
            return failed("child_launcher_required")
        val owner = context.getSystemService(android.app.admin.DevicePolicyManager::class.java)
            ?: return failed("device_owner_required")
        if (!owner.isDeviceOwnerApp(context.packageName) || !owner.isLockTaskPermitted(context.packageName))
            return failed("device_owner_required")
        val allowed = remoteApps.readAllowedPackages() ?: return failed("app_list_unavailable")
        val protectedPackages = HoerweltLockTaskPolicy.systemSettingsPackages(context) + context.packageName + "android"
        val targets = HoerweltChildClose.targets(allowed.filter(remoteApps::installed).toSet(), requested, protectedPackages)
            .filterTo(mutableSetOf()) { pkg ->
                // Never remove a package sharing Hörwelt's own UID.
                runCatching { context.packageManager.getApplicationInfo(pkg, 0).uid != context.applicationInfo.uid }
                    .getOrDefault(false)
            }
        if (requested.isNotEmpty() && requested !in targets) return failed("app_not_allowed")
        if (targets.isEmpty()) return JSONObject().put("executed", true).put("confirmed", false)
        val mediaTargets = targets - HoerweltTeams.PACKAGE
        HoerweltChildClose.hold(mediaTargets)
        val sessions = runCatching { HoerweltMediaControl.sessions(context) }.getOrNull()
        var mediaOk = sessions != null || mediaTargets.isEmpty()
        for (controller in sessions.orEmpty().filter { it.packageName in mediaTargets }) {
            if (!stopForChild(controller)) mediaOk = false
        }
        // Teams is separately supervised: closing it must revoke, never restore its pilot grant.
        val teamsOk = HoerweltTeams.PACKAGE !in targets || HoerweltTeams.closeWindow(context)
        val tasksOk = runCatching { HoerweltChildClose.finishTasks(context, owner, mediaTargets) }.getOrDefault(false)
        requestRefresh()
        return JSONObject().put("executed", tasksOk && teamsOk && mediaOk).put("confirmed", false)
            .put("error", if (!tasksOk || !teamsOk) "task_close_failed"
                else if (!mediaOk) "media_stop_unconfirmed" else JSONObject.NULL)
    }

    // Pause first to preserve listening position; stop is the fallback. No global media key.
    private fun stopForChild(controller: MediaController): Boolean = runCatching {
        val state = controller.playbackState ?: return@runCatching false
        if (state.state in setOf(PlaybackState.STATE_PAUSED, PlaybackState.STATE_STOPPED, PlaybackState.STATE_NONE))
            return@runCatching true
        when {
            state.actions and PlaybackState.ACTION_PAUSE != 0L -> controller.transportControls.pause()
            state.actions and PlaybackState.ACTION_STOP != 0L -> controller.transportControls.stop()
            else -> return@runCatching false
        }
        true
    }.getOrDefault(false)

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
        launchError(pkg)?.let { return commandError(params, "playback_blocked", pkg).put("reason", it) }
        val error = remoteApps.open(pkg, launcher)
        if (error != null) return commandError(params, error, pkg)
        recordApprovedLaunch(pkg)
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
            .put("play_allowed", session?.let { !decision(it.packageName, today, sessions != null).blocked } ?: false)
    }

    fun policy(params: JSONObject?, source: String = "ha"): JSONObject {
        val scope = when (params?.optString("scope")) {
            "device" -> null
            "screen" -> SCREEN_SCOPE
            else -> params?.optString("package").orEmpty()
        }
        val action = params?.optString("action").orEmpty()
        val result = JSONObject().put("package", if (scope == SCREEN_SCOPE) "" else scope.orEmpty())
            .put("action", action).put("scope", when (scope) { null -> "device"; SCREEN_SCOPE -> "screen"; else -> "app" })
        val value = params?.optString("value").orEmpty()
        val checked = source == "ha_h1"
        val id = params?.optString("request_id").orEmpty().take(64)
        if (checked) result.put("request_id", id).put("protocol", "h1")
        val error = when {
            source == "local" && action in setOf("device_lock", "bonus_subtract") && isRestrictedKiosk(context) -> "parent_mode_required"
            checked && (!HoerweltWeek.validRequest(id) || params == null || params.optInt("v") != 1 ||
                params.optString("scope") !in setOf("device", "screen", "app") || params.optLong("revision", -1) < 0 ||
                action !in setOf("device_lock", "bonus_subtract", "limit_minutes", "bonus_add", "bonus_minutes", "blocked", "limits_enabled", "schedule", "week_profile", "travel_until", "category")) ->
                "invalid_h1_request"
            checked && !HoerweltWeek.fresh(params?.optLong("issued_ms", -1) ?: -1, System.currentTimeMillis()) -> "expired_request"
            scope != null && scope != SCREEN_SCOPE && scope !in remoteApps.allowedPackages() -> "unknown_app"
            scope == HoerweltTeams.PACKAGE && action == "category" && value == TimeCategory.HEARING.wire ->
                "teams_is_not_media"
            action == "category" && value == TimeCategory.HEARING.wire && scope != null &&
                scope !in known -> "media_support_unconfirmed"
            else -> {
                if (running) refresh()
                val accountingDay = day()
                if (checked && action in setOf("bonus_add", "bonus_subtract", "bonus_minutes") && params?.optString("day") != accountingDay) {
                    return result.put("executed", false).put("confirmed", false).put("error", "day_conflict")
                }
                val changed = rules.change(scope, action, value, accountingDay, source,
                    if (params?.has("revision") == true) params.optLong("revision", -1) else null)
                if (changed == null && action == "category") {
                    sample = sample?.let { before ->
                        before.copy(hearing = before.hearing - scope.orEmpty(),
                            visible = before.visible.takeUnless { it == scope })
                    }
                }
                changed
            }
        }
        if (error != null) return result.put("executed", false).put("confirmed", false).put("error", error)
        lastPublished = -5_000L
        if (action == "device_lock" && running) runCatching { refresh() }.onFailure {
            android.util.Log.w("HoerweltMonitor", "Immediate lock reconciliation failed", it)
        }
        requestRefresh()
        val blocked = if (rules.deviceLocked()) true
            else if (scope == null || scope == SCREEN_SCOPE) rules.reasons(scope, day(), rules.used(scope, day())).isNotEmpty()
            else decision(scope, day()).blocked
        if (checked) result.put("applied", scopeState(scope, day()))
        return result.put("executed", true).put("confirmed", true).put("revision", rules.revision(scope)).put("blocked", blocked)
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

    private fun recordUsage(current: Sample, today: String) {
        val before = sample
        val edit = prefs.edit()
        val latest = prefs.getString("latest_time_day", "").orEmpty()
        if (today != latest) edit.putString("latest_time_day", today)
        fun credits(continuous: Boolean): Map<String, Long> {
            if (before == null) return emptyMap()
            val split = HoerweltBudget.credits(before.time, current.time, continuous)
            // While the local clock is behind its last accepted day, retain the current budget.
            return split.entries.groupBy { HoerweltBudget.accountingDay(it.key, latest) }
                .mapValues { (_, entries) -> entries.sumOf { it.value } }
        }
        val network = HoerweltAudio.get(context).networkCredits(before?.time, current.time).entries
            .groupBy { HoerweltBudget.accountingDay(it.key, latest) }.mapValues { (_, parts) -> parts.sumOf { it.value } }
        if (network.isNotEmpty()) {
            rules.addUsage(edit, HoerweltAudio.NETWORK_SCOPE, network)
            rules.addUsage(edit, HoerweltAudio.NETWORK_SCOPE, network, hearingOnly = true)
        }
        if (before != null) {
            var anyHearing = false
            var anyContinuous = false
            for ((pkg, tokens) in current.hearing) {
                val prior = before.hearing[pkg] ?: continue
                val continuous = HoerweltBudget.matchingPlayback(prior, tokens, before.time.elapsed) ?: continue
                val time = credits(continuous)
                rules.addUsage(edit, pkg, time)
                rules.addUsage(edit, pkg, time, hearingOnly = true)
                anyHearing = true
                anyContinuous = anyContinuous || continuous
            }
            val charged = AnnouncementContract.unionCredits(if (anyHearing) credits(anyContinuous) else emptyMap(), network)
            if (charged.isNotEmpty()) rules.addUsage(edit, null, charged)
            if (before.hearing.isNotEmpty() && !anyContinuous &&
                current.time.elapsed - before.time.elapsed > 15_000L) {
                edit.putString("gap_day", today)
                    .putLong("device_missing", deviceMissing(today) + current.time.elapsed - before.time.elapsed)
            }
            val visible = current.visible
            if (visible != null && visible == before.visible && current.screenCategory == before.screenCategory) {
                val time = credits(false)
                rules.addUsage(edit, visible, time)
                if (current.screenCategory == TimeCategory.SCREEN) rules.addUsage(edit, SCREEN_SCOPE, time)
            }
        }
        if (today != latest) check(edit.commit()) { "Day rollover not persisted" } else edit.apply()
        sample = current
    }

    private fun enforceForeground(allowed: Set<String>, today: String, now: Long, pairingAllowed: Boolean) {
        val active = observation
        val pkg = active.packageName
        val candidate = when {
            !active.kiosk || !active.interactive || active.locked -> null
            pkg == context.packageName -> null
            pairingAllowed && !rules.deviceLocked() -> null
            pkg == HoerweltTeams.PACKAGE -> launchError(pkg)
            active.source == "picture_in_picture" -> "picture_in_picture"
            active.source == "multiple_windows" -> "multiple_windows"
            !active.reliable && allowed.any { rules.needsObservation(it, today) } ->
                if (active.accessibility) "foreground_unconfirmed" else "foreground_access_required"
            pkg != null && pkg !in allowed -> "app_not_allowed"
            pkg != null -> decision(pkg, today).reasons.firstOrNull()
            else -> null
        }
        val pending = foregroundRetry.pendingLaunch(now)
        if (pending != null && (!active.kiosk || !active.interactive || active.locked ||
                !active.accessibility || (pkg != null && pkg != context.packageName) ||
                pending !in allowed || decision(pending, today).reasons.isNotEmpty())) {
            foregroundRetry.resetLaunch()
        }
        val reason = foregroundRetry.blockReason(candidate, now)
        if (reason == null) {
            if (candidate != null) requestRefresh()
            return
        }
        if (now - lastExit < 2_500L) return
        lastExit = now
        lastExitReason = reason
        lastExitSource = active.source
        recordReturn(reason, active, now)
        android.util.Log.w("HoerweltMonitor",
            "Returning to Hörwelt: reason=$reason source=${active.source} package=$pkg accessibility=${active.accessibility}")
        val shown = hoerweltBlockMessage(reason)
        runCatching {
            MainActivity.blockAutoRelaunch = true
            context.startActivity(Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra("voluntaryReturn", true))
            android.widget.Toast.makeText(context, shown, android.widget.Toast.LENGTH_SHORT).show()
        }.onFailure { android.util.Log.w("HoerweltMonitor", "Return to Hörwelt denied", it) }
    }

    private fun refresh() {
        val sessions = try {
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
        permissionAvailable = sessions != null
        syncCallbacks(sessions.orEmpty())
        val configured = remoteApps.readAllowedPackages()
        if (configured != null) lastAllowed = configured
        val allowed = lastAllowed.filterTo(mutableSetOf(), remoteApps::installed)
        val byApp = sessions.orEmpty().filter { it.packageName in allowed }.groupBy { it.packageName }
        val uniquelyPlaying = byApp.filterValues { group ->
            group.any { it.playbackState?.state == PlaybackState.STATE_PLAYING }
        }.keys.singleOrNull()
        if (uniquelyPlaying != null && prefs.getString("launcher_last_media", null) != uniquelyPlaying) {
            prefs.edit().putString("launcher_last_media", uniquelyPlaying).apply()
        }
        val verifiedMedia = byApp.filterValues { group -> group.any { it.playbackState != null } }.keys
        if (known.addAll(verifiedMedia)) prefs.edit().putStringSet("packages", known.toSet()).apply()
        observation = foreground.read()
        val pairingAllowed = HoerweltPairingWindow.reconcile(context, observation.source, observation.packageName, rules.deviceLocked())
        if (pairingAllowed && observation.source == "bluetooth_pairing_transition") requestRefresh()
        observation.packageName?.takeIf { observation.reliable && it in allowed }?.let { lastConfirmedPackage = it }
        val time = clock()
        val today = HoerweltBudget.accountingDay(time.date, prefs.getString("latest_time_day", "").orEmpty())
        val visible = observation.packageName?.takeIf {
            HoerweltBudget.countsForeground(observation.interactive, observation.locked, observation.kiosk,
                observation.reliable, it in allowed) && rules.category(it) != TimeCategory.HEARING
        }
        val hearing = byApp.filterKeys { rules.category(it) == TimeCategory.HEARING }.mapValues { (_, group) ->
            group.mapNotNull { controller ->
                val state = controller.playbackState
                if (state?.state != PlaybackState.STATE_PLAYING) null
                else controller.sessionToken to state.lastPositionUpdateTime
            }.toMap()
        }.filterValues { it.isNotEmpty() }
        recordUsage(Sample(time, hearing, visible, visible?.let(rules::category)), today)
        run {
            if (HoerweltTeams.needsReconciliation() && (!HoerweltTeams.active() || configured == null ||
                    HoerweltTeams.PACKAGE !in allowed || teamsPolicyError(today) != null ||
                    !observation.kiosk || HoerweltTeams.installBlock(context) != null)) {
                HoerweltTeams.closeWindow(context)
            }
            enforceForeground(allowed, today, time.elapsed, pairingAllowed)
            val restricted = allowed.filter { rules.needsObservation(it, today) }
            val unknownMedia = restricted.filterTo(mutableSetOf()) { pkg ->
                rules.category(pkg) == TimeCategory.HEARING &&
                    (sessions == null || byApp[pkg].orEmpty().any { it.playbackState == null })
            }
            // Give controllers time to publish an initial state. Lost permission has no such transient.
            unconfirmedSince.keys.retainAll(unknownMedia)
            if (!observation.kiosk) unreliableMediaHeld.clear()
            unreliableMediaHeld.retainAll(restricted.filter { rules.category(it) == TimeCategory.HEARING }.toSet())
            for (pkg in unknownMedia) {
                if (sessions != null && time.elapsed - unconfirmedSince.getOrPut(pkg) { time.elapsed } >= 3_000L)
                    unreliableMediaHeld.add(pkg)
            }
            val fallbackPackages = if (observation.kiosk) restricted.filterTo(mutableSetOf()) { pkg ->
                when (rules.category(pkg)) {
                    TimeCategory.HEARING -> sessions == null || pkg in unreliableMediaHeld
                    else -> !observation.accessibility
                }
            } else emptySet()
            // Escalate only if the blocked app keeps playing despite session-scoped pause/stop.
            val blocked = allowed.filterTo(mutableSetOf()) { rules.decision(it, today).blocked }
            val blockedPlaying = byApp.filterKeys { it in blocked }.filterValues { group ->
                group.any { it.playbackState?.state == PlaybackState.STATE_PLAYING }
            }.keys
            blockedPlayingSince.keys.retainAll(blockedPlaying)
            if (!observation.kiosk) ineffectiveTransport.clear()
            ineffectiveTransport.retainAll(blocked)
            if (observation.kiosk) for (pkg in blockedPlaying) {
                if (time.elapsed - blockedPlayingSince.getOrPut(pkg) { time.elapsed } >= 4_000L)
                    ineffectiveTransport.add(pkg)
            }
            if (configured != null || lastAllowed.isNotEmpty())
                observationGuard.reconcile(fallbackPackages + ineffectiveTransport +
                    if (observation.kiosk && rules.deviceLocked()) allowed - context.packageName else emptySet())
        }

        // Keep the 5 s MQTT cadence, even though foreground enforcement samples more often.
        val client = mqtt?.takeIf { it.isConnected() && time.elapsed - lastPublished >= 5_000L }
        if (client != null) {
            lastPublished = time.elapsed
            if (!deviceAdvertised) {
                publishDeviceDiscovery(client)
                deviceAdvertised = true
            }
            if (configured != null) syncDiscovery(client, allowed)
            client.publish("${client.deviceTopicPrefix}/family/teams/state",
                teamsStatus().toString(), qos = 0, retained = false)
            val hearingState = scopeState(null, today).put("day", today)
                .put("observed_gap_seconds", deviceMissing(today) / 1000).put("playing", hearing.isNotEmpty())
                .put("kiosk_locked", observation.kiosk).put("accessibility", observation.accessibility)
                .put("device_owner", context.getSystemService(android.app.admin.DevicePolicyManager::class.java)
                    ?.isDeviceOwnerApp(context.packageName) ?: JSONObject.NULL)
                .put("snapshot_ms", System.currentTimeMillis())
                .put("native_voice_warnings", prefs.getBoolean("feedback_speech", true))
                .put("permission", sessions != null)
                .put("effective_block", rules.reasons(null, today, rules.used(null, today)).isNotEmpty())
            client.publish("${client.deviceTopicPrefix}/media/device/state", hearingState.toString(), qos = 0, retained = false)
            client.publish("${client.deviceTopicPrefix}/media/screen/state", scopeState(SCREEN_SCOPE, today)
                .put("day", today).put("active", visible != null && rules.category(visible) == TimeCategory.SCREEN)
                .put("foreground_reliable", observation.reliable).put("accessibility", observation.accessibility)
                .toString(), qos = 0, retained = false)
            client.publish("${client.deviceTopicPrefix}/media/player/state",
                playerSnapshot(sessions, allowed, today).toString(), qos = 0, retained = false)
            client.publish("${client.deviceTopicPrefix}/media_monitor", JSONObject()
                .put("permission", sessions != null).put("packages", JSONArray(known.sorted())).toString(), qos = 0, retained = false)
        }

        var feedbackSeconds: Long? = null
        var blockedHearing = false
        var allowedHearing = false
        for (pkg in allowed) {
            if (pkg == HoerweltTeams.PACKAGE) {
                if (client != null) client.publish("${client.deviceTopicPrefix}/media/app/$pkg/state",
                    scopeState(pkg, today).toString(), qos = 0, retained = false)
                continue
            }
            val matching = byApp[pkg].orEmpty()
            val active = matching.filter { it.playbackState?.state == PlaybackState.STATE_PLAYING }
            val result = decision(pkg, today)
            // Closed apps may keep an Android service alive; do not let their media restart
            // until a deliberate local/HA launch or Play. This does not change any time rule.
            if (observation.kiosk && HoerweltChildClose.isHeld(pkg) && active.isNotEmpty() &&
                time.elapsed - (lastPause[pkg] ?: -5_000L) >= 2_000L) {
                lastPause[pkg] = time.elapsed
                for (controller in active) stopForChild(controller)
            }
            if (pkg in hearing) {
                if (result.blocked) blockedHearing = true else {
                    allowedHearing = true
                    feedbackSeconds = HoerweltSchedule.minRemaining(feedbackSeconds, result.remaining)
                }
            }
            var enforcement = if (result.blocked) "not_playing" else "allowed"
            if (result.blocked && sessions == null) enforcement = "permission_required"
            if (result.blocked && active.isNotEmpty()) {
                enforcement = "pause_requested"
                if (time.elapsed - (lastPause[pkg] ?: -5_000L) >= 2_000L) {
                    lastPause[pkg] = time.elapsed
                    for (controller in active) {
                        val actions = controller.playbackState?.actions ?: 0L
                        try {
                            when {
                                actions and PlaybackState.ACTION_PAUSE != 0L -> controller.transportControls.pause()
                                actions and PlaybackState.ACTION_STOP != 0L -> controller.transportControls.stop()
                                else -> enforcement = "unsupported"
                            }
                        } catch (_: Exception) { enforcement = "failed" }
                    }
                }
            }
            if (client == null) continue
            val selected = HoerweltMediaControl.select(matching)
            val data = selected?.let(HoerweltMediaControl::snapshot) ?: JSONObject()
                .put("playback", if (sessions == null) "permission_required" else if (matching.isEmpty()) "inactive" else "ambiguous")
                .put("title", JSONObject.NULL).put("position_ms", JSONObject.NULL).put("estimated_position_ms", JSONObject.NULL)
                .put("duration_ms", JSONObject.NULL).put("speed", JSONObject.NULL).put("supported_actions", 0)
            val state = scopeState(pkg, today)
            for (key in state.keys()) data.put(key, state.get(key))
            val globalScope = if (rules.category(pkg) == TimeCategory.SCREEN) SCREEN_SCOPE else null
            val globalReasons = if (rules.category(pkg) == TimeCategory.EXEMPT) emptyList()
                else rules.reasons(globalScope, today, rules.used(globalScope, today))
            data.put("active", matching.isNotEmpty()).put("playing", active.isNotEmpty())
                .put("sessions", matching.size).put("day", today).put("effective_block", result.blocked)
                .put("device_block", rules.reasons(null, today, rules.used(null, today)).isNotEmpty())
                .put("device_block_reasons", JSONArray(rules.reasons(null, today, rules.used(null, today))))
                .put("time_global_block_reasons", JSONArray(globalReasons))
                .put("app_block", rules.reasons(pkg, today, rules.used(pkg, today)).isNotEmpty())
                .put("enforcement", enforcement).put("permission", sessions != null)
            client.publish("${client.deviceTopicPrefix}/media/app/$pkg/state", data.toString(), qos = 0, retained = false)
        }
        // A speech warning for a blocked app must not interrupt another still-authorized session.
        feedback.update(today + ":" + hearing.keys.sorted().joinToString(","), feedbackSeconds, hearing.isNotEmpty(),
            blockedHearing && !allowedHearing, sessions != null, allowSpeech = visible == null)
    }

    private val appTimeEntities = listOf("sensor" to "time_used", "sensor" to "time_remaining",
        "binary_sensor" to "time_active", "select" to "time_category")

    private fun syncDiscovery(client: KioskMqttClient, allowed: Set<String>) {
        val trackingKey = "time_discovery:${client.deviceTopicPrefix}:$discoveryPrefix"
        val previousApps = prefs.getStringSet(trackingKey, emptySet()).orEmpty()
        for (pkg in previousApps - allowed) {
            val node = HoerweltTime.discoveryNodeId("hoerwelt_${client.deviceId}_$pkg")
            for ((kind, id) in appTimeEntities)
                client.publish("$discoveryPrefix/$kind/$node/$id/config", "", qos = 1, retained = true)
        }
        advertised.retainAll(allowed)
        openAdvertised.retainAll(allowed)
        for (pkg in allowed) {
            if (advertised.add(pkg)) publishDiscovery(client, pkg)
            if (allowControl && openAdvertised.add(pkg)) publishOpenDiscovery(client, pkg)
        }
        if (previousApps != allowed) prefs.edit().putStringSet(trackingKey, allowed.toSet()).apply()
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
    private fun publishScreenDiscovery(client: KioskMqttClient, device: JSONObject, id: String) {
        val prefix = client.deviceTopicPrefix
        fun publish(kind: String, suffix: String, name: String, field: String, command: String? = null) {
            val config = JSONObject().put("unique_id", "${id}_$suffix").put("name", name)
                .put("device", device).put("availability_topic", client.availabilityTopic)
                .put("state_topic", "$prefix/media/screen/state").put("value_template", "{{ value_json.$field }}")
            if (command == null) config.put("expire_after", 30).put("unit_of_measurement", "s")
            else config.put("command_topic", "$prefix/set/screen/$command").put("min", 0).put("max", 1440)
                .put("step", 1).put("mode", "box").put("unit_of_measurement", "min").put("retain", false)
            client.publish("$discoveryPrefix/$kind/$id/$suffix/config", config.toString(), qos = 1, retained = true)
        }
        publish("sensor", "screen_used", "Bildschirmzeit heute", "used_seconds")
        if (allowControl) {
            publish("number", "screen_limit", "Bildschirmzeit Tageslimit", "limit_minutes", "limit_minutes")
            publish("number", "screen_bonus", "Bildschirmzeit Zusatzzeit", "bonus_minutes", "bonus_minutes")
        }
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
        listOf("installed" to "Teams installiert", "prepared" to "Teams eingerichtet",
            "supervised" to "Teams beaufsichtigt freigegeben",
            "screen_exempt" to "Teams von Bildschirmzeit ausgenommen").forEach { (field, name) ->
            publish("binary_sensor", "teams_$field", name) {
                put("state_topic", "$prefix/family/teams/state")
                put("value_template", "{{ 'ON' if value_json.$field else 'OFF' }}").put("expire_after", 30)
            }
        }
        publish("sensor", "teams_permissions", "Teams Berechtigungen (Android)") {
            put("state_topic", "$prefix/family/teams/state").put("expire_after", 30)
            put("value_template", "{% if value_json.installed %}Mikrofon: {{ value_json.microphone }} · Kamera: {{ value_json.camera }} · Android-Benachrichtigungsrecht: {{ value_json.notifications }}{% else %}Nicht installiert{% endif %}")
        }
        publishScreenDiscovery(client, device, id)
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
        sensor("time_used", "App-Nutzungszeit heute", "{{ value_json.used_seconds }}", "s")
        sensor("time_remaining", "Wirksame Restzeit", "{{ value_json.combined_remaining_seconds if value_json.combined_remaining_seconds is not none else 'None' }}", "s")
        publish("binary_sensor", "time_active", "App-Nutzung aktiv") {
            put("state_topic", stateTopic).put("expire_after", 30)
            put("value_template", "{{ 'ON' if value_json.usage_active else 'OFF' }}")
        }
        if (allowControl) {
            publish("select", "time_category", "Zeitkategorie") {
                put("state_topic", stateTopic).put("value_template", "{{ value_json.category }}")
                put("command_topic", "$cmd/category").put("retain", false)
                put("options", JSONArray(TimeCategory.entries.map { it.wire }))
            }
        }
        if (pkg == HoerweltTeams.PACKAGE) return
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

internal fun hoerweltBlockMessage(reason: String): String = when {
    reason == "device_lock" -> "Hörwelt ist von deinen Eltern gesperrt."
    reason == "teams_supervision_required" -> "Telefon nur mit Elternfreigabe."
    reason.endsWith("_manual") || reason == "app_not_allowed" -> "Diese App ist gesperrt."
    reason.endsWith("_schedule") -> "Diese App ist gerade nicht dran."
    reason.endsWith("_daily_limit") -> "Deine Zeit für diese App ist aufgebraucht."
    reason == "foreground_access_required" -> "Die App-Überwachung ist ausgefallen. Bitte sag deinen Eltern Bescheid."
    reason == "media_access_required" -> "Die Hörzeit kann gerade nicht erfasst werden. Bitte sag deinen Eltern Bescheid."
    reason == "foreground_unconfirmed" -> "Hörwelt konnte die offene App nicht erkennen. Öffne sie bitte erneut."
    reason == "multiple_windows" || reason == "picture_in_picture" -> "Bitte verwende immer nur eine App auf dem Bildschirm."
    else -> "Diese App kann gerade nicht sicher überwacht werden."
}
