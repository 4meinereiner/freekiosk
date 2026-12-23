package com.freekiosk.mqtt

import org.junit.Assert.*
import org.junit.Test

class HoerweltLaunchRetryTest {
    private val retry = HoerweltForegroundRetry()
    private val missing = "foreground_unconfirmed"

    @Test fun startupIsBoundedEvenAfterRepeatedRequests() {
        retry.beginLaunch("app", 100)
        assertNull(retry.blockReason(null, 120))
        assertNull(retry.blockReason(missing, 300))
        retry.beginLaunch("app", 3500)
        assertNull(retry.blockReason(missing, 4099))
        assertEquals(missing, retry.blockReason(missing, 4100))
        assertNull(retry.pendingLaunch(4100))
    }

    @Test fun confirmedWindowRestoresNormalTimeout() {
        retry.beginLaunch("app", 0)
        assertNull(retry.blockReason(missing, 100))
        retry.resetLaunch()
        assertNull(retry.blockReason(null, 200))
        assertNull(retry.blockReason(missing, 300))
        assertNull(retry.blockReason(missing, 3299))
        assertEquals(missing, retry.blockReason(missing, 3300))
        assertEquals(3000L, retry.uncertainMillis(3300))
        retry.blockReason(null, 3400)
        assertEquals(0L, retry.uncertainMillis(3400))
    }

    @Test fun multipleWindowsKeepShortTimeout() {
        retry.beginLaunch("app", 0)
        assertNull(retry.blockReason("multiple_windows", 100))
        assertNull(retry.blockReason("multiple_windows", 1599))
        assertEquals("multiple_windows", retry.blockReason("multiple_windows", 1600))
    }

    @Test fun changingWindowStateCannotRenewLaunchGrace() {
        retry.beginLaunch("app", 0)
        assertNull(retry.blockReason(missing, 100))
        assertNull(retry.blockReason("multiple_windows", 500))
        assertEquals(missing, retry.blockReason(missing, 1600))
    }

    @Test fun lateLaunchUncertaintyKeepsMinimumSamplingWindow() {
        retry.beginLaunch("app", 0)
        assertNull(retry.blockReason(missing, 3900))
        assertNull(retry.blockReason(missing, 4649))
        assertEquals(missing, retry.blockReason(missing, 4650))
    }

    @Test fun explicitBlocksAreImmediate() {
        for (reason in listOf("app_not_allowed", "foreground_access_required", "picture_in_picture", "manual", "limit")) {
            retry.beginLaunch("app", 0)
            assertEquals(reason, retry.blockReason(reason, 10))
            assertNull(retry.pendingLaunch(11))
        }
    }
}
