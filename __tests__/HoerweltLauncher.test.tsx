import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Alert, NativeModules, ToastAndroid} from 'react-native';
import HoerweltLauncher, {LauncherView} from '../src/components/HoerweltLauncher';
import {DEFAULT_DESIGN} from '../src/hoerwelt/launcherModel';
import {createManagedApp} from '../src/types/managedApps';

jest.mock('react-native-safe-area-context', () => ({SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaView'}));
jest.mock('../src/components/HoerweltQuickMenu', () => 'HoerweltQuickMenu');
jest.mock('../src/components/HoerweltBluetoothAudio', () => 'HoerweltBluetoothAudio');
jest.mock('../src/components/HoerweltArc', () => 'HoerweltArc');
jest.mock('../src/components/Icon', () => 'Icon');
jest.mock('../src/utils/AppLauncherModule', () => ({
  getAppIcon: jest.fn().mockRejectedValue(new Error('no icon')),
}));

test('one app remains on the launcher; child sees the limit; opening a card sends no Play', async () => {
  const pkg = 'de.ph1b.audiobook';
  const launch = jest.fn();
  const play = jest.fn();
  NativeModules.MqttModule = {
    hoerweltLauncherState: jest.fn().mockResolvedValue(JSON.stringify({
      status_bar_visible: true, device: {remaining_seconds: null}, screen: {remaining_seconds: 180},
      apps: [{package: pkg, app: 'Voice mit einem sehr langen Namen', combined_remaining_seconds: 300}],
      player: {package: pkg, app: 'Voice', title: 'Mein Hörbuch', transport: 'play'},
    })),
    hoerweltLauncherTransport: play,
  };
  NativeModules.SystemInfoModule = {getSystemInfo: jest.fn().mockResolvedValue({battery: {level: 75}})};
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {renderer = ReactTestRenderer.create(<HoerweltLauncher
    apps={[createManagedApp(pkg, 'Voice')]} onLaunch={launch} onParents={jest.fn()}/>);});
  const press = (label: string) => renderer.root.findAllByProps({accessibilityLabel: label})
    .find(node => typeof node.props.onPress === 'function')?.props.onPress();
  expect(renderer.root.findAllByProps({accessibilityLabel: 'Voice mit einem sehr langen Namen, Noch 5 Min.'}).length).toBeGreaterThan(0);
  expect(launch).not.toHaveBeenCalled();
  await act(async () => press('Voice öffnen'));
  expect(launch).toHaveBeenCalledWith(pkg);
  expect(play).not.toHaveBeenCalled();
  await act(async () => press('Bluetooth Kopfhörer'));
  expect(renderer.root.findAllByType('HoerweltBluetoothAudio' as any)).toHaveLength(1);
  await act(async () => renderer.root.findByType('HoerweltBluetoothAudio' as any).props.onClose());
  await act(async () => press('WLAN'));
  expect(renderer.root.findAllByType('HoerweltQuickMenu' as any)).toHaveLength(1);
  await act(async () => {renderer.unmount();});
});

test('blocked tile gives a reason without launching an app', async () => {
  const pkg = 'org.hoerwelt.game';
  const launch = jest.fn();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  NativeModules.MqttModule = {hoerweltLauncherState: jest.fn().mockResolvedValue(JSON.stringify({
    apps: [{package: pkg, app: 'Spiel', combined_remaining_seconds: 0, combined_block_reasons: ['app_manual']}],
  }))};
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {renderer = ReactTestRenderer.create(<HoerweltLauncher apps={[createManagedApp(pkg, 'Spiel')]}
    onLaunch={launch} onParents={jest.fn()}/>);});
  const tile = renderer.root.findAllByProps({accessibilityLabel: 'Spiel, Manuell gesperrt'})
    .find(node => typeof node.props.onPress === 'function');
  expect(tile).toBeDefined();
  await act(async () => tile?.props.onPress());
  expect(alert).toHaveBeenCalledWith('Diese App ist gerade nicht verfügbar', 'Manuell gesperrt');
  expect(launch).not.toHaveBeenCalled();
  await act(async () => {renderer.unmount();});
  alert.mockRestore();
});

test('a cached monitoring error still goes through the native launch check', async () => {
  const pkg = 'org.hoerwelt.game';
  const launch = jest.fn();
  NativeModules.MqttModule = {hoerweltLauncherState: jest.fn().mockResolvedValue(JSON.stringify({
    apps: [{package: pkg, app: 'Spiel', combined_remaining_seconds: 0,
      combined_block_reasons: ['foreground_access_required']}],
  }))};
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {renderer = ReactTestRenderer.create(<HoerweltLauncher
    apps={[createManagedApp(pkg, 'Spiel')]} onLaunch={launch} onParents={jest.fn()}/>);});
  const tile = renderer.root.findAllByProps({accessibilityLabel: 'Spiel, Überwachung fehlt'})
    .find(node => typeof node.props.onPress === 'function');
  expect(tile).toBeDefined();
  await act(async () => tile?.props.onPress());
  expect(launch).toHaveBeenCalledWith(pkg);
  await act(async () => {renderer.unmount();});
});

test('shared renderer shows confirmed media but preview has no launch or transport callback', async () => {
  const pkg = 'de.ph1b.audiobook';
  const play = jest.fn();
  const quick = jest.fn();
  NativeModules.MqttModule = {hoerweltLauncherTransport: play, hoerweltQuickLevels: quick};
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {renderer = ReactTestRenderer.create(<LauncherView design={DEFAULT_DESIGN} data={{
    design: DEFAULT_DESIGN, state: {device: {}, screen: {}, apps: [{package: pkg}], playing_packages: [pkg],
      player: {package: pkg, app: 'Voice', playback: 'playing', title: 'Hörbuch', transport: 'pause'}},
    info: null, wifi: null, setWifi: jest.fn(), windowFocused: true, screenAwake: true, time: new Date(), icons: {}, mutedIcons: {}, animate: false, visible: [createManagedApp(pkg, 'Voice')],
  }}/>);});
  const pressable = (label: string) => renderer.root.findAllByProps({accessibilityLabel: label})
    .find(node => typeof node.props.onPress === 'function');
  expect(pressable('Voice öffnen')).toBeDefined();
  expect(pressable('Pause')?.props.disabled).toBe(true);
  await act(async () => pressable('Voice öffnen')?.props.onPress());
  expect(play).not.toHaveBeenCalled();
  expect(quick).not.toHaveBeenCalled();
  await act(async () => {renderer.unmount();});
});

test('Teams appears as a phone tile and cannot launch without parent supervision', async () => {
  const pkg = 'com.microsoft.teams';
  const launch = jest.fn();
  const notice = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  NativeModules.MqttModule = {hoerweltLauncherState: jest.fn().mockResolvedValue(JSON.stringify({
    apps: [{package: pkg, app: 'Microsoft Teams', combined_block_reasons: ['teams_supervision_required']}],
  }))};
  let view!: ReactTestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = ReactTestRenderer.create(<HoerweltLauncher
      apps={[createManagedApp(pkg, 'Teams')]} onLaunch={launch} onParents={jest.fn()}/>); });
    const tile = view.root.findAllByProps({accessibilityLabel: 'Telefon, Telefon nur mit Elternfreigabe'})
      .find(node => typeof node.props.onPress === 'function');
    expect(tile).toBeDefined();
    await act(async () => tile?.props.onPress());
    expect(launch).not.toHaveBeenCalled();
    expect(notice).toHaveBeenCalledWith('Diese App ist gerade nicht verfügbar', 'Telefon nur mit Elternfreigabe');
  } finally { if (view) await act(async () => view.unmount()); notice.mockRestore(); }
});

test('child can close one app or all from the launcher without opening parents', async () => {
  const pkg = 'de.ph1b.audiobook';
  const parents = jest.fn();
  const launch = jest.fn();
  const close = jest.fn().mockResolvedValue(JSON.stringify({executed: true, confirmed: false}));
  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  NativeModules.MqttModule = {
    hoerweltLauncherState: jest.fn().mockResolvedValue(JSON.stringify({
      apps: [{package: pkg, app: 'Voice', combined_remaining_seconds: 300}],
    })),
    hoerweltCloseApps: close,
  };
  let view!: ReactTestRenderer.ReactTestRenderer;
  try {
    await act(async () => {view = ReactTestRenderer.create(<HoerweltLauncher
      apps={[createManagedApp(pkg, 'Voice')]} onLaunch={launch} onParents={parents}/>);});
    const press = async (label: string) => {
      const node = view.root.findAllByProps({accessibilityLabel: label}).find(n => typeof n.props.onPress === 'function');
      expect(node).toBeDefined();
      await act(async () => node?.props.onPress());
    };
    await press('Apps schließen');
    await press('Voice schließen');
    expect(close).toHaveBeenLastCalledWith(pkg);
    await press('Apps schließen');
    await press('Alle Apps schließen');
    expect(close).toHaveBeenLastCalledWith('');
    expect(parents).not.toHaveBeenCalled();
    expect(launch).not.toHaveBeenCalled();
  } finally {if (view) await act(async () => view.unmount()); toast.mockRestore();}
});

test('full lock replaces child controls but keeps the parent entry', async () => {
  const pkg = 'org.hoerwelt.game';
  const launch = jest.fn();
  const parents = jest.fn();
  NativeModules.MqttModule = {hoerweltLauncherState: jest.fn().mockResolvedValue(JSON.stringify({
    device: {device_locked: true}, screen: {},
    apps: [{package: pkg, app: 'Spiel', category: 'exempt', combined_remaining_seconds: 0}],
  }))};
  let view!: ReactTestRenderer.ReactTestRenderer;
  try {
    await act(async () => { view = ReactTestRenderer.create(<HoerweltLauncher
      apps={[createManagedApp(pkg, 'Spiel')]} onLaunch={launch} onParents={parents}/>); });
    expect(view.root.findAllByProps({accessibilityLabel: 'Spiel öffnen'})).toHaveLength(0);
    expect(view.root.findAllByProps({accessibilityLabel: 'WLAN'})).toHaveLength(0);
    expect(view.root.findAllByProps({accessibilityLabel: 'Bluetooth Kopfhörer'})).toHaveLength(0);
    const parentButton = view.root.findAllByProps({accessibilityLabel: 'Hörwelt Elternmodus'})
      .find(node => typeof node.props.onPress === 'function');
    expect(parentButton).toBeDefined();
    await act(async () => parentButton?.props.onPress());
    expect(parents).toHaveBeenCalledTimes(1);
    expect(launch).not.toHaveBeenCalled();
  } finally { if (view) await act(async () => view.unmount()); }
});
