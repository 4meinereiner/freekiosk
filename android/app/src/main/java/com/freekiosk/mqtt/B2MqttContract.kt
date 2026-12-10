package com.freekiosk.mqtt

internal object B2MqttContract {
    fun deviceId(androidId: String?, fallback: String, test: Boolean): String =
        (androidId?.takeIf { it.matches(Regex("[A-Fa-f0-9]{16}")) } ?: fallback) +
            if (test) "_hw03_test" else "_hw03"

    fun registryId(deviceId: String) = "freekiosk_$deviceId"
    fun topicId(deviceId: String) = "hoerwelt-$deviceId"
    fun commandSuffix(prefix: String, topic: String): String? =
        topic.takeIf { it.startsWith("$prefix/set/") }?.removePrefix("$prefix/set/")?.takeIf { it.isNotEmpty() }

    fun ignoreRetained(entity: String, mediaKey: Boolean) =
        entity.startsWith("device/") || entity.startsWith("app/") || entity.startsWith("screen/") || entity.startsWith("announcement/") ||
            entity in setOf("tts", "audio_play", "audio_stop", "audio_beep") ||
            entity in setOf("policy", "brightness", "launch_app", "player", "media_control", "remote_playpause",
                "media_play", "media_pause", "media_stop") || (entity == "keyboard_key" && mediaKey)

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
