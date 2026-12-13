package com.freekiosk.mqtt

import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import org.junit.Assert.*
import org.junit.Test

class AnnouncementContractTest {
    private val job = Announcement("0123456789abcdef0123456789abcdef", 30_000, 55, true, "Essen ist fertig.")
    private val key = "0b".repeat(32)
    private val target = "freekiosk/hoerwelt-0123456789abcdef_hw03"

    @Test fun signatureCoversTargetVerbAndText() {
        val canonical = "hoerwelt-announcement-v1\n$target\nspeak\n${job.id}\n30000\n55\n1\n${job.text}"
        val mac = Mac.getInstance("HmacSHA256").apply { init(SecretKeySpec(ByteArray(32) { 0x0b }, "HmacSHA256")) }
        val signature = mac.doFinal(canonical.toByteArray()).joinToString("") { "%02x".format(it.toInt() and 255) }
        assertTrue(AnnouncementContract.authenticate(key, signature, target, "speak", job))
        assertFalse(AnnouncementContract.authenticate(key, signature, "$target-other", "speak", job))
        assertFalse(AnnouncementContract.authenticate(key, signature, target, "stop", job))
        assertFalse(AnnouncementContract.authenticate(key, signature, target, "speak", job.copy(text = "anders")))
    }

    @Test fun pairingProofMatchesHomeAssistantVector() {
        assertEquals("05ddff22b94fda091a8e380ecb6789b01b65ab238dff7d47c5eaf3dd3c4617e4",
            AnnouncementContract.pairingProof(key, target, job.id))
        assertNotEquals(AnnouncementContract.pairingProof(key, target, job.id),
            AnnouncementContract.pairingProof(key, "$target-other", job.id))
    }

    @Test fun expirationAndRetainNeverAuthorizePlayback() {
        assertNull(AnnouncementContract.reject(job, "speak", 1))
        assertEquals("expired", AnnouncementContract.reject(job, "speak", 30_000))
        assertEquals("invalid_validity", AnnouncementContract.reject(job.copy(expires = 50_000), "speak", 1))
        assertFalse(B2MqttContract.acceptsControlMessage(retained = true, payloadBytes = 512))
    }

    @Test fun replayJournalRejectsSameIdAfterRecreation() {
        val persisted = setOf("${job.id}:5000:speak").toList().toSet()
        assertTrue(AnnouncementContract.wasSeen(persisted, job.id))
        assertFalse(AnnouncementContract.wasSeen(persisted, "a".repeat(32)))
    }

    @Test fun resumeNeedsExactPausedSessionAndCurrentPermission() {
        assertTrue(AnnouncementContract.resumeAllowed(true, true, true, true, false))
        assertFalse(AnnouncementContract.resumeAllowed(false, true, true, true, false))
        assertFalse(AnnouncementContract.resumeAllowed(true, false, true, true, false))
        assertFalse(AnnouncementContract.resumeAllowed(true, true, true, false, false))
        assertFalse(AnnouncementContract.resumeAllowed(true, true, true, true, true))
    }

    @Test fun ordinaryAudioOverlappingChildMediaOnlyChargesGlobalTimeOnce() {
        assertEquals(mapOf("today" to 900L, "tomorrow" to 200L), AnnouncementContract.unionCredits(
            mapOf("today" to 900L), mapOf("today" to 400L, "tomorrow" to 200L)))
    }
}
