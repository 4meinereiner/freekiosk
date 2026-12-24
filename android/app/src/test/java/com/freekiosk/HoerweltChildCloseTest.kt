package com.freekiosk

import org.junit.Assert.*
import org.junit.Test

class HoerweltChildCloseTest {
    @Test fun onlyConfiguredChildAppsAreTargets() {
        val allowed = setOf("own", "settings", "game", "audio")
        assertEquals(setOf("game", "audio"), HoerweltChildClose.targets(allowed, "", setOf("own", "settings")))
        assertTrue(HoerweltChildClose.targets(allowed, "outside", setOf("own", "settings")).isEmpty())
        assertEquals(setOf("game"), HoerweltChildClose.targets(allowed, "game", setOf("own", "settings")))
        assertTrue(HoerweltChildClose.targets(allowed, "own", setOf("own", "settings")).isEmpty())
    }

    @Test fun finishingTasksNeverRemovesLauncherOrAddsNewPackage() {
        val original = setOf("own", "game", "audio", "system")
        assertEquals(setOf("own", "audio", "system"), HoerweltChildClose.reduced(original, setOf("game", "outside"), "own"))
        assertNull(HoerweltChildClose.reduced(original, setOf("own"), "own"))
        assertNull(HoerweltChildClose.reduced(setOf("game"), setOf("game"), "own"))
    }

    @Test fun automaticRestartHeldUntilExplicitOpen() {
        val pkg = "test.child.close.audio"
        try {
            HoerweltChildClose.hold(setOf(pkg))
            assertTrue(HoerweltChildClose.isHeld(pkg))
            assertFalse(HoerweltChildClose.isHeld("test.child.close.other"))
            HoerweltChildClose.opened(pkg)
            assertFalse(HoerweltChildClose.isHeld(pkg))
        } finally { HoerweltChildClose.opened(pkg) }
    }
}
