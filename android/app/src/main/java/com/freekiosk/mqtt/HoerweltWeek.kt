package com.freekiosk.mqtt

import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.text.SimpleDateFormat

internal object HoerweltWeek {
    const val INHERIT = "-,-,-,-,-,-,-"
    @Volatile private var lastDay: Pair<String, Int>? = null

    fun parse(raw: String): List<Int?>? {
        val fields = raw.split(',')
        if (fields.size != 7) return null
        return fields.map { token ->
            val field = token.trim()
            if (field == "-") null else (field.toIntOrNull()?.takeIf { it in 0..1440 } ?: return null)
        }
    }

    fun active(raw: String, weekday: Int, fallback: Int): Int =
        parse(raw)?.getOrNull(weekday - 1) ?: fallback

    fun weekday(day: String): Int {
        lastDay?.takeIf { it.first == day }?.let { return it.second }
        val utc = TimeZone.getTimeZone("UTC")
        val date = runCatching { SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).apply {
            isLenient = false
            timeZone = utc
        }.parse(day) }.getOrNull() ?: return 0
        val weekday = HoerweltSchedule.weekday(Calendar.getInstance(utc).apply { time = date })
        lastDay = day to weekday
        return weekday
    }

    fun fresh(issued: Long, now: Long): Boolean =
        issued > 0 && issued >= now - 30_000L && issued <= now + 5_000L

    fun validRequest(id: String) = id.matches(Regex("[A-Za-z0-9_-]{1,64}"))
}
