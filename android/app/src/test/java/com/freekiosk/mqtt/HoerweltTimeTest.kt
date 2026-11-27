package com.freekiosk.mqtt
import org.junit.Assert.*
import org.junit.Test

class HoerweltTimeTest {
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
