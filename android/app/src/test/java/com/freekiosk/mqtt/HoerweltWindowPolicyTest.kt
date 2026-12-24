package com.freekiosk.mqtt

import org.junit.Assert.*
import org.junit.Test
import com.freekiosk.mqtt.HoerweltWindowPolicy.Bounds
import com.freekiosk.mqtt.HoerweltWindowPolicy.Window

class HoerweltWindowPolicyTest {
    private val full = Bounds(0, 0, 1080, 1920)
    private fun window(id: Int, pkg: String?, layer: Int, active: Boolean = false,
                       focused: Boolean = active, bounds: Bounds = full) =
        Window(id, layer, pkg, active, focused, bounds)
    private fun classify(vararg windows: Window) = HoerweltWindowPolicy.classify(windows.toList(), 1)

    @Test fun fullscreenGameOrAdDoesNotCountCoveredLauncherAsSecondApp() {
        val result = classify(window(1, "game", 5, true), window(2, "hoerwelt", 4))
        assertEquals("game", result.pkg)
        assertTrue(result.reliable)
        assertEquals("accessibility_window_covered", result.source)
    }

    @Test fun samePackageAdvertisingActivityRemainsTheSameApp() {
        assertEquals("game", classify(window(1, "game", 5, true), window(2, "game", 4)).pkg)
    }

    @Test fun foreignActiveAdIsNotAttributedToPreviousGame() {
        assertEquals("foreign", classify(window(1, "foreign", 5, true), window(2, "game", 4)).pkg)
    }

    @Test fun distinctSplitScreenOrHigherWindowIsStillRejected() {
        assertEquals("multiple_windows", classify(window(1, "game", 5, true, bounds = Bounds(0, 0, 540, 1920)),
            window(2, "other", 4, bounds = Bounds(540, 0, 1080, 1920))).source)
        assertFalse(classify(window(1, "game", 5, true), window(2, "other", 6)).reliable)
        assertFalse(classify(window(1, "game", 5, true), window(2, "other", 4, focused = true)).reliable)
    }

    @Test fun unknownCurrentOrUncoveredWindowNeverProvidesBillingEvidence() {
        assertFalse(classify(window(1, null, 5, true), window(2, "game", 4)).reliable)
        assertFalse(classify(window(1, "game", 5, true), window(2, null, 4, bounds = Bounds(0, 0, 0, 0))).reliable)
        assertFalse(HoerweltWindowPolicy.classify(listOf(window(2, "game", 4)), null).reliable)
    }

    @Test fun matchingLiveRootCanResolveWindowWithoutFocusFlags() {
        assertEquals("game", classify(window(1, "game", 5)).pkg)
    }
}
