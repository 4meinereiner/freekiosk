package com.freekiosk

import org.junit.Assert.*
import org.junit.Test

class HoerweltTeamsTest {
    @Test fun pilotCannotEnableOtherPackagesAndExpiresAtBoundary() {
        val packages = arrayOf("com.android.settings", "de.ph1b.audiobook", HoerweltTeams.PACKAGE)
        val filtered = HoerweltLockTaskPolicy.childPackages(packages, emptySet())
        assertArrayEquals(arrayOf("de.ph1b.audiobook"), HoerweltTeams.visiblePackages(filtered, false))
        assertArrayEquals(arrayOf("de.ph1b.audiobook", HoerweltTeams.PACKAGE),
            HoerweltTeams.visiblePackages(filtered, true))
        assertFalse(HoerweltTeams.inWindow(0, 0))
        assertTrue(HoerweltTeams.inWindow(999, 1000))
        assertFalse(HoerweltTeams.inWindow(1000, 1000))
    }
}
