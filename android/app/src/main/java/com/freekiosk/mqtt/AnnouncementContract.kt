package com.freekiosk.mqtt

import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

internal data class Announcement(
    val id: String, val expires: Long, val volume: Int, val beep: Boolean, val text: String
)

internal object AnnouncementContract {
    const val MAX_VALIDITY_MS = 30_000L
    const val MAX_PLAY_MS = 40_000L
    val idPattern = Regex("[a-f0-9]{32}")
    val keyPattern = Regex("[a-f0-9]{64}")

    fun reject(job: Announcement, action: String, now: Long): String? = when {
        !idPattern.matches(job.id) || action !in setOf("speak", "stop") -> "invalid_request"
        job.expires <= now -> "expired"
        job.expires - now > MAX_VALIDITY_MS -> "invalid_validity"
        job.volume !in 0..100 || job.text.length > 420 ||
            (action == "speak" && job.text.isBlank()) ||
            (action == "stop" && (job.text.isNotEmpty() || job.beep || job.volume != 0)) -> "invalid_request"
        else -> null
    }

    private fun hex(value: String) = value.chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    fun pairingProof(key: String, target: String, id: String): String {
        val frame = listOf("hoerwelt-announcement-pairing-v1", target, id).joinToString("\n")
        return sign(key, frame).joinToString("") { "%02x".format(it.toInt() and 255) }
    }

    fun authenticate(key: String, signature: String, target: String, action: String, job: Announcement): Boolean {
        if (!keyPattern.matches(key) || !keyPattern.matches(signature)) return false
        val data = listOf("hoerwelt-announcement-v1", target, action, job.id, job.expires.toString(),
            job.volume.toString(), if (job.beep) "1" else "0", job.text).joinToString("\n")
        return MessageDigest.isEqual(sign(key, data), hex(signature))
    }

    private fun sign(key: String, data: String): ByteArray {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(hex(key), "HmacSHA256"))
        return mac.doFinal(data.toByteArray(Charsets.UTF_8))
    }

    fun wasSeen(journal: Set<String>, id: String) = journal.any { it.substringBefore(':') == id }

    fun resumeAllowed(sameToken: Boolean, confirmedPause: Boolean, stillPaused: Boolean, policyAllows: Boolean,
        interrupted: Boolean): Boolean = sameToken && confirmedPause && stillPaused && policyAllows && !interrupted

    fun unionCredits(media: Map<String, Long>, network: Map<String, Long>) =
        (media.keys + network.keys).associateWith { maxOf(media[it] ?: 0L, network[it] ?: 0L) }
}
