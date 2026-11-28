package com.freekiosk.mqtt

/** Sampled elapsed wall time, never media position; gaps and midnight crossings are not extrapolated. */
internal object HoerweltTime {
    fun discoveryNodeId(deviceId: String): String = deviceId.replace('.', '-')

    fun credited(previousPlaying: Boolean, previousDay: String, day: String, elapsedMs: Long): Long =
        if (previousPlaying && previousDay == day && elapsedMs in 0L..15000L) elapsedMs else 0L

    fun blocked(manual: Boolean, limitMinutes: Int, usedMs: Long): Boolean =
        manual || (limitMinutes > 0 && usedMs >= limitMinutes * 60000L)
}
