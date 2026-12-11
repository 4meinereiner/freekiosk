package com.freekiosk.mqtt

internal object B2MqttContract {
    fun deviceId(androidId: String?, fallback: String, test: Boolean): String =
        (androidId?.takeIf { it.matches(Regex("[A-Fa-f0-9]{16}")) } ?: fallback) +
            if (test) "_hw03_test" else "_hw03"

    fun registryId(deviceId: String) = "freekiosk_$deviceId"
    fun topicId(deviceId: String) = "hoerwelt-$deviceId"
    fun commandSuffix(prefix: String, topic: String): String? =
        topic.takeIf { it.startsWith("$prefix/set/") }?.removePrefix("$prefix/set/")?.takeIf { it.isNotEmpty() }

    // Controls are events. Only publish-side state and discovery use retention.
    fun acceptsControlMessage(retained: Boolean, payloadBytes: Int): Boolean =
        !retained && payloadBytes in 0..16_384

    fun brightness(payload: String): Int? =
        payload.toDoubleOrNull()?.takeIf { it.isFinite() && it in 0.0..100.0 }?.let { Math.round(it).toInt() }

    fun selectSession(packages: List<String>, playing: List<Int>, lastPackage: String?): Int? {
        if (playing.isNotEmpty()) return playing.singleOrNull()
        if (packages.size == 1) return 0
        return packages.indices.filter { packages[it] == lastPackage }.singleOrNull()
    }

    fun budgetAllowsStart(inUseMs: Long, limitMinutes: Int, grantRemainingSeconds: Long): Boolean =
        limitMinutes == 0 || inUseMs < limitMinutes * 60_000L || grantRemainingSeconds > 0L
}
