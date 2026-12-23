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
        assertEquals(missing, retry.blockReason(missing, 1050))
    }

    @Test fun multipleWindowsKeepShortTimeout() {
        retry.beginLaunch("app", 0)
        assertNull(retry.blockReason("multiple_windows", 100))
        assertEquals("multiple_windows", retry.blockReason("multiple_windows", 850))
    }

    @Test fun explicitBlocksAreImmediate() {
        for (reason in listOf("app_not_allowed", "foreground_access_required", "picture_in_picture", "manual", "limit")) {
            retry.beginLaunch("app", 0)
            assertEquals(reason, retry.blockReason(reason, 10))
            assertNull(retry.pendingLaunch(11))
        }
    }
}
