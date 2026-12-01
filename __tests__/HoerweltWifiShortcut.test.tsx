import React from 'react';
import { Alert, NativeModules, Switch } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('../src/components/Icon', () => 'Icon');

describe('Hörwelt Wi-Fi shortcut', () => {
  const getWifiInfo = jest.fn();
  const setWifiEnabled = jest.fn();
  const startScan = jest.fn();
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;

  beforeAll(() => {
    NativeModules.WifiControlModule = { getWifiInfo, setWifiEnabled, startScan };
  });

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    getWifiInfo.mockResolvedValue({
      isEnabled: false, isConnected: false, ssid: '', signalLevel: 0, rssi: 0,
    });
  });

  afterEach(async () => {
    await act(async () => renderer?.unmount());
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  async function renderSwitch() {
    const WifiDialog = require('../src/components/WifiDialog').default;
    await act(async () => {
      renderer = ReactTestRenderer.create(<WifiDialog visible toggleOnly onClose={jest.fn()} />);
    });
    return renderer!.root.findByType(Switch);
  }

  it('switches Wi-Fi on and off using the native module without scanning', async () => {
    setWifiEnabled.mockResolvedValue({ success: true, requiresSystemPanel: false });
    const wifiSwitch = await renderSwitch();
    await act(async () => wifiSwitch.props.onValueChange(true));
    getWifiInfo.mockResolvedValue({
      isEnabled: true, isConnected: false, ssid: '', signalLevel: 0, rssi: 0,
    });
    await act(async () => jest.advanceTimersByTime(800));
    expect(wifiSwitch.props.value).toBe(true);
    await act(async () => wifiSwitch.props.onValueChange(false));
    expect(setWifiEnabled.mock.calls).toEqual([[true], [false]]);
    expect(startScan).not.toHaveBeenCalled();
    expect(wifiSwitch.props.value).toBe(false);
  });

  it('reports a denied toggle and restores the previous switch state', async () => {
    setWifiEnabled.mockResolvedValue({ success: false, requiresSystemPanel: true });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const wifiSwitch = await renderSwitch();
    await act(async () => wifiSwitch.props.onValueChange(true));
    expect(alert).toHaveBeenCalledWith(
      'components.wifiDialog.toggleUnavailableTitle', 'components.wifiDialog.toggleUnavailableMessage',
    );
    expect(wifiSwitch.props.value).toBe(false);
    expect(startScan).not.toHaveBeenCalled();
  });
});
