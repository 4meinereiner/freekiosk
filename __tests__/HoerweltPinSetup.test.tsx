import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PinScreen from '../src/screens/PinScreen';
import {getParentPinState, setUpParentPin} from '../src/utils/secureStorage';
import {grantSettingsAccess} from '../src/utils/authState';

jest.mock('../src/components/PinInput', () => 'ExistingPinInput');
jest.mock('../src/utils/AppLauncherModule', () => ({}));
jest.mock('../src/utils/storage', () => ({StorageService: {
  getDisplayMode: jest.fn(async () => 'webview'),
  getExternalAppPackage: jest.fn(async () => null),
}}));
jest.mock('../src/utils/secureStorage', () => ({getParentPinState: jest.fn(), setUpParentPin: jest.fn()}));
jest.mock('../src/utils/authState', () => ({grantSettingsAccess: jest.fn()}));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}));

beforeEach(() => jest.clearAllMocks());

test.each([['configured', true], ['unavailable', false]] as const)(
  'the %s state never renders PIN creation', async (state, login) => {
    jest.mocked(getParentPinState).mockResolvedValue(state);
    let view!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      view = ReactTestRenderer.create(<PinScreen navigation={{navigate: jest.fn()} as any} />);
    });
    expect(view.root.findAllByType('ExistingPinInput' as any)).toHaveLength(login ? 1 : 0);
    expect(view.root.findAllByProps({accessibilityLabel: 'Neue Eltern-PIN'})).toHaveLength(0);
    expect(grantSettingsAccess).not.toHaveBeenCalled();
    await act(async () => view.unmount());
  },
);

test('only a saved PIN opens the existing parent Settings entry point', async () => {
  jest.mocked(getParentPinState).mockResolvedValue('fresh');
  jest.mocked(setUpParentPin).mockResolvedValueOnce('keyboard_visible').mockResolvedValueOnce('saved');
  const navigation = {navigate: jest.fn(), isFocused: () => true};
  let view!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    view = ReactTestRenderer.create(<PinScreen navigation={navigation as any} />);
  });
  const input = (label: string) => view.root.findAllByProps({accessibilityLabel: label})
    .find(node => typeof node.props.onChangeText === 'function')!;
  const submit = () => view.root.findAllByProps({accessibilityRole: 'button'})
    .find(node => typeof node.props.onPress === 'function')!;
  for (let index = 0; index < 2; index++) {
    await act(async () => {
      input('Neue Eltern-PIN').props.onChangeText('586403');
      input('Eltern-PIN wiederholen').props.onChangeText('586403');
    });
    await act(async () => submit().props.onPress());
    expect(navigation.navigate).toHaveBeenCalledTimes(index);
    expect(grantSettingsAccess).toHaveBeenCalledTimes(index);
    if (index === 0) {
      expect(view.root.findAllByProps({accessibilityRole: 'alert'})
        .some(node => node.props.children === 'Die Android-Tastatur blieb geöffnet. Schließe sie und versuche es erneut.')).toBe(true);
    }
  }
  expect(navigation.navigate).toHaveBeenCalledWith('Settings', undefined);
  expect(setUpParentPin).toHaveBeenCalledWith('586403', '586403', expect.any(Function));
  await act(async () => view.unmount());
});
