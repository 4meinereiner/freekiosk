import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Alert, TextInput, TouchableOpacity } from 'react-native';
import PinInput from '../src/components/PinInput';
import { verifySecurePin } from '../src/utils/secureStorage';

jest.mock('../src/utils/secureStorage', () => ({
  hasSecurePin: jest.fn(async () => true),
  getLockoutStatus: jest.fn(async () => ({ isLockedOut: false, timeRemaining: null, attemptsRemaining: 5 })),
  verifySecurePin: jest.fn(),
}));
jest.mock('../src/utils/storage', () => ({ StorageService: {
  getPinMode: async () => 'numeric',
  getLockscreenControlsEnabled: async () => false,
  getLockscreenWifiEnabled: async () => false,
  getLockscreenBluetoothEnabled: async () => false,
  getLockscreenAudioEnabled: async () => false,
  getLockscreenEmergencyCallEnabled: async () => false,
  getLockscreenFlashlightEnabled: async () => false,
  getLockscreenBrightnessEnabled: async () => false,
  getLockscreenRotationLockEnabled: async () => false,
} }));
jest.mock('../src/components/WifiDialog', () => () => null);
jest.mock('../src/components/BluetoothDialog', () => () => null);
jest.mock('../src/components/AudioOutputDialog', () => () => null);
jest.mock('../src/components/BrightnessDialog', () => () => null);
jest.mock('../src/components/Icon', () => () => null);
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

test('technical and incorrect-PIN messages differ, and successful login still grants access', async () => {
  jest.mocked(verifySecurePin)
    .mockResolvedValueOnce({ success: false, reason: 'credential_storage_error' })
    .mockResolvedValueOnce({ success: false, attemptsRemaining: 4 })
    .mockResolvedValueOnce({ success: true });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const onSuccess = jest.fn();
  let screen!: ReactTestRenderer.ReactTestRenderer;
  try {
    await act(async () => { screen = ReactTestRenderer.create(<PinInput onSuccess={onSuccess} />); });
    const submit = async () => {
      await act(async () => screen.root.findByType(TextInput).props.onChangeText('058642'));
      await act(async () => screen.root.findByType(TouchableOpacity).props.onPress());
    };
    await submit();
    expect(alert.mock.lastCall?.[0]).toBe('PIN-Anmeldung vorübergehend nicht möglich');
    expect(onSuccess).not.toHaveBeenCalled();
    await submit();
    expect(alert.mock.lastCall?.[0]).toBe('components.pinInput.incorrectPin');
    expect(onSuccess).not.toHaveBeenCalled();
    await submit();
    expect(verifySecurePin).toHaveBeenLastCalledWith('058642');
    expect(onSuccess).toHaveBeenCalledTimes(1);
  } finally {
    if (screen) await act(async () => screen.unmount());
    alert.mockRestore();
  }
});
