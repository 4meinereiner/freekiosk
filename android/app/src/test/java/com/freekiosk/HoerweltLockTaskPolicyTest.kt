package com.freekiosk

import android.app.admin.DevicePolicyManager
import android.os.Build
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class HoerweltLockTaskPolicyTest {
    @Test
    fun secureOrUnknownCredentialStateWaitsUntilFirstUnlock() {
        for (secure in listOf(true, null)) {
            assertEquals(true, HoerweltLockTaskPolicy.waitForFirstUnlock(secure, false))
            assertEquals(false, HoerweltLockTaskPolicy.waitForFirstUnlock(secure, true))
        }
    }

    @Test
    fun existingCredentialFreeDevicesCanUseFastBootLock() {
        assertEquals(false, HoerweltLockTaskPolicy.waitForFirstUnlock(false, false))
        assertEquals(false, HoerweltLockTaskPolicy.waitForFirstUnlock(false, true))
    }

    @Test
    fun keepsNotificationsHomeStatusAndOtherConfiguredFlags() {
        val configured = DevicePolicyManager.LOCK_TASK_FEATURE_HOME or
            DevicePolicyManager.LOCK_TASK_FEATURE_NOTIFICATIONS or
            DevicePolicyManager.LOCK_TASK_FEATURE_SYSTEM_INFO or
            DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS or
            DevicePolicyManager.LOCK_TASK_FEATURE_KEYGUARD
        val blocked = DevicePolicyManager.LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK

        assertEquals(configured or blocked, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.R, configured))
        assertEquals(blocked, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.R, 0))
    }

    @Test
    fun homeWorksWithoutNotificationsOrOverviewWhenOurLauncherIsResolved() {
        val configured = DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS or
            DevicePolicyManager.LOCK_TASK_FEATURE_KEYGUARD
        val home = DevicePolicyManager.LOCK_TASK_FEATURE_HOME
        val block = DevicePolicyManager.LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK
        assertEquals(configured or home or block, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.R, configured, true))
        assertEquals(configured or home, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.P, configured, true))
        assertEquals(configured or block, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.R, configured, false))
        assertEquals(configured, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.O, configured, true))
    }

    @Test
    fun avoidsUnsupportedFlagOnAndroid10() {
        val configured = DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS
        assertEquals(configured, HoerweltLockTaskPolicy.childFeatures(Build.VERSION_CODES.Q, configured))
    }

    @Test
    fun excludesStockAndOemSettingsFromInitialAndTemporaryAllowlists() {
        val allowed = HoerweltLockTaskPolicy.childPackages(
            arrayOf("com.freekiosk.hoerwelt.v03", "com.android.settings", "de.ph1b.audiobook",
                "example.oem.settings", "com.android.systemui", "com.android.bluetooth", "de.ph1b.audiobook"),
            setOf("example.oem.settings"),
        )
        assertArrayEquals(
            arrayOf("com.freekiosk.hoerwelt.v03", "de.ph1b.audiobook", "com.android.systemui", "com.android.bluetooth"),
            allowed,
        )
    }

    @Test
    fun excludesStockSettingsEvenWhenNoHandlerCanBeResolved() {
        assertArrayEquals(
            arrayOf("de.ph1b.audiobook"),
            HoerweltLockTaskPolicy.childPackages(arrayOf("com.android.settings", "de.ph1b.audiobook"), emptySet()),
        )
    }
}
