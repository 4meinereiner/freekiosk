package com.freekiosk
import android.app.*
import android.content.*
import android.os.Build
import android.os.IBinder
import com.freekiosk.mqtt.HoerweltMonitor
class HoerweltLocalService : Service() {
    companion object {
        fun ensureStarted(context: Context) {
            HoerweltMonitor.get(context).start()
            try { val i=Intent(context,HoerweltLocalService::class.java); if(Build.VERSION.SDK_INT>=26) context.startForegroundService(i) else context.startService(i) }
            catch(e:Exception){android.util.Log.w("HoerweltLocal","Foreground start refused",e)}
        }
    }
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
        try {
            val channel="hoerwelt_local_rules"
            val builder=if(Build.VERSION.SDK_INT>=26){
                getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(channel,"Hörwelt Zeitregeln",NotificationManager.IMPORTANCE_LOW))
                Notification.Builder(this,channel)
            } else Notification.Builder(this)
            startForeground(8404,builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("Hörwelt").setContentText("Lokale Hörzeitüberwachung").setOngoing(true).build())
            HoerweltMonitor.get(this).start()
            return START_STICKY
        } catch(e:Exception){android.util.Log.w("HoerweltLocal","Foreground unavailable",e);stopSelf();return START_NOT_STICKY}
    }
    override fun onBind(intent:Intent?):IBinder?=null
}
class HoerweltRestartReceiver:BroadcastReceiver(){
    override fun onReceive(context:Context,intent:Intent){if(intent.action==Intent.ACTION_BOOT_COMPLETED)HoerweltLocalService.ensureStarted(context)}
}
