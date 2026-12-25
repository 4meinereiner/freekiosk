import React from 'react';
import {NativeModules, Switch, Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import HoerweltBluetoothAudio from '../src/components/HoerweltBluetoothAudio';
import {DEFAULT_DESIGN, resolveDesign} from '../src/hoerwelt/launcherModel';

jest.mock('../src/components/Icon', () => 'Icon');
const initial = {supported: true, enabled: true, permission: true, scanning: false,
  pending: null, message: null, bonded: [{address: 'one', name: 'Kopfhörer', connection: 'disconnected'}],
  found: [{address: 'two', name: 'Lautsprecher', connection: 'unknown'}]};
const colors = resolveDesign(DEFAULT_DESIGN).colors;
let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const open = jest.fn();
const read = jest.fn();
const command = jest.fn();
const close = jest.fn();
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  open.mockResolvedValue(initial);
  read.mockResolvedValue(initial);
  command.mockResolvedValue(false);
  NativeModules.BluetoothControlModule = {hoerweltBluetoothOpen: open, hoerweltBluetoothSnapshot: read,
    hoerweltBluetoothCommand: command, hoerweltBluetoothClose: close};
});
afterEach(async () => {await act(async () => renderer?.unmount()); jest.clearAllTimers(); jest.useRealTimers();});
const press = async (label: string) => {
  const item = renderer!.root.findAllByProps({accessibilityLabel: label}).find(node => typeof node.props.onPress === 'function')!;
  await act(async () => item.props.onPress());
};
const mount = async () => {await act(async () => {renderer = ReactTestRenderer.create(<HoerweltBluetoothAudio colors={colors} onClose={jest.fn()}/>);});};
const shown = () => renderer!.root.findAllByType(Text).map(node => node.props.children).flat().join(' ');

test('rejects connection without inventing a connected state; closes native lease', async () => {
  await mount();
  const id = open.mock.calls[0][0];
  await press('Verbinden');
  expect(command).toHaveBeenLastCalledWith(id, 'connect', 'one');
  expect(shown()).toContain('Gekoppelt · nicht verbunden');
  expect(shown()).toContain('Android erlaubt das direkte Verbinden gerade nicht');
  expect(shown()).not.toContain('Verbunden.');
  await act(async () => renderer?.unmount());
  renderer = undefined;
  expect(close).toHaveBeenCalledWith(id);
});

test('scans, pairs only the selected device and observes the reported state', async () => {
  await mount();
  command.mockResolvedValue(true);
  await press('Geräte suchen');
  expect(command.mock.calls[0].slice(1)).toEqual(['scan', '']);
  read.mockResolvedValue({...initial, pending: 'pair'});
  await press('Koppeln');
  expect(command.mock.calls[1].slice(1)).toEqual(['pair', 'two']);
  expect(shown()).toContain('Koppelt');
  read.mockResolvedValue({...initial, pending: null, message: 'confirmed_pair', found: [],
    bonded: [{address: 'two', name: 'Lautsprecher', connection: 'connected'}]});
  await act(async () => {jest.advanceTimersByTime(1000);});
  expect(shown()).toContain('Verbunden');
  expect(shown()).toContain('Gekoppelt!');
  await press('Trennen');
  expect(command.mock.calls[2].slice(1)).toEqual(['disconnect', 'two']);
});

test('permissions missing: cannot start search or toggle', async () => {
  open.mockResolvedValue({...initial, permission: false});
  await mount();
  expect(renderer!.root.findByType(Switch).props.disabled).toBe(true);
  expect(shown()).toContain('Bluetooth-Berechtigung fehlt');
  expect(command).not.toHaveBeenCalled();
});
