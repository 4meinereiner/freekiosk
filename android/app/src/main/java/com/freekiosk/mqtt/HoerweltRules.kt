package com.freekiosk.mqtt

import android.content.SharedPreferences
import com.freekiosk.HoerweltTeams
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
internal const val SCREEN_SCOPE = "@screen"

internal class HoerweltRules(private val prefs: SharedPreferences) {
    private fun key(scope: String?) = scope ?: "device"
    private fun valueKey(scope: String?, hearingOnly: Boolean = false) = when {
        scope == null -> "device_used"
        scope == SCREEN_SCOPE -> "screen_used"
        hearingOnly -> "used:$scope"
        else -> "app_used:$scope"
    }
    private fun dateKey(scope: String?, hearingOnly: Boolean = false) = when {
        scope == null -> "device_day"
        scope == SCREEN_SCOPE -> "screen_day"
        hearingOnly -> "day:$scope"
        else -> "app_day:$scope"
    }
    private fun counter(scope: String?, today: String, hearingOnly: Boolean): Long =
        if (prefs.getString(dateKey(scope, hearingOnly), "") == today)
            prefs.getLong(valueKey(scope, hearingOnly), 0L) else 0L

    fun listened(scope: String?, today: String) = counter(scope, today, true)
    fun used(scope: String?, today: String): Long =
        if (scope != null && scope != SCREEN_SCOPE && !prefs.contains(dateKey(scope)))
            listened(scope, today) else counter(scope, today, false)

    fun addUsage(edit: SharedPreferences.Editor, scope: String?, credits: Map<String, Long>, hearingOnly: Boolean = false) {
        if (!hearingOnly && credits.isNotEmpty()) {
            val totalKey = "h1_total:${key(scope)}"
            edit.putLong(totalKey, prefs.getLong(totalKey, 0) + credits.values.sum())
        }
        for ((date, millis) in credits.toSortedMap()) {
            if (millis <= 0) continue
            val prior = if (hearingOnly) listened(scope, date) else used(scope, date)
            val key = valueKey(scope, hearingOnly)
            edit.putString(dateKey(scope, hearingOnly), date).putLong(key, prior + millis)
            if (date != credits.keys.maxOrNull()) {
                edit.putString("closed_day:$key", date).putLong("closed_used:$key", prior + millis)
            }
        }
    }

    fun category(pkg: String): TimeCategory =
        when (pkg) {
            HoerweltAudio.NETWORK_SCOPE -> TimeCategory.HEARING
            HoerweltTeams.PACKAGE -> if (prefs.getString("category:$pkg", null) == TimeCategory.EXEMPT.wire)
                TimeCategory.EXEMPT else TimeCategory.SCREEN
            else -> TimeCategory.fromWire(prefs.getString("category:$pkg", null)) ?: TimeCategory.SCREEN
        }

    fun migrate(legacyPackages: Set<String>) {
        if (prefs.getBoolean("time_categories_initialized", false)) return
        val edit = prefs.edit()
        val legacyDay = (legacyPackages.mapNotNull { prefs.getString("day:$it", null) } +
            prefs.getString("device_day", "").orEmpty()).maxOrNull().orEmpty()
        if (legacyDay.isNotEmpty()) edit.putString("latest_time_day", legacyDay)
        for (pkg in legacyPackages) edit.putString("category:$pkg", TimeCategory.HEARING.wire)
        check(edit.putBoolean("time_categories_initialized", true).commit()) { "Time category migration failed" }
    }

    fun base(scope: String?) = prefs.getInt(if (scope == null) "device_limit" else "limit:$scope", 0)
    fun weeklyLimits(scope: String?) = prefs.getString("h1_week:${key(scope)}", HoerweltWeek.INHERIT) ?: HoerweltWeek.INHERIT
    fun activeBase(scope: String?, today: String): Int {
        val base = base(scope)
        val week = weeklyLimits(scope)
        return if (week == HoerweltWeek.INHERIT) base else HoerweltWeek.active(week, HoerweltWeek.weekday(today), base)
    }
    fun manual(scope: String?) = prefs.getBoolean(if (scope == null) "device_blocked" else "blocked:$scope", false)
    fun bonus(scope: String?, today: String) =
        if (prefs.getString("bonus_day:${key(scope)}", "") == today) prefs.getInt("bonus:${key(scope)}", 0) else 0
    fun plan(scope: String?) = prefs.getString("plan:${key(scope)}", "off") ?: "off"
    fun travel(scope: String?) = prefs.getString("travel:${key(scope)}", "off") ?: "off"
    private fun travelling(scope: String?, today: String) = travel(scope) != "off" && travel(scope) >= today
    fun deviceLocked() = prefs.getBoolean("child_device_locked", false)
    fun deduction(scope: String?, today: String): Long =
        if (prefs.getString("deduction_day:${key(scope)}", "") == today)
            prefs.getLong("deduction_ms:${key(scope)}", 0L) else 0L
    fun limitsEnabled() = prefs.getBoolean("limits_enabled", true)
    fun effective(scope: String?, today: String) =
        if (!limitsEnabled()) 0 else HoerweltSchedule.effective(activeBase(scope, today), bonus(scope, today), travelling(scope, today))
    fun revision(scope: String?) = prefs.getLong("revision:${key(scope)}", 0L)

    private fun grantEnd(scope: String?, today: String): Long =
        if (prefs.getString("grant_day:${key(scope)}", "") == today)
            prefs.getLong("grant_end:${key(scope)}", 0L) else 0L

    private fun threshold(scope: String?, today: String, grant: Long = grantEnd(scope, today)): Long {
        val k = key(scope)
        val anchor = if (bonus(scope, today) > 0) prefs.getLong("bonus_anchor:$k", 0L) else 0L
        return (HoerweltBudget.cutoff(activeBase(scope, today), bonus(scope, today), anchor, grant) -
            deduction(scope, today)).coerceAtLeast(0L)
    }

    private fun budget(scope: String?, today: String, count: Long = used(scope, today)) =
        HoerweltBudget.remaining(limitsEnabled() && activeBase(scope, today) > 0 && !travelling(scope, today),
            threshold(scope, today), count)

    fun dailyRemaining(scope: String?, today: String): Long? = budget(scope, today)

    fun needsObservation(pkg: String, today: String): Boolean =
        deviceLocked() || scopes(pkg).any { scope -> effective(scope, today) > 0 || manual(scope) ||
            (!travelling(scope, today) && plan(scope) != "off") }

    private fun scopes(pkg: String): List<String?> = when (category(pkg)) {
        TimeCategory.HEARING -> listOf(null, pkg)
        TimeCategory.SCREEN -> listOf(SCREEN_SCOPE, pkg)
        TimeCategory.EXEMPT -> listOf(pkg)
    }

    fun decision(pkg: String, today: String, calendar: Calendar = Calendar.getInstance()): TimeDecision {
        if (deviceLocked()) return TimeDecision(0, listOf("device_lock"))
        var remaining: Long? = null
        val reasons = mutableListOf<String>()
        for (scope in scopes(pkg)) {
            val result = evaluate(scope, today, used(scope, today), calendar)
            remaining = HoerweltSchedule.minRemaining(remaining, result.remaining)
            val prefix = when (scope) { null -> "hearing"; SCREEN_SCOPE -> "screen"; else -> "app" }
            reasons.addAll(result.reasons.map { "${prefix}_$it" })
        }
        return TimeDecision(remaining, reasons)
    }

    private fun evaluate(scope: String?, today: String, count: Long, calendar: Calendar): TimeDecision {
        val budget = budget(scope, today, count)
        val schedule = if (travelling(scope, today)) null else HoerweltSchedule.boundary(plan(scope), calendar)
        val reasons = buildList {
            if (manual(scope)) add("manual")
            if (schedule == 0L) add("schedule")
            if (budget == 0L) add("daily_limit")
        }
        return TimeDecision(if (reasons.isEmpty()) HoerweltSchedule.minRemaining(budget, schedule) else 0L, reasons)
    }

    fun reasons(scope: String?, today: String, count: Long) =
        evaluate(scope, today, count, Calendar.getInstance()).reasons

    fun fields(data: JSONObject, scope: String?, today: String, count: Long): JSONObject {
        val own = evaluate(scope, today, count, Calendar.getInstance())
        val grant = ((grantEnd(scope, today) - count).coerceAtLeast(0) + 999) / 1000
        return data.put("schedule", plan(scope)).put("travel_until", travel(scope)).put("bonus_minutes", bonus(scope, today))
            .put("grant_seconds", grant.coerceAtMost(budget(scope, today, count) ?: grant))
            .put("deducted_seconds", deduction(scope, today) / 1000)
            .put("device_locked", deviceLocked()).put("limits_enabled", limitsEnabled())
            .put("weekly_limits", weeklyLimits(scope)).put("active_base_minutes", activeBase(scope, today))
            .put("total_used_seconds", prefs.getLong("h1_total:${key(scope)}", 0) / 1000)
            .put("total_bonus_minutes", prefs.getLong("h1_bonus_total:${key(scope)}", 0))
            .put("day", today)
            .put("effective_limit_minutes", effective(scope, today))
            .put("effective_budget_seconds", if (budget(scope, today, count) == null) JSONObject.NULL else (threshold(scope, today) + 999L) / 1000L)
            .put("remaining_seconds", (if (own.blocked) 0L else budget(scope, today, count)) ?: JSONObject.NULL)
            .put("block_reasons", JSONArray(own.reasons)).put("revision", revision(scope))
            .put("last_change_source", prefs.getString("source:${key(scope)}", "initial"))
    }

    fun change(scope: String?, action: String, value: String, today: String, source: String, expected: Long?): String? {
        val revision = revision(scope)
        if (expected != null && expected != revision) return "revision_conflict"
        val k = key(scope)
        val edit = prefs.edit()
        when (action) {
            "category" -> {
                if (scope == null || scope == SCREEN_SCOPE || TimeCategory.fromWire(value) == null) return "invalid_category"
                edit.putString("category:$scope", value)
            }
            "limits_enabled" -> {
                if (scope != null || value !in setOf("ON", "OFF")) return "invalid_value"
                edit.putBoolean("limits_enabled", value == "ON")
            }
            "device_lock" -> {
                if (scope != null || source !in setOf("local", "ha_h1") || value !in setOf("ON", "OFF")) return "invalid_value"
                edit.putBoolean("child_device_locked", value == "ON")
            }
            "blocked" -> {
                if (value !in setOf("ON", "OFF")) return "invalid_value"
                edit.putBoolean(if (scope == null) "device_blocked" else "blocked:$scope", value == "ON")
            }
            "limit_minutes" -> edit.putInt(if (scope == null) "device_limit" else "limit:$scope",
                HoerweltTime.parseLimit(value) ?: return "invalid_limit")
            "week_profile" -> {
                val parts = value.split('|', limit = 2)
                if (parts.size != 2 || HoerweltSchedule.parse(parts[1].trim()) == null) return "invalid_schedule"
                val limits = HoerweltWeek.parse(parts[0]) ?: return "invalid_week"
                edit.putString("h1_week:$k", limits.joinToString(",") { it?.toString() ?: "-" })
                    .putString("plan:$k", parts[1].trim())
            }
            "bonus_add" -> {
                if (source !in setOf("local", "ha_h1")) return "absolute_bonus_required"
                if (source == "ha_h1" && budget(scope, today) == null) return "unlimited_scope"
                val minutes = HoerweltTime.parseLimit(value)?.takeIf { it > 0 } ?: return "invalid_bonus"
                val end = maxOf(used(scope, today), threshold(scope, today)) + deduction(scope, today) + minutes * 60_000L
                edit.putString("grant_day:$k", today).putLong("grant_end:$k", end)
                edit.putLong("h1_bonus_total:$k", prefs.getLong("h1_bonus_total:$k", 0) + minutes)
            }
            "bonus_subtract" -> {
                if (source !in setOf("local", "ha_h1")) return "checked_request_required"
                if (budget(scope, today) == null) return "unlimited_scope"
                val minutes = HoerweltTime.parseLimit(value)?.takeIf { it > 0 } ?: return "invalid_bonus"
                val available = (threshold(scope, today) - used(scope, today)).coerceAtLeast(0L)
                val removed = minOf(available, minutes * 60_000L)
                edit.putString("deduction_day:$k", today).putLong("deduction_ms:$k", deduction(scope, today) + removed)
            }
            "bonus_minutes" -> {
                val minutes = HoerweltTime.parseLimit(value) ?: return "invalid_bonus"
                val previous = bonus(scope, today)
                if (minutes == previous && minutes > 0) return null
                if (minutes > previous) edit.putLong("h1_bonus_total:$k",
                    prefs.getLong("h1_bonus_total:$k", 0) + minutes - previous)
                val anchor = if (previous > 0) prefs.getLong("bonus_anchor:$k", 0L) else used(scope, today)
                edit.remove("grant_end:$k").putString("bonus_day:$k", today)
                    .putInt("bonus:$k", minutes).putLong("bonus_anchor:$k", if (minutes > 0) anchor else 0)
            }
            "schedule" -> {
                if (HoerweltSchedule.parse(value.trim()) == null) return "invalid_schedule"
                edit.putString("plan:$k", value.trim())
            }
            "travel_until" -> {
                if (!HoerweltSchedule.validDate(value)) return "invalid_date"
                edit.putString("travel:$k", value)
            }
            else -> return "unknown_policy"
        }
        return if (edit.putLong("revision:$k", revision + 1).putString("source:$k", source).commit()) null else "storage_failed"
    }
}
