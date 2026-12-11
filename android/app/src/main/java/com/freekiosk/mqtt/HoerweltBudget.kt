package com.freekiosk.mqtt

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

internal enum class TimeCategory(val wire: String) {
    HEARING("hearing"), SCREEN("screen"), EXEMPT("exempt");

    companion object {
        fun fromWire(value: String?) = entries.firstOrNull { it.wire == value }
    }
}

internal object HoerweltBudget {
    // All cutoffs are absolute consumption for one scope, never another scope's remainder.
    fun cutoff(baseMinutes: Int, bonusMinutes: Int, anchor: Long, grant: Long): Long =
        maxOf(maxOf(baseMinutes * 60_000L, anchor) + bonusMinutes * 60_000L, grant)

    fun remaining(limited: Boolean, cutoff: Long, used: Long): Long? =
        if (limited) ((cutoff - used).coerceAtLeast(0) + 999) / 1000 else null

    data class Clock(val elapsed: Long, val wall: Long, val zone: TimeZone) {
        private fun calendar() = Calendar.getInstance(zone).apply { timeInMillis = wall }
        val date: String get() = SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).apply { timeZone = zone }.format(Date(wall))
        val midnight: Long get() = calendar().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }

    /** Evidence must bracket the interval. Discard gaps and clock corrections rather than estimate them. */
    fun credits(before: Clock, after: Clock, continuousMedia: Boolean): Map<String, Long> {
        val elapsed = after.elapsed - before.elapsed
        val wall = after.wall - before.wall
        if (elapsed <= 0 || wall <= 0 || before.zone.id != after.zone.id ||
            kotlin.math.abs(wall - elapsed) > 1000 || (elapsed > 15_000 && !continuousMedia)) return emptyMap()
        if (before.date == after.date) return mapOf(after.date to elapsed)
        val result = linkedMapOf<String, Long>()
        val boundary = Calendar.getInstance(before.zone).apply { timeInMillis = before.midnight }
        val dates = SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).apply { timeZone = before.zone }
        var previousElapsed = 0L
        while (true) {
            val date = dates.format(boundary.time)
            boundary.add(Calendar.DAY_OF_MONTH, 1)
            val midnight = boundary.timeInMillis
            if (midnight > after.wall) {
                result[date] = elapsed - previousElapsed
                return result
            }
            val elapsedAtMidnight = (elapsed - (after.wall - midnight)).coerceIn(previousElapsed, elapsed)
            result[date] = elapsedAtMidnight - previousElapsed
            previousElapsed = elapsedAtMidnight
        }
    }

    fun countsForeground(interactive: Boolean, locked: Boolean, kiosk: Boolean, reliable: Boolean, allowed: Boolean) =
        interactive && !locked && kiosk && reliable && allowed

    // null means no common session, false means a bounded sample without proof of long continuity.
    fun <T> matchingPlayback(before: Map<T, Long>, after: Map<T, Long>, at: Long): Boolean? {
        val tokens = before.keys.intersect(after.keys)
        if (tokens.isEmpty()) return null
        return tokens.any { token ->
            val update = after.getValue(token)
            update in 1L..at && update == before[token]
        }
    }

    fun accountingDay(localDate: String, latestDay: String) = maxOf(localDate, latestDay)
}

internal data class TimeDecision(val remaining: Long?, val reasons: List<String>) {
    val blocked: Boolean get() = reasons.isNotEmpty()
}
