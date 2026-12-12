package com.freekiosk

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ManagedPinCryptoTest {
    private val salt = (0..31).joinToString("") { it.toString(16).padStart(2, '0') }

    @Test fun matchesUtf8Pbkdf2VectorsForBothVersions() {
        val pin = "Hörwelt 9876"
        assertEquals(
            "8d197111688579faff6107c1ec267834c9c5f2df206fb62e89e4679710f0bc84",
            ManagedPinCrypto.derive(pin, salt, legacy = true)
        )
        val digest = "fa01e2f6074ee02716459cea7179aa0a568df2a8ac3045fd4c439e93f065e5f9"
        assertTrue(ManagedPinCrypto.matches(pin, salt, digest, legacy = false))
        assertFalse(ManagedPinCrypto.matches("Hörwelt 9877", salt, digest, legacy = false))
    }

    @Test fun generatesIndependent256BitSalts() {
        val first = ManagedPinCrypto.newSalt()
        assertTrue(first.matches(Regex("[a-f0-9]{64}")))
        assertNotEquals(first, ManagedPinCrypto.newSalt())
    }

    @Test(expected = IllegalArgumentException::class)
    fun rejectsCorruptedVerifierEncoding() {
        ManagedPinCrypto.derive("9876", "corrupt")
    }
}
