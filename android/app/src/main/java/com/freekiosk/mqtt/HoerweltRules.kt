package com.freekiosk.mqtt

import android.content.SharedPreferences
import org.json.JSONObject
import org.json.JSONArray
import java.util.Calendar
import java.util.Locale
import java.text.SimpleDateFormat

internal object HoerweltSchedule {
    data class Window(val day:Int,val start:Int,val end:Int)
    fun parse(raw:String):List<Window>? {
        if(raw=="off")return emptyList()
        if(raw.isEmpty()||raw.length>255)return null
        fun minutes(s:String):Int? {
            val h=s.substring(0,2).toInt();val m=s.substring(3,5).toInt()
            return if(h in 0..23 && m in 0..59 || h==24 && m==0) h*60+m else null
        }
        return raw.split(';').map {
            val match=Regex("([1-7])@([0-9]{2}:[0-9]{2})-([0-9]{2}:[0-9]{2})").matchEntire(it)?:return null
            val a=minutes(match.groupValues[2])?:return null
            val b=minutes(match.groupValues[3])?:return null
            if(a>=b)return null
            Window(match.groupValues[1].toInt(),a,b)
        }
    }
    fun allowed(windows:List<Window>,day:Int,minute:Int)=windows.isEmpty()||windows.any{it.day==day && minute>=it.start && minute<it.end}
    fun validDate(s:String):Boolean {
        if(s=="off")return true
        if(!s.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}")))return false
        return runCatching{SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).apply{isLenient=false}.parse(s)!=null}.getOrDefault(false)
    }
    fun effective(base:Int,bonus:Int,travel:Boolean)=if(base==0||travel)0 else (base+bonus).coerceAtMost(1440)
    fun minRemaining(a:Long?,b:Long?):Long?=if(a==null)b else if(b==null)a else minOf(a,b)
    fun weekday(cal:Calendar)=(cal.get(Calendar.DAY_OF_WEEK)+5)%7+1
    fun minute(cal:Calendar)=cal.get(Calendar.HOUR_OF_DAY)*60+cal.get(Calendar.MINUTE)
    fun boundary(raw:String,cal:Calendar):Long? {
        val windows=parse(raw)?:return 0
        if(windows.isEmpty())return null
        if(!allowed(windows,weekday(cal),minute(cal)))return 0
        // Walk real calendar minutes so midnight and DST are handled correctly.
        val next=cal.clone() as Calendar
        next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0)
        repeat(7*1440+120){
            next.add(Calendar.MINUTE,1)
            if(!allowed(windows,weekday(next),minute(next)))return ((next.timeInMillis-cal.timeInMillis+999)/1000).coerceAtLeast(0)
        }
        return null
    }
}
internal class HoerweltRules(private val prefs:SharedPreferences) {
    private fun key(pkg:String?)=pkg?:"device"
    fun base(pkg:String?)=prefs.getInt(if(pkg==null)"device_limit" else "limit:$pkg",0)
    fun manual(pkg:String?)=prefs.getBoolean(if(pkg==null)"device_blocked" else "blocked:$pkg",false)
    fun used(pkg:String?,today:String)=if(prefs.getString(if(pkg==null)"device_day" else "day:$pkg","")==today)prefs.getLong(if(pkg==null)"device_used" else "used:$pkg",0L) else 0L
    fun bonus(pkg:String?,today:String)=if(prefs.getString("bonus_day:${key(pkg)}","")==today)prefs.getInt("bonus:${key(pkg)}",0) else 0
    fun plan(pkg:String?)=prefs.getString("plan:${key(pkg)}","off")?:"off"
    fun travel(pkg:String?)=prefs.getString("travel:${key(pkg)}","off")?:"off"
    fun travelling(pkg:String?,today:String)=travel(pkg)!="off" && travel(pkg)>=today
    fun limitsEnabled() = prefs.getBoolean("limits_enabled", true)
    fun effective(pkg:String?,today:String)=if (!limitsEnabled()) 0 else HoerweltSchedule.effective(base(pkg),bonus(pkg,today),travelling(pkg,today))
    fun revision(pkg:String?)=prefs.getLong("revision:${key(pkg)}",0L)
    private fun grantSeconds(pkg:String?, today:String):Long {
        val k=key(pkg)
        if (prefs.getString("grant_day:$k","") != today) return 0
        return ((prefs.getLong("grant_end:$k",0L)-used(pkg,today)).coerceAtLeast(0L)+999)/1000
    }

    fun allowsRemoteStart(pkg: String, today: String): Boolean {
        return listOf(null, pkg).all { scope ->
            val reasons = reasons(scope, today, used(scope, today))
            reasons.none { it == "manual" || it == "schedule" } &&
                B2MqttContract.budgetAllowsStart(used(scope, today), effective(scope, today), grantSeconds(scope, today))
        }
    }

    fun playbackSeconds(pkg:String, today:String):Long? {
        val cal=Calendar.getInstance()
        val scopes=listOf(null,pkg)
        if(scopes.any { manual(it) }) return 0
        val schedule=scopes.filterNot { travelling(it,today) }.mapNotNull { HoerweltSchedule.boundary(plan(it),cal) }.minOrNull()
        val budget=scopes.mapNotNull {
            val limit=effective(it,today)
            if(limit==0) null else ((limit*60000L-used(it,today)).coerceAtLeast(0L)+999)/1000
        }.minOrNull()
        val available=budget?.let { maxOf(it,grantSeconds(null,today),grantSeconds(pkg,today)) }
        return HoerweltSchedule.minRemaining(schedule,available)
    }
    fun reasons(pkg:String?,today:String,used:Long):List<String>{
        val cal=Calendar.getInstance();val windows=HoerweltSchedule.parse(plan(pkg))
        return buildList {
            if(manual(pkg))add("manual")
            if(!travelling(pkg,today) && (windows==null||!HoerweltSchedule.allowed(windows,HoerweltSchedule.weekday(cal),HoerweltSchedule.minute(cal))))add("schedule")
            if(HoerweltTime.blocked(false,effective(pkg,today),used))add("daily_limit")
        }
    }
    fun remaining(pkg:String?,today:String,used:Long):Long?{
        if(reasons(pkg,today,used).isNotEmpty())return 0
        val n=effective(pkg,today)
        return if(n==0)null else ((n*60000L-used).coerceAtLeast(0)+999)/1000
    }
    fun continuous(pkg:String?,today:String,used:Long)=HoerweltSchedule.minRemaining(remaining(pkg,today,used),if(travelling(pkg,today))null else HoerweltSchedule.boundary(plan(pkg),Calendar.getInstance()))
    fun fields(data:JSONObject,pkg:String?,today:String,used:Long)=data.put("schedule",plan(pkg)).put("travel_until",travel(pkg)).put("bonus_minutes",bonus(pkg,today))
        .put("grant_seconds",grantSeconds(pkg,today))
        .put("playback_seconds",if(pkg==null) JSONObject.NULL else playbackSeconds(pkg,today)?:JSONObject.NULL)
        .put("limits_enabled",limitsEnabled()).put("effective_limit_minutes",effective(pkg,today)).put("remaining_seconds",remaining(pkg,today,used)?:JSONObject.NULL)
        .put("block_reasons",JSONArray(reasons(pkg,today,used))).put("revision",revision(pkg)).put("last_change_source",prefs.getString("source:${key(pkg)}","initial"))
    fun change(pkg:String?,action:String,value:String,today:String,source:String,expected:Long?):String? {
        if(expected!=null && expected!=revision(pkg))return "revision_conflict"
        val k=key(pkg);val edit=prefs.edit()
        when(action){
            "limits_enabled" -> {
                if (pkg != null || value !in setOf("ON","OFF")) return "invalid_value"
                edit.putBoolean("limits_enabled", value == "ON")
            }
            "blocked"->{if(value !in setOf("ON","OFF"))return "invalid_value";edit.putBoolean(if(pkg==null)"device_blocked" else "blocked:$pkg",value=="ON")}
            "limit_minutes"->edit.putInt(if(pkg==null)"device_limit" else "limit:$pkg",HoerweltTime.parseLimit(value)?:return "invalid_limit")
            "bonus_add" -> {
                if(source!="local") return "absolute_bonus_required"
                val minutes=HoerweltTime.parseLimit(value)?:return "invalid_bonus"
                val regular=if(pkg==null) remaining(null,today,used(null,today)) else playbackSeconds(pkg,today)
                val seconds=maxOf(regular?:0L,grantSeconds(pkg,today))+minutes*60L
                edit.putString("grant_day:$k",today).putLong("grant_end:$k",used(pkg,today)+seconds*1000)
            }
            "bonus_minutes" -> {
                val minutes=HoerweltTime.parseLimit(value)?:return "invalid_bonus"
                edit.remove("grant_end:$k").putString("bonus_day:$k",today).putInt("bonus:$k",minutes)
            }
            "schedule"->{if(HoerweltSchedule.parse(value.trim())==null)return "invalid_schedule";edit.putString("plan:$k",value.trim())}
            "travel_until"->{if(!HoerweltSchedule.validDate(value))return "invalid_date";edit.putString("travel:$k",value)}
            else->return "unknown_policy"
        }
        return if(edit.putLong("revision:$k",revision(pkg)+1).putString("source:$k",source).commit())null else "storage_failed"
    }
}
