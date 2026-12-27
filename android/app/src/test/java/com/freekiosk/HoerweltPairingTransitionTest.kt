package com.freekiosk

import com.freekiosk.HoerweltPairingPolicy.Evidence
import com.freekiosk.mqtt.HoerweltWindowPolicy.Bounds
import com.freekiosk.mqtt.HoerweltWindowPolicy.Window
import org.junit.Assert.*
import org.junit.Test

class HoerweltPairingTransitionTest {
    private val own = "com.freekiosk.hoerwelt.v03"
    private val settings = HoerweltPairingPolicy.SETTINGS
    private val samsung = HoerweltPairingPolicy.SAMSUNG
    private fun window(id: Int, pkg: String?, layer: Int, focus: Boolean = false,
                       bounds: Bounds = Bounds(0, 0, 1080, 2340)) =
        Window(id, layer, pkg, focus, focus, bounds)
    private fun evidence(apps: List<Window>, primary: Int?, exact: Set<Int> = emptySet(),
                         dialogs: Set<Int> = emptySet(), resumed: String? = null) =
        HoerweltPairingPolicy.evidence(own, apps, primary, exact, dialogs, resumed)

    @Test fun ownLauncherWaitsWithoutGrantingSettingsWindow() {
        assertEquals(Evidence.OWN, evidence(listOf(window(1, own, 1, true)), 1))
        assertEquals(Evidence.TRANSITION, evidence(emptyList(), null))
    }

    @Test fun samsungFloatingActivityAndDialogFragmentCanBeCorroborated() {
        val ownWindow = window(1, own, 1)
        val activity = window(2, settings, 2, bounds = Bounds(0, 0, 0, 0))
        val dialog = window(3, settings, 3, true, Bounds(0, 1849, 1080, 2340))
        val stack = listOf(ownWindow, activity, dialog)
        assertEquals(Evidence.TRANSITION, evidence(stack, 3))
        assertEquals(Evidence.DIALOG, evidence(stack, 3, resumed = samsung))
        assertEquals(Evidence.DIALOG, evidence(stack, 3, exact = setOf(2), dialogs = setOf(3)))
        assertEquals(Evidence.DIALOG, evidence(stack, 3, exact = setOf(3)))
        assertEquals(Evidence.REJECT, evidence(stack, 3, exact = setOf(3), resumed = "com.android.settings.Settings"))
        assertEquals(Evidence.TRANSITION, evidence(stack, 3, exact = setOf(2)))
        assertEquals(Evidence.TRANSITION, evidence(stack, 3, dialogs = setOf(3)))
        assertTrue(HoerweltPairingPolicy.genericDialog("android.app.Dialog"))
        assertFalse(HoerweltPairingPolicy.genericDialog("com.android.settings.Settings"))
    }

    @Test fun foreignAndCompetingWindowsDoNotBecomePairingDialogs() {
        val dialog = window(3, settings, 3, true)
        val ownWindow = window(1, own, 1)
        assertEquals(Evidence.REJECT, evidence(listOf(ownWindow, dialog, window(4, "foreign.app", 4, true)), 3, resumed = samsung))
        assertEquals(Evidence.TRANSITION, evidence(listOf(ownWindow, dialog, window(4, null, 4, true)), 3, resumed = samsung))
        assertEquals(Evidence.TRANSITION, evidence(listOf(ownWindow, dialog, window(2, settings, 2, true)), 3, exact = setOf(3)))
        assertEquals(Evidence.TRANSITION, evidence(listOf(ownWindow, dialog, window(2, null, 2)), 3, resumed = samsung))
        assertEquals(Evidence.DIALOG, evidence(listOf(ownWindow, dialog, window(2, null, 2, bounds = Bounds(0, 0, 0, 0))), 3, resumed = samsung))
        assertEquals(Evidence.REJECT, evidence(listOf(ownWindow, dialog), 3, resumed = "com.android.settings.Settings"))
    }

    @Test fun onlyConfirmedDialogResetsFixedTransitionDeadline() {
        val t = HoerweltPairingPolicy.Transition()
        assertTrue(t.allow(10))
        assertTrue(t.allow(1509))
        assertFalse(t.allow(1510))
        assertFalse(t.allow(1511))
        t.confirmed()
        assertTrue(t.allow(1520))
        assertFalse(t.allow(3020))
        assertTrue(HoerweltPairingPolicy.within(44_999, 45_000))
        assertFalse(HoerweltPairingPolicy.within(45_000, 45_000))
    }
}
