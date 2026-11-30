package com.freekiosk.mqtt

/** Sampled elapsed wall time, never media position; gaps and midnight crossings are not extrapolated. */
internal object HoerweltTime {
    /** Playback intervals use elapsedRealtime. Only the part after local midnight belongs to today. */
    fun todayCredit(wasPlaying: Boolean, elapsedMs: Long, sinceMidnightMs: Long, continuous: Boolean): Long {
        if (!wasPlaying || elapsedMs < 0 || (elapsedMs > 15000 && !continuous)) return 0
        return minOf(elapsedMs, sinceMidnightMs.coerceAtLeast(0))
    }
    fun discoveryNodeId(deviceId: String): String = deviceId.replace('.', '-')

    fun credited(previousPlaying: Boolean, previousDay: String, day: String, elapsedMs: Long): Long =
        if (previousPlaying && previousDay == day && elapsedMs in 0L..15000L) elapsedMs else 0L

    fun unionPlaying(states: Iterable<Boolean>): Boolean = states.any { it }

    fun missingMs(previousPlaying: Boolean, elapsedMs: Long): Long =
        if (previousPlaying && elapsedMs > 15000L) elapsedMs else 0L

    fun parseLimit(value: String): Int? = value.toDoubleOrNull()?.takeIf {
        it.isFinite() && it in 0.0..1440.0 && it == it.toInt().toDouble()
    }?.toInt()

    fun blocked(manual: Boolean, limitMinutes: Int, usedMs: Long): Boolean =
        manual || (limitMinutes > 0 && usedMs >= limitMinutes * 60000L)
}
