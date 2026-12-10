package com.freekiosk.mqtt

import org.junit.Assert.*
import org.junit.Test

class HoerweltWeekTest {
    @Test fun overridesDistinguishUnlimitedAndInherited() {
        val profile = "-,0,45,-,60,-,12"
        assertEquals(30, HoerweltWeek.active(profile, 1, 30))
        assertEquals(0, HoerweltWeek.active(profile, 2, 30))
        assertEquals(45, HoerweltWeek.active(profile, 3, 30))
        assertEquals(12, HoerweltWeek.active(profile, 7, 30))
        assertNull(HoerweltWeek.parse("1,2,3"))
        assertNull(HoerweltWeek.parse("1,-,3,4,5,6,1441"))
    }

    @Test fun selectsLocalAccountingDayAcrossClockChange() {
        assertEquals(7, HoerweltWeek.weekday("2026-03-29"))
        assertEquals(1, HoerweltWeek.weekday("2026-03-30"))
        assertEquals(7, HoerweltWeek.weekday("2026-10-25"))
        assertEquals(0, HoerweltWeek.weekday("2026-02-31"))
    }

    @Test fun rejectsStaleAndFutureOrders() {
        assertTrue(HoerweltWeek.fresh(80_000L, 100_000L))
        assertFalse(HoerweltWeek.fresh(69_999L, 100_000L))
        assertFalse(HoerweltWeek.fresh(105_001L, 100_000L))
        assertTrue(HoerweltWeek.validRequest("d1-1"))
        assertFalse(HoerweltWeek.validRequest("home/d1"))
    }
}
