package com.freekiosk

import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

internal object ManagedPinCrypto {
    private const val LEGACY_ITERATIONS = 100_000
    private const val ITERATIONS = 600_000
    private val hex = Regex("[a-f0-9]{64}")

    fun newSalt(): String = ByteArray(32).also { SecureRandom().nextBytes(it) }.toHex()

    fun derive(pin: String, salt: String, legacy: Boolean = false): String {
        val spec = PBEKeySpec(
            pin.toCharArray(), decode(salt), if (legacy) LEGACY_ITERATIONS else ITERATIONS, 256
        )
        return try {
            SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded.toHex()
        } finally {
            spec.clearPassword()
        }
    }

    fun matches(pin: String, salt: String, expected: String, legacy: Boolean): Boolean =
        MessageDigest.isEqual(decode(derive(pin, salt, legacy)), decode(expected))

    private fun decode(value: String): ByteArray {
        require(hex.matches(value)) { "Invalid PIN verifier encoding" }
        return ByteArray(32) { value.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
    }

    private fun ByteArray.toHex(): String = joinToString("") {
        (it.toInt() and 0xff).toString(16).padStart(2, '0')
    }
}
