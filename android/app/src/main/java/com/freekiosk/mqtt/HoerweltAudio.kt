package com.freekiosk.mqtt

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.media.session.MediaController
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.freekiosk.HoerweltMediaControl
import org.json.JSONObject
import java.util.Locale
import kotlin.math.sin

/** Single native output path; only signed parent speech and the existing local warnings are exempt. */
internal class HoerweltAudio private constructor(private val context: Context) {
    companion object {
        const val NETWORK_SCOPE = "com.freekiosk.network_audio"
        @Volatile private var instance: HoerweltAudio? = null
        @Synchronized fun get(context: Context) =
            instance ?: HoerweltAudio(context.applicationContext).also { instance = it }
    }

    private enum class Kind { NETWORK, PARENT, WARNING }
    private data class Task(
        val id: String, val kind: Kind, val source: String, val volume: Int,
        val text: String = "", val url: String? = null, val loop: Boolean = false, val beep: Boolean = false,
        val deadline: Long, val startBy: Long = deadline, val locale: Locale? = null, val voice: String? = null,
        val result: (String, String?) -> Unit = { _, _ -> },
    )
    private data class Paused(val controller: MediaController, val oldUpdate: Long, val requestAt: Long, var confirmedAt: Long? = null)
    private val handler = Handler(Looper.getMainLooper())
    private val prefs = context.getSharedPreferences("hoerwelt_announcements", Context.MODE_PRIVATE)
    private val audio = context.getSystemService(AudioManager::class.java)
    private val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private var current: Task? = null
    private var sequence = 0L
    private var engine: TextToSpeech? = null
    private var ready = false
    private var engineFailed = false
    private var focus: AudioFocusRequest? = null
    private var wake: PowerManager.WakeLock? = null
    private var tone: AudioTrack? = null
    private var player: MediaPlayer? = null
    private var paused: Paused? = null
    private var networkStart: Long? = null
    private val networkPeriods = mutableListOf<Pair<Long, Long>>()

    fun setKey(value: String): Boolean {
        if (value.isNotEmpty() && !AnnouncementContract.keyPattern.matches(value)) return false
        if (!prefs.edit().putString("key", value).commit()) return false
        if (current?.kind == Kind.PARENT) finish("cancelled", "key_changed", false)
        return true
    }
    fun hasKey() = prefs.getString("key", "").orEmpty().isNotEmpty()

    fun announce(action: String, target: String, data: JSONObject?, report: (String, String, String?, String?) -> Unit) {
        val fields = data ?: return
        val id = fields.optString("id")
        fun emit(status: String, error: String?) = report(id, status, error, null)
        val job = Announcement(id, fields.optLong("expires_ms", -1L), fields.optInt("volume", -1),
            fields.optBoolean("beep", false), fields.optString("text"))
        val key = prefs.getString("key", "").orEmpty()
        if (!AnnouncementContract.authenticate(key, fields.optString("signature"), target, action, job)) {
            if (AnnouncementContract.idPattern.matches(id)) emit("failed", if (key.isEmpty()) "not_paired" else "unauthorized")
            return
        }
        val now = System.currentTimeMillis()
        AnnouncementContract.reject(job, action, now)?.let { emit("failed", it); return }
        val journal = prefs.getStringSet("seen", emptySet()).orEmpty()
        if (AnnouncementContract.wasSeen(journal, id)) return
        val recent = journal.filter { it.split(':').getOrNull(1)?.toLongOrNull()?.let { timestamp -> timestamp >= now - 60_000L } == true }
        if (recent.size >= 18 || (action == "speak" && recent.count { it.endsWith(":speak") } >= 3)) {
            emit("failed", "rate_limited")
            return
        }
        // Keep only identifiers and timestamps, including after process death. Never persist speech text.
        val next = (journal.filter {
            it.split(':').getOrNull(1)?.toLongOrNull()?.let { timestamp -> timestamp >= now - 300_000L } == true
        }.sortedByDescending { it.split(':')[1].toLong() }.take(255) + "$id:$now:$action").toSet()
        if (!prefs.edit().putStringSet("seen", next).commit()) {
            emit("failed", "journal_unavailable"); return
        }
        report(id, "received", null, AnnouncementContract.pairingProof(key, target, id))
        if (action == "stop") {
            if (current?.kind == Kind.PARENT) finish("cancelled", "stopped", true)
            emit("completed", null)
            return
        }
        if (current?.kind == Kind.PARENT) { emit("failed", "busy"); return }
        if (current != null) finish("cancelled", "parent_priority", false)
        val local = SystemClock.elapsedRealtime()
        start(Task(id, Kind.PARENT, "mqtt", job.volume, text = job.text, beep = job.beep,
            deadline = local + AnnouncementContract.MAX_PLAY_MS, startBy = local + job.expires - now,
            result = { status, error -> emit(status, error) }))
    }

    fun legacy(command: String, params: JSONObject?, source: String, report: (String, String?) -> Unit = { _, _ -> }): String? {
        val monitor = HoerweltMonitor.get(context)
        val error = monitor.networkAudioBlock()
        if (error != null) return error
        val url = params?.optString("url")?.takeIf { it.isNotBlank() }
        val text = params?.optString("text").orEmpty()
        val volume = params?.optInt("volume", 50) ?: 50
        if (volume !in 0..100 || (command == "tts" && (text.isBlank() || text.length > 420))) return "invalid_audio"
        if (command == "audioPlay" && !validUrl(url)) return "invalid_audio_url"
        val dispatch = Runnable {
            val block = monitor.networkAudioBlock()
            if (block != null) { report("failed", block); return@Runnable }
            if (current?.kind == Kind.PARENT) { report("failed", "busy"); return@Runnable }
            if (current != null) finish("cancelled", "replaced", false)
            val limit = if (command == "audioPlay") 1_200_000L else 40_000L
            val now = SystemClock.elapsedRealtime()
            start(Task("network-${++sequence}", Kind.NETWORK, source, volume, text = if (command == "tts") text else "",
                url = if (command == "audioPlay") url else null, loop = params?.optBoolean("loop") == true,
                beep = command == "audioBeep", deadline = now + limit, startBy = now + 15_000L,
                locale = params?.optString("language")?.takeIf { it.isNotBlank() }?.let(Locale::forLanguageTag),
                voice = params?.optString("voice")?.takeIf { it.isNotBlank() }, result = report))
        }
        if (Looper.myLooper() == Looper.getMainLooper()) dispatch.run() else handler.post(dispatch)
        return null
    }

    private fun validUrl(value: String?): Boolean = value != null && value.length <= 2048 &&
        runCatching { Uri.parse(value).let { it.scheme in setOf("http", "https") && !it.host.isNullOrBlank() && it.userInfo == null } }
            .getOrDefault(false)

    /** Do not resume a session held by a parent announcement after an audio route loss. */
    fun audioRouteLost() {
        paused = null
        if (current?.kind == Kind.NETWORK) finish("cancelled", "audio_route_lost", false)
    }

    fun stopLegacy(source: String) = handler.post {
        if (current?.kind == Kind.NETWORK && current?.source == source) finish("cancelled", "stopped", false)
    }

    fun disconnected() {
        if (current?.source == "mqtt") finish("failed", "connection_lost", true)
    }

    fun warning(text: String) {
        if (current != null) return
        val now = SystemClock.elapsedRealtime()
        start(Task("warning-${++sequence}", Kind.WARNING, "local", 100, text = text, deadline = now + 12_000L))
    }

    private fun start(task: Task) {
        current = task
        if (audio == null || audio.mode != AudioManager.MODE_NORMAL) { finish("failed", "audio_busy", false); return }
        try {
            wake = context.getSystemService(PowerManager::class.java)
                ?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Hoerwelt:audio")?.apply {
                    setReferenceCounted(false)
                    acquire((task.deadline - SystemClock.elapsedRealtime()).coerceAtLeast(1L))
                }
            if (task.kind == Kind.PARENT) interruptSession()
            val change = AudioManager.OnAudioFocusChangeListener { value ->
                if (value == AudioManager.AUDIOFOCUS_LOSS || value == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT)
                    handler.post { if (current === task) finish("failed", "focus_lost", false) }
            }
            if (Build.VERSION.SDK_INT >= 26) {
                val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attributes).setOnAudioFocusChangeListener(change, handler).build()
                if (audio.requestAudioFocus(request) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
                    finish("failed", "focus_denied", true); return
                }
                focus = request
            } else {
                finish("failed", "focus_unavailable", true); return
            }
            watch(task)
            if (current !== task) return
            if (task.url != null) playUrl(task) else if (task.beep) playBeep(task) else speakText(task)
        } catch (_: Exception) { if (current === task) finish("failed", "audio_error", true) }
    }

    private fun watch(task: Task) {
        if (current !== task) return
        confirmPause()
        val now = SystemClock.elapsedRealtime()
        val started = outputStarted
        val error = when {
            now >= task.deadline || (!started && now >= task.startBy) -> "timeout"
            task.kind == Kind.NETWORK -> HoerweltMonitor.get(context).networkAudioBlock()
            else -> null
        }
        if (error != null) finish("failed", error, true)
        else handler.postDelayed({ watch(task) }, 250L)
    }

    private var outputStarted = false
    private fun started(task: Task) {
        if (current !== task || outputStarted) return
        outputStarted = true
        if (task.kind == Kind.NETWORK) networkStart = SystemClock.elapsedRealtime()
        task.result("started", null)
    }

    private fun playUrl(task: Task) {
        val media = MediaPlayer()
        player = media
        media.setAudioAttributes(attributes)
        media.setDataSource(task.url!!)
        media.isLooping = task.loop
        val vol = task.volume / 100f
        media.setVolume(vol, vol)
        media.setOnPreparedListener {
            if (current !== task) return@setOnPreparedListener
            val blocked = HoerweltMonitor.get(context).networkAudioBlock()
            if (blocked != null || SystemClock.elapsedRealtime() >= task.startBy) finish("failed", blocked ?: "timeout", false)
            else runCatching { it.start(); started(task) }.onFailure { finish("failed", "audio_error", false) }
        }
        media.setOnCompletionListener { if (current === task) finish("completed", null, true) }
        media.setOnErrorListener { _, _, _ ->
            if (current === task) finish("failed", "audio_error", true)
            true
        }
        media.prepareAsync()
    }

    private fun playBeep(task: Task) {
        val rate = 22050
        val samples = ShortArray(rate / 5) { i -> (sin(i * 2 * Math.PI * 440 / rate) * 6500).toInt().toShort() }
        val track = AudioTrack.Builder().setAudioAttributes(attributes)
            .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setBufferSizeInBytes(samples.size * 2).setTransferMode(AudioTrack.MODE_STATIC).build()
        tone = track
        check(track.write(samples, 0, samples.size) == samples.size)
        track.setVolume(task.volume / 100f)
        track.play()
        started(task)
        handler.postDelayed({
            if (current === task) {
                releaseTone()
                if (task.text.isEmpty()) finish("completed", null, true) else speakText(task)
            }
        }, 220L)
    }

    private fun speakText(task: Task) {
        try {
            if (SystemClock.elapsedRealtime() >= task.startBy) { finish("failed", "expired", true); return }
            if (engineFailed) { finish("failed", "tts_unavailable", true); return }
            if (engine == null) {
                engine = TextToSpeech(context) { status ->
                    handler.post {
                        ready = status == TextToSpeech.SUCCESS
                        engineFailed = !ready
                        current?.takeIf { it.text.isNotEmpty() && it.url == null && tone == null }?.let(::speakText)
                    }
                }
                return
            }
            if (!ready) return
            val tts = engine ?: return
            val locale = task.locale ?: Locale.GERMANY
            val offline = tts.voices.orEmpty().filter {
                it.locale.language == locale.language && !it.isNetworkConnectionRequired &&
                    "notInstalled" !in it.features.orEmpty()
            }
            val voice = offline.firstOrNull { it.name == task.voice } ?: offline.maxByOrNull { it.quality }
            val usable = if (voice != null) tts.setVoice(voice) == TextToSpeech.SUCCESS
                else task.kind == Kind.NETWORK && tts.setLanguage(locale) >= TextToSpeech.LANG_AVAILABLE
            if (!usable) { finish("failed", "voice_missing", true); return }
            tts.setAudioAttributes(attributes)
            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(id: String?) { handler.post { if (current === task && id == task.id) started(task) } }
                override fun onDone(id: String?) { handler.post { if (current === task && id == task.id) finish("completed", null, true) } }
                override fun onError(id: String?) { handler.post { if (current === task && id == task.id) finish("failed", "tts_error", true) } }
            })
            val volume = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, task.volume / 100f) }
            if (tts.speak(task.text, TextToSpeech.QUEUE_FLUSH, volume, task.id) != TextToSpeech.SUCCESS)
                finish("failed", "tts_error", true)
        } catch (_: Exception) { finish("failed", "tts_error", true) }
    }

    private fun interruptSession() {
        val sessions = runCatching { HoerweltMediaControl.sessions(context) }.getOrNull().orEmpty()
        val controller = sessions.filter { it.playbackState?.state == PlaybackState.STATE_PLAYING }.singleOrNull() ?: return
        val state = controller.playbackState ?: return
        val actions = PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY
        if ((state.actions and actions) != actions) return
        if (!HoerweltMonitor.get(context).mayResume(controller.packageName)) return
        paused = Paused(controller, state.lastPositionUpdateTime, SystemClock.elapsedRealtime())
        controller.transportControls.pause()
    }

    private fun confirmPause() {
        val prior = paused ?: return
        val state = prior.controller.playbackState ?: return
        if (prior.confirmedAt == null && state.state == PlaybackState.STATE_PAUSED &&
            state.lastPositionUpdateTime > prior.oldUpdate &&
            state.lastPositionUpdateTime in prior.requestAt..(prior.requestAt + 1_000L)) prior.confirmedAt = state.lastPositionUpdateTime
    }

    private fun releaseTone() {
        tone?.let { track -> runCatching { track.stop() }; runCatching { track.release() } }
        tone = null
    }

    private fun finish(status: String, reason: String?, resume: Boolean) {
        val task = current ?: return
        confirmPause()
        current = null
        outputStarted = false
        networkStart?.let {
            networkPeriods.add(it to SystemClock.elapsedRealtime())
            networkStart = null
        }
        runCatching { engine?.stop() }
        releaseTone()
        runCatching { player?.release() }
        player = null
        if (Build.VERSION.SDK_INT >= 26) focus?.let { request -> runCatching { audio?.abandonAudioFocusRequest(request) } }
        focus = null
        wake?.let { lock -> if (lock.isHeld) runCatching { lock.release() } }
        wake = null
        val previous = paused
        paused = null
        if (previous != null && task.kind == Kind.PARENT && resume) runCatching {
            val sessions = HoerweltMediaControl.sessions(context)
            val session = sessions.singleOrNull { it.sessionToken == previous.controller.sessionToken }
            val otherPlaying = sessions.any { it.sessionToken != session?.sessionToken &&
                it.playbackState?.state == PlaybackState.STATE_PLAYING }
            val state = session?.playbackState
            val matches = state?.state == PlaybackState.STATE_PAUSED && state.lastPositionUpdateTime == previous.confirmedAt
            if (AnnouncementContract.resumeAllowed(session != null, previous.confirmedAt != null, matches,
                    HoerweltMonitor.get(context).mayResume(previous.controller.packageName),
                    otherPlaying || audio?.mode != AudioManager.MODE_NORMAL))
                session?.transportControls?.play()
        }
        task.result(status, reason)
    }

    fun networkCredits(before: HoerweltBudget.Clock?, after: HoerweltBudget.Clock): Map<String, Long> {
        val periods = networkPeriods.toList() + listOfNotNull(networkStart?.let { it to after.elapsed })
        networkPeriods.clear()
        if (networkStart != null) networkStart = after.elapsed
        if (before == null || HoerweltBudget.credits(before, after, true).isEmpty()) return emptyMap()
        val credits = mutableMapOf<String, Long>()
        for ((start, stop) in periods) {
            val first = maxOf(start, before.elapsed)
            val last = minOf(stop, after.elapsed)
            if (last <= first) continue
            fun stamp(tick: Long) = after.copy(elapsed = tick, wall = after.wall - (after.elapsed - tick))
            for ((day, duration) in HoerweltBudget.credits(stamp(first), stamp(last), true))
                credits[day] = (credits[day] ?: 0L) + duration
        }
        return credits
    }
}
