package com.freekiosk.mqtt

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.widget.TextView
import java.lang.ref.WeakReference

/** Optional visual feedback; no taps intercepted. Native TTS requires an installed German voice. */
internal class HoerweltFeedback(private val context: Context) {
    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    private val prefs = context.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE)
    private var view: TextView? = null
    private var host = WeakReference<Activity>(null)
    private var inlineText: String? = null

    fun inlineHost(activity: Activity?) {
        host = WeakReference(activity)
        if (launcherHasFocus()) hide()
    }

    fun launcherText(): String? = inlineText

    private fun launcherHasFocus(): Boolean = host.get()?.let {
        !it.isFinishing && it.hasWindowFocus()
    } == true
    private var previous: Long? = null
    private var previousKey = ""
    private var lastText = ""
    private var lastColor = 0
    private var lastPlayedAt = -100000L
    private var lastBlocked = false
    private val spoken = mutableSetOf<Long>()
    private var warningDay = ""
    fun update(key: String, seconds: Long?, playing: Boolean, blocked: Boolean, permission: Boolean, allowSpeech: Boolean = true) {
        val now=android.os.SystemClock.elapsedRealtime()
        if (!permission) { inlineText=null;hide(); previous=null;previousKey="";return }
        if (playing) lastPlayedAt=now
        val recentlyPlaying=now-lastPlayedAt<15000L
        if (!playing && !(blocked && recentlyPlaying)) {
            inlineText=null;hide();return
        }
        val text = when {
            blocked -> "Jetzt Hörpause"
            seconds == null -> "Hörzeit frei"
            seconds <= 0 -> "Deine Hörzeit ist vorbei"
            else -> "Hörzeit: noch ${hearingTimeText(seconds)}"
        }
        val color=Color.parseColor(when { blocked || seconds!=null && seconds<=60 -> "#A52E35";seconds!=null && seconds<=600 -> "#93640A";else -> "#237A48" })
        inlineText = text.takeIf { prefs.getBoolean("feedback_overlay", true) && power.isInteractive }
        if (inlineText != null && !launcherHasFocus() && Settings.canDrawOverlays(context)) show(text, color) else hide()
        val day=key.substringBefore(":")
        if(day!=warningDay){spoken.clear();warningDay=day;lastBlocked=false}
        val before=previous
        val thresholds=prefs.getString("feedback_thresholds","10,5,1,0").orEmpty().split(',').mapNotNull{it.toLongOrNull()?.times(60)}.toSet()
        if(seconds!=null && before!=null && seconds>before+60) spoken.removeAll{it<seconds}
        if (allowSpeech && prefs.getBoolean("feedback_speech", true)) {
            if(blocked && !lastBlocked && recentlyPlaying && 0L in thresholds && spoken.add(0L)) speak("Deine Hörzeit ist für jetzt vorbei.")
            else if(playing && !blocked && seconds!=null && before!=null && key==previousKey && seconds<before) {
                val crossed=thresholds.filter{it>0 && before>it && seconds<=it && it !in spoken}.sorted()
                if (crossed.isNotEmpty()) {
                    spoken.addAll(crossed)
                    speak("Du hast noch ${hearingTimeText(seconds, speech = true)} Hörzeit.")
                }
            }
        }
        if(playing){previous=seconds;previousKey=key}
        lastBlocked=blocked
    }
    private fun show(text:String,color:Int){
        try {
            val current=view
            if(current!=null && text==lastText && color==lastColor)return
            val v=current ?: TextView(context).apply {
                textSize=14f;gravity=Gravity.CENTER;setTextColor(Color.WHITE)
                val pad=(8*resources.displayMetrics.density).toInt();setPadding(pad,pad/2,pad,pad/2)
            }
            v.text=text
            v.background=GradientDrawable().apply{setColor(color);cornerRadius=12*context.resources.displayMetrics.density}
            if(current==null) {
                val type=if(Build.VERSION.SDK_INT>=26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE
                val params=WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT,WindowManager.LayoutParams.WRAP_CONTENT,type,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,PixelFormat.TRANSLUCENT)
                params.gravity=Gravity.BOTTOM or Gravity.END
                params.y = (24 * context.resources.displayMetrics.density).toInt()
                params.alpha=0.75f // Android 12+ obscuring opacity limit for non-touchable overlays.
                wm.addView(v,params);view=v
            }
            lastText=text;lastColor=color
        }catch(e:Exception){hide();android.util.Log.w("HoerweltFeedback","Overlay unavailable",e)}
    }
    fun hide(){view?.let{runCatching{wm.removeView(it)}};view=null;lastText=""}
    private fun speak(text: String) = HoerweltAudio.get(context).warning(text)
}

internal fun hearingTimeText(seconds: Long, speech: Boolean = false): String {
    val safe = seconds.coerceAtLeast(0)
    if (safe == 0L && !speech) return "0:00"
    val hours = safe / 3600
    val minutes = safe / 60 % 60
    val remainder = safe % 60
    val parts = buildList {
        if (hours > 0) add("$hours " + if (speech) if (hours == 1L) "Stunde" else "Stunden" else "Std.")
        if (minutes > 0) add("$minutes " + if (speech) if (minutes == 1L) "Minute" else "Minuten" else "Min.")
        if (hours == 0L && (remainder > 0 || safe == 0L)) {
            add("$remainder " + if (speech) if (remainder == 1L) "Sekunde" else "Sekunden" else "Sek.")
        }
    }
    return parts.joinToString(if (speech) " und " else " ")
}
