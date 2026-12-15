package com.freekiosk.mqtt

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class HoerweltForegroundRetryTest {
    @Test fun oneHundredConsecutiveWindowHandoffsRecover() {
        val check = HoerweltForegroundRetry()
        repeat(100) { index ->
            val now = index * 1_000L
            assertNull(check.blockReason("multiple_windows", now))
            assertNull(check.blockReason("foreground_unconfirmed", now + 200L))
            assertNull(check.blockReason(null, now + 400L))
        }
    }

    @Test fun consecutiveUncertainSamplesCannotExtendDeadlineByChangingReason() {
        val check = HoerweltForegroundRetry()
        assertNull(check.blockReason("foreground_unconfirmed", 1_000L))
        assertNull(check.blockReason("multiple_windows", 1_749L))
        assertEquals("foreground_unconfirmed", check.blockReason("foreground_unconfirmed", 1_750L))
        assertEquals("multiple_windows", check.blockReason("multiple_windows", 1_900L))
    }

    @Test fun confirmedSecurityAndBudgetBlocksAreImmediate() {
        for (reason in listOf("picture_in_picture", "app_not_allowed", "teams_supervision_required",
            "foreground_access_required", "media_access_required", "screen_daily_limit", "hearing_daily_limit",
            "app_daily_limit", "app_manual", "app_schedule")) {
            val check = HoerweltForegroundRetry()
            assertNull(check.blockReason("foreground_unconfirmed", 100L))
            assertEquals(reason, check.blockReason(reason, 200L))
        }
    }

    @Test fun idleOrConfirmedWindowEndsPreviousUncertainty() {
        val check = HoerweltForegroundRetry()
        assertNull(check.blockReason("foreground_unconfirmed", 100L))
        assertNull(check.blockReason(null, 200L))
        assertNull(check.blockReason("foreground_unconfirmed", 15_000L))
        assertNull(check.blockReason(null, 15_200L))
    }
}
