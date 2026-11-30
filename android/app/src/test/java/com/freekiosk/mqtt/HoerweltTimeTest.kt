package com.freekiosk.mqtt
import org.junit.Assert.*
import org.junit.Test

class HoerweltTimeTest {
    @Test fun creditOnlyTodaysPortionOfConfirmedPlayback() {
        assertEquals(2000L, HoerweltTime.todayCredit(true, 5000, 2000, false))
        assertEquals(300000L, HoerweltTime.todayCredit(true, 600000, 300000, true))
        assertEquals(0L, HoerweltTime.todayCredit(true, 600000, 300000, false))
        assertEquals(0L, HoerweltTime.todayCredit(false, 600000, 300000, true))
    }
    @Test fun simultaneousAppsCountOnlyOneDeviceInterval() {
        assertTrue(HoerweltTime.unionPlaying(listOf(true, true)))
        assertFalse(HoerweltTime.unionPlaying(listOf(false, false)))
        assertFalse(HoerweltTime.unionPlaying(emptyList()))
        assertEquals(5000L, HoerweltTime.credited(HoerweltTime.unionPlaying(listOf(true, true)), "d", "d", 5000))
        assertEquals(0L, HoerweltTime.credited(true, "d", "d", 20000))
        assertEquals(20000L, HoerweltTime.missingMs(true, 20000))
        assertEquals(0L, HoerweltTime.missingMs(false, 20000))
    }
    @Test fun validatesDeviceAndAppLimit() {
        assertEquals(0, HoerweltTime.parseLimit("0"))
        assertEquals(90, HoerweltTime.parseLimit("90.0"))
        assertEquals(1440, HoerweltTime.parseLimit("1440"))
        listOf("-1", "1441", "1.5", "NaN", "Infinity", "").forEach { assertNull(HoerweltTime.parseLimit(it)) }
    }
    @Test fun discoveryNodeIdUsesValidCharacters() {
        val node = HoerweltTime.discoveryNodeId("hoerwelt_a123_hoerwelt_v02_de.ph1b.audiobook")
        assertEquals("hoerwelt_a123_hoerwelt_v02_de-ph1b-audiobook", node)
        assertTrue(node.matches(Regex("[A-Za-z0-9_-]+")))
        assertNotEquals(node, HoerweltTime.discoveryNodeId("hoerwelt_a123_hoerwelt_v02_de_ph1b.audiobook"))
    }
    @Test fun countsOnlyObservedIntervals() {
        assertEquals(5000L, HoerweltTime.credited(true, "day", "day", 5000))
        assertEquals(0L, HoerweltTime.credited(false, "day", "day", 5000))
        assertEquals(0L, HoerweltTime.credited(true, "day", "next", 5000))
        assertEquals(0L, HoerweltTime.credited(true, "day", "day", 16000))
        assertEquals(0L, HoerweltTime.credited(true, "day", "day", -1))
    }
    @Test fun limitAndManualBlock() {
        assertFalse(HoerweltTime.blocked(false, 0, 99999999))
        assertFalse(HoerweltTime.blocked(false, 1, 59999))
        assertTrue(HoerweltTime.blocked(false, 1, 60000))
        assertTrue(HoerweltTime.blocked(true, 0, 0))
    }
}
