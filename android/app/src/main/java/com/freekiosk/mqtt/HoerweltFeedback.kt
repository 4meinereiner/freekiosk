package com.freekiosk.mqtt

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.Gravity
import android.view.WindowManager
import android.widget.TextView
import java.util.Locale

/** Optional visual feedback; no taps intercepted. Native TTS requires an installed German voice. */
internal class HoerweltFeedback(private val context: Context) {
    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())
    private val prefs = context.getSharedPreferences("hoerwelt_media_v02", Context.MODE_PRIVATE)
    private var view: TextView? = null
    private var engine: TextToSpeech? = null
    private var ready = false
    private var focus: AudioFocusRequest? = null
    private var previous: Long? = null
    private var previousKey = ""
    private var speechId = 0L
    private var speakingId = ""
    private var lastText = ""
    private var lastColor = 0
    private var lastPlayedAt = -100000L
    private var lastBlocked = false
    private val spoken = mutableSetOf<Long>()
    private var warningDay = ""
    fun update(key: String, seconds: Long?, playing: Boolean, blocked: Boolean, permission: Boolean, allowSpeech: Boolean = true) {
        val now=android.os.SystemClock.elapsedRealtime()
        if (!permission) { hide(); previous=null;previousKey="";return }
        if (playing) lastPlayedAt=now
        val recentlyPlaying=now-lastPlayedAt<15000L
        if (!playing && !(blocked && recentlyPlaying)) {
            hide();return
        }
        val text = when {
            blocked -> "Jetzt Hörpause"
            seconds == null -> "Hörzeit frei"
            seconds <= 0 -> "Deine Hörzeit ist vorbei"
            else -> "Noch ${(seconds+59)/60} Min. Hörzeit"
        }
        val color=Color.parseColor(when { blocked || seconds!=null && seconds<=60 -> "#A52E35";seconds!=null && seconds<=600 -> "#93640A";else -> "#237A48" })
        if(prefs.getBoolean("feedback_overlay",true) && power.isInteractive && Settings.canDrawOverlays(context)) show(text,color) else hide()
        val day=key.substringBefore(":")
        if(day!=warningDay){spoken.clear();warningDay=day;lastBlocked=false}
        val before=previous
        val thresholds=prefs.getString("feedback_thresholds","10,5,1,0").orEmpty().split(',').mapNotNull{it.toLongOrNull()?.times(60)}.toSet()
        if(seconds!=null && before!=null && seconds>before+60) spoken.removeAll{it<seconds}
        if (allowSpeech && prefs.getBoolean("feedback_speech", true)) {
            if(blocked && !lastBlocked && recentlyPlaying && 0L in thresholds && spoken.add(0L)) speak("Deine Hörzeit ist für jetzt vorbei.")
            else if(playing && !blocked && seconds!=null && before!=null && key==previousKey && seconds<before) {
                val crossed=thresholds.filter{it>0 && before>it && seconds<=it && it !in spoken}.sorted()
                if(crossed.isNotEmpty()){spoken.addAll(crossed);val n=crossed.first()/60;speak(if(n==1L)"Du hast noch eine Minute Hörzeit." else "Du hast noch $n Minuten Hörzeit.")}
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
                params.gravity=Gravity.TOP or Gravity.CENTER_HORIZONTAL
                params.alpha=0.75f // Android 12+ obscuring opacity limit for non-touchable overlays.
                wm.addView(v,params);view=v
            }
            lastText=text;lastColor=color
        }catch(e:Exception){hide();android.util.Log.w("HoerweltFeedback","Overlay unavailable",e)}
    }
    fun hide(){view?.let{runCatching{wm.removeView(it)}};view=null;lastText=""}
    private fun releaseFocus(){if(Build.VERSION.SDK_INT>=26)focus?.let{audio.abandonAudioFocusRequest(it)};focus=null}
    private fun speak(text:String){
        if(engine==null){
            engine=TextToSpeech(context){status->handler.post{
                val t=engine
                ready=status==TextToSpeech.SUCCESS && t!=null && t.setLanguage(Locale.GERMANY)>=TextToSpeech.LANG_AVAILABLE
                if(ready && t!=null){val voice=t.voices?.filter{it.locale.language=="de" && !it.isNetworkConnectionRequired && "notInstalled" !in it.features}?.maxByOrNull{it.quality};ready=voice!=null && t.setVoice(voice)==TextToSpeech.SUCCESS}
                if(ready){t?.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());speak(text)}
            }}
            return
        }
        if(!ready)return
        releaseFocus()
        if(Build.VERSION.SDK_INT>=26){
            val request=AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setOnAudioFocusChangeListener({}).build()
            if(audio.requestAudioFocus(request)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED)return
            focus=request
        }
        val id="hoerwelt-${++speechId}";speakingId=id
        engine?.setOnUtteranceProgressListener(object:UtteranceProgressListener(){
            override fun onStart(utteranceId:String?){}
            override fun onDone(utteranceId:String?){handler.post{if(utteranceId==speakingId)releaseFocus()}}
            override fun onError(utteranceId:String?){onDone(utteranceId)}
        })
        if(engine?.speak(text,TextToSpeech.QUEUE_FLUSH,null,id)!=TextToSpeech.SUCCESS)releaseFocus()
        handler.postDelayed({if(speakingId==id)releaseFocus()},12000L)
    }
}
