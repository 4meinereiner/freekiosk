import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { verifySecurePin } from '../src/utils/secureStorage';

jest.mock('react-native', () => ({ Platform: { OS: 'android' }, NativeModules: {
  KioskModule: { HOERWELT_MANAGED_BUILD: true },
} }));
jest.mock('react-native-keychain', () => ({ getGenericPassword: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(), setItem: jest.fn(), multiRemove: jest.fn(),
}));
jest.mock('../src/utils/storage', () => ({ StorageService: { getPinMaxAttempts: jest.fn(async () => 5) } }));

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
});

test('missing managed PIN data fails closed', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(false);
  await expect(verifySecurePin('1234')).resolves.toMatchObject({ success: false });
});

test('unreadable PIN store fails closed', async () => {
  jest.mocked(Keychain.getGenericPassword).mockRejectedValue(new Error('unavailable'));
  await expect(verifySecurePin('1234')).resolves.toMatchObject({ success: false });
});

test('corrupt PIN data cannot authorize', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue({ service: 'pin', username: 'pin', password: '{', storage: 'fixture' } as Awaited<ReturnType<typeof Keychain.getGenericPassword>>);
  await expect(verifySecurePin('1234')).resolves.toMatchObject({ success: false });
});
