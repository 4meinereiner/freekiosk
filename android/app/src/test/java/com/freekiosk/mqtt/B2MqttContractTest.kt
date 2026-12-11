package com.freekiosk.mqtt

import org.junit.Assert.*
import org.junit.Test

class B2MqttContractTest {
    @Test fun twoClientsKeepLegacyIdentityAndRouteOnlyTheirOwnTopic() {
        val first = B2MqttContract.deviceId("0123456789abcdef", "unused", false)
        val second = B2MqttContract.deviceId("fedcba9876543210", "same imported fallback", false)
        assertEquals("freekiosk_0123456789abcdef_hw03", B2MqttContract.registryId(first))
        assertEquals("freekiosk_fedcba9876543210_hw03", B2MqttContract.registryId(second))
        val one = "freekiosk/${B2MqttContract.topicId(first)}"
        val two = "freekiosk/${B2MqttContract.topicId(second)}"
        assertEquals("brightness", B2MqttContract.commandSuffix(one, "$one/set/brightness"))
        assertNull(B2MqttContract.commandSuffix(two, "$one/set/brightness"))
        assertNull(B2MqttContract.commandSuffix(one, "$two/set/app/de.ph1b.audiobook/open"))
        assertEquals("app/de.ph1b.audiobook/open", B2MqttContract.commandSuffix(two, "$two/set/app/de.ph1b.audiobook/open"))
        assertEquals("fallback_hw03_test", B2MqttContract.deviceId(null, "fallback", true))
    }

    @Test fun retainedAndOversizedControlMessagesAreRejected() {
        assertFalse(B2MqttContract.acceptsControlMessage(true, 12))
        assertFalse(B2MqttContract.acceptsControlMessage(true, 0))
        assertFalse(B2MqttContract.acceptsControlMessage(false, 16_385))
        assertTrue(B2MqttContract.acceptsControlMessage(false, 16_384))
        assertTrue(B2MqttContract.acceptsControlMessage(false, 0))
        assertNull(B2MqttContract.brightness("NaN"))
        assertNull(B2MqttContract.brightness("-1"))
        assertEquals(63, B2MqttContract.brightness("62.6"))
    }

    @Test fun selectedMediaIsDeterministicAndAmbiguityIsNotGuessed() {
        val packages = listOf("voice", "pocket")
        assertEquals(1, B2MqttContract.selectSession(packages, listOf(1), "voice"))
        assertEquals(0, B2MqttContract.selectSession(packages, emptyList(), "voice"))
        assertNull(B2MqttContract.selectSession(packages, listOf(0, 1), "voice"))
        assertNull(B2MqttContract.selectSession(listOf("voice", "voice"), emptyList(), "voice"))
    }

    @Test fun aGrantOnlyExtendsItsOwnBudget() {
        fun both() = listOf(0L, 10L).all { B2MqttContract.budgetAllowsStart(60_000L, 1, it) }
        assertFalse(both())
        assertTrue(B2MqttContract.budgetAllowsStart(60_000L, 0, 0))
        assertTrue(B2MqttContract.budgetAllowsStart(0L, 1, 0))
    }
}
