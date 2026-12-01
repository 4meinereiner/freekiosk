package com.freekiosk

import android.content.ComponentName
import android.content.Context
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaSessionManager
import android.media.session.MediaController
import android.os.Build
import android.media.session.PlaybackState
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.view.KeyEvent
import org.json.JSONObject
import java.util.Locale

/** Native system media keys and explicitly targeted active media sessions. */
object HoerweltMediaControl {
    private val keys = mapOf(
        "playpause" to KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
        "play" to KeyEvent.KEYCODE_MEDIA_PLAY,
        "pause" to KeyEvent.KEYCODE_MEDIA_PAUSE,
        "stop" to KeyEvent.KEYCODE_MEDIA_STOP,
        "next" to KeyEvent.KEYCODE_MEDIA_NEXT,
        "nexttrack" to KeyEvent.KEYCODE_MEDIA_NEXT,
        "previous" to KeyEvent.KEYCODE_MEDIA_PREVIOUS,
        "prevtrack" to KeyEvent.KEYCODE_MEDIA_PREVIOUS,
        "headset" to KeyEvent.KEYCODE_HEADSETHOOK
    )
    fun keyCode(name: String): Int? = keys[name.trim().lowercase(Locale.ROOT)]
    fun isMediaKey(code: Int): Boolean = code in keys.values
    fun validPackage(pkg: String): Boolean = pkg.length <= 255 && pkg.matches(Regex("[A-Za-z0-9_]+([.][A-Za-z0-9_]+)+"))

    fun sessions(context: Context): List<MediaController> {
        val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
        return manager.getActiveSessions(ComponentName(context, HoerweltMediaListener::class.java))
    }

    fun select(sessions: List<MediaController>): MediaController? =
        if (sessions.size == 1) sessions.single() else sessions.filter { it.playbackState?.state == PlaybackState.STATE_PLAYING }.singleOrNull()

    fun stateName(state: Int?): String = when (state) {
        PlaybackState.STATE_PLAYING -> "playing"
        PlaybackState.STATE_PAUSED -> "paused"
        PlaybackState.STATE_STOPPED -> "stopped"
        PlaybackState.STATE_BUFFERING, PlaybackState.STATE_CONNECTING -> "buffering"
        PlaybackState.STATE_FAST_FORWARDING, PlaybackState.STATE_REWINDING -> "seeking"
        PlaybackState.STATE_ERROR -> "error"
        PlaybackState.STATE_NONE -> "idle"
        else -> "unknown"
    }

    fun snapshot(session: MediaController): JSONObject {
        val state = session.playbackState
        val meta = session.metadata
        val duration = meta?.takeIf { it.containsKey(MediaMetadata.METADATA_KEY_DURATION) }?.getLong(MediaMetadata.METADATA_KEY_DURATION)?.takeIf { it > 0 }
        val pos = state?.position?.takeIf { it >= 0 }
        val speed = state?.playbackSpeed?.takeIf { it.isFinite() }
        val estimate = if (pos != null && state?.state == PlaybackState.STATE_PLAYING && speed != null && state.lastPositionUpdateTime > 0) {
            (pos + ((SystemClock.elapsedRealtime() - state.lastPositionUpdateTime).coerceAtLeast(0) * speed).toLong()).coerceAtLeast(0).let { if (duration != null) it.coerceAtMost(duration) else it }
        } else pos
        return JSONObject().put("state", state?.state ?: JSONObject.NULL)
            .put("playback", stateName(state?.state)).put("position_ms", pos ?: JSONObject.NULL)
            .put("estimated_position_ms", estimate ?: JSONObject.NULL).put("duration_ms", duration ?: JSONObject.NULL)
            .put("speed", speed ?: JSONObject.NULL).put("supported_actions", state?.actions ?: 0L)
            .put("title", meta?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: meta?.description?.title?.toString() ?: JSONObject.NULL)
            .put("artist", meta?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: JSONObject.NULL)
            .put("album", meta?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: JSONObject.NULL)
    }

    fun dispatch(context: Context, code: Int): JSONObject {
        if (!isMediaKey(code)) return failure("unsupported_media_key")
        return try {
            val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val now = SystemClock.uptimeMillis()
            audio.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, code, 0))
            audio.dispatchMediaKeyEvent(KeyEvent(now, SystemClock.uptimeMillis(), KeyEvent.ACTION_UP, code, 0))
            JSONObject().put("executed", true).put("route", "audio_manager")
                .put("keyCode", code).put("confirmed", false)
        } catch (e: Exception) {
            failure(e.javaClass.simpleName)
        }
    }

    // Notification access must be granted manually by the administrator.
    // Do not inspect or forward notification contents.
    fun targeted(context: Context, params: JSONObject?, selected: MediaController? = null): JSONObject {
        val pkg = params?.optString("package", "")?.trim().orEmpty()
        val action = params?.optString("action", "")?.trim()?.lowercase(Locale.ROOT).orEmpty()
        val requestId = params?.optString("request_id", "")?.take(128).orEmpty()
        val result = try {
            if (!validPackage(pkg)) {
                failure("invalid_package")
            } else if (action !in setOf("play", "pause", "stop", "next", "previous", "seek", "status", "fast_forward", "rewind", "speed")) {
                failure("unsupported_action")
            } else {
                val matches = selected?.let { listOf(it) } ?: sessions(context).filter { it.packageName == pkg }
                val session = select(matches)
                if (session == null) {
                    failure(if (matches.isEmpty()) "no_active_session" else "ambiguous_session")
                } else {
                    val state = session.playbackState
                    val required = when (action) {
                        "play" -> PlaybackState.ACTION_PLAY
                        "pause" -> PlaybackState.ACTION_PAUSE
                        "stop" -> PlaybackState.ACTION_STOP
                        "next" -> PlaybackState.ACTION_SKIP_TO_NEXT
                        "previous" -> PlaybackState.ACTION_SKIP_TO_PREVIOUS
                        "seek" -> PlaybackState.ACTION_SEEK_TO
                        "fast_forward" -> PlaybackState.ACTION_FAST_FORWARD
                        "rewind" -> PlaybackState.ACTION_REWIND
                        "speed" -> PlaybackState.ACTION_SET_PLAYBACK_SPEED
                        else -> 0L
                    }
                    if (action != "status" && ((state?.actions ?: 0L) and required) == 0L) {
                        failure("action_not_advertised")
                    } else if (action == "seek" && (params?.optLong("position_ms", -1L) ?: -1L) < 0L) {
                        failure("invalid_position")
                    } else if (action == "speed" && (Build.VERSION.SDK_INT < 29 || (params?.optDouble("speed", -1.0) ?: -1.0) !in 0.5..3.0)) {
                        failure("invalid_or_unsupported_speed")
                    } else {
                        val controls = session.transportControls
                        when (action) {
                            "play" -> controls.play()
                            "pause" -> controls.pause()
                            "stop" -> controls.stop()
                            "next" -> controls.skipToNext()
                            "previous" -> controls.skipToPrevious()
                            "seek" -> controls.seekTo(params!!.optLong("position_ms"))
                            "fast_forward" -> controls.fastForward()
                            "rewind" -> controls.rewind()
                            "speed" -> if (Build.VERSION.SDK_INT >= 29) controls.setPlaybackSpeed(params!!.optDouble("speed").toFloat())
                        }
                        JSONObject().put("executed", true).put("route", "media_session")
                            .put("confirmed", action == "status")
                            .apply {
                                if (action == "status") {
                                    val data = snapshot(session)
                                    for (key in data.keys()) put(key, data.get(key))
                                }
                            }
                    }
                }
            }
        } catch (_: SecurityException) {
            failure("notification_access_required")
        } catch (e: Exception) {
            failure(e.javaClass.simpleName)
        }
        return result.put("package", pkg).put("action", action).put("request_id", requestId)
    }

    private fun failure(reason: String): JSONObject =
        JSONObject().put("executed", false).put("confirmed", false).put("error", reason)
}

class HoerweltMediaListener : NotificationListenerService()
