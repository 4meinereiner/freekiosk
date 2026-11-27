package com.freekiosk

import android.content.ComponentName
import android.content.Context
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaSessionManager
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
    fun targeted(context: Context, params: JSONObject?): JSONObject {
        val pkg = params?.optString("package", "")?.trim().orEmpty()
        val action = params?.optString("action", "")?.trim()?.lowercase(Locale.ROOT).orEmpty()
        val requestId = params?.optString("request_id", "")?.take(128).orEmpty()
        val result = try {
            if (!pkg.matches(Regex("[A-Za-z0-9_]+([.][A-Za-z0-9_]+)+"))) {
                failure("invalid_package")
            } else if (action !in setOf("play", "pause", "stop", "next", "previous", "seek", "status")) {
                failure("unsupported_action")
            } else {
                val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
                val listener = ComponentName(context, HoerweltMediaListener::class.java)
                val matches = manager.getActiveSessions(listener).filter { it.packageName == pkg }
                val playing = matches.filter { it.playbackState?.state == PlaybackState.STATE_PLAYING }
                val session = if (matches.size == 1) matches.single() else playing.singleOrNull()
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
                        else -> 0L
                    }
                    if (action != "status" && ((state?.actions ?: 0L) and required) == 0L) {
                        failure("action_not_advertised")
                    } else if (action == "seek" && (params?.optLong("position_ms", -1L) ?: -1L) < 0L) {
                        failure("invalid_position")
                    } else {
                        val controls = session.transportControls
                        when (action) {
                            "play" -> controls.play()
                            "pause" -> controls.pause()
                            "stop" -> controls.stop()
                            "next" -> controls.skipToNext()
                            "previous" -> controls.skipToPrevious()
                            "seek" -> controls.seekTo(params!!.optLong("position_ms"))
                        }
                        JSONObject().put("executed", true).put("route", "media_session")
                            .put("confirmed", action == "status")
                            .apply {
                                if (action == "status") {
                                    put("state", state?.state ?: JSONObject.NULL)
                                    put("position_ms", state?.position ?: JSONObject.NULL)
                                    put("supported_actions", state?.actions ?: 0L)
                                    put("title", session.metadata?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: JSONObject.NULL)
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
