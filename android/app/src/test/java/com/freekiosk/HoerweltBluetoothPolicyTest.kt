package com.freekiosk

import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothProfile
import org.junit.Assert.*
import org.junit.Test

class HoerweltBluetoothPolicyTest {
    private val sink = "0000110b-0000-1000-8000-00805f9b34fb"
    @Test fun onlyAudioCandidates() {
        assertTrue(HoerweltBluetoothPolicy.audioDevice(BluetoothClass.Device.Major.AUDIO_VIDEO,
            BluetoothClass.Device.AUDIO_VIDEO_HEADPHONES, emptyList()))
        assertTrue(HoerweltBluetoothPolicy.audioDevice(BluetoothClass.Device.Major.AUDIO_VIDEO,
            BluetoothClass.Device.AUDIO_VIDEO_LOUDSPEAKER, emptyList()))
        assertTrue(HoerweltBluetoothPolicy.audioDevice(null, null, listOf(sink)))
        assertFalse(HoerweltBluetoothPolicy.audioDevice(BluetoothClass.Device.Major.PERIPHERAL, null, listOf(sink)))
        assertFalse(HoerweltBluetoothPolicy.audioDevice(BluetoothClass.Device.Major.PHONE, null, listOf(sink)))
        assertFalse(HoerweltBluetoothPolicy.audioDevice(null, null, emptyList()))
    }
    @Test fun connectionIsObservedNotInferredFromBond() {
        assertEquals("unknown", HoerweltBluetoothPolicy.connectionState(emptyList()))
        assertEquals("disconnected", HoerweltBluetoothPolicy.connectionState(listOf(BluetoothProfile.STATE_DISCONNECTED)))
        assertEquals("connecting", HoerweltBluetoothPolicy.connectionState(listOf(BluetoothProfile.STATE_CONNECTING)))
        assertEquals("connected", HoerweltBluetoothPolicy.connectionState(listOf(BluetoothProfile.STATE_DISCONNECTED,
            BluetoothProfile.STATE_CONNECTED)))
        assertEquals("disconnecting", HoerweltBluetoothPolicy.connectionState(listOf(BluetoothProfile.STATE_DISCONNECTING)))
    }
    @Test fun pairingExceptionIsExactAndBounded() {
        assertTrue(HoerweltPairingWindow.exactDialog("com.android.settings", HoerweltPairingWindow.SAMSUNG_DIALOG))
        assertTrue(HoerweltPairingWindow.exactDialog("com.android.settings", HoerweltPairingWindow.AOSP_DIALOG))
        assertFalse(HoerweltPairingWindow.exactDialog("com.android.settings", "com.android.settings.Settings"))
        assertFalse(HoerweltPairingWindow.exactDialog("example.other", HoerweltPairingWindow.SAMSUNG_DIALOG))
        assertFalse(HoerweltPairingWindow.within(1, 0))
        assertTrue(HoerweltPairingWindow.within(44_999, 45_000))
        assertFalse(HoerweltPairingWindow.within(45_000, 45_000))
    }
}
