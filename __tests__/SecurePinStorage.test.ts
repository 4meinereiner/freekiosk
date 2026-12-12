import * as Keychain from 'react-native-keychain';
import { NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveSecurePin, verifySecurePin } from '../src/utils/secureStorage';

jest.mock('react-native', () => ({ Platform: { OS: 'android' }, NativeModules: {
  KioskModule: {
    HOERWELT_MANAGED_BUILD: true, createManagedPinVerifier: jest.fn(),
    verifyManagedPinVerifier: jest.fn(), clearAdbPinHash: jest.fn(),
  },
} }));
jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(), setGenericPassword: jest.fn(), ACCESSIBLE: { WHEN_UNLOCKED: 'fixture' },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(), setItem: jest.fn(), multiRemove: jest.fn(),
}));
jest.mock('../src/utils/storage', () => ({ StorageService: { getPinMaxAttempts: jest.fn(async () => 5) } }));

const store = new Map<string, string>();
const attempts = '@kiosk_pin_attempts';
const fallback = '@kiosk_pin_secure_fallback';
const native = NativeModules.KioskModule;
const record = { hash: 'a'.repeat(64), salt: 'b'.repeat(64) };
const credential = (password: string) => ({
  service: 'pin', username: 'pin', password, storage: 'fixture',
}) as Awaited<ReturnType<typeof Keychain.getGenericPassword>>;

beforeEach(() => {
  jest.clearAllMocks();
  store.clear();
  jest.mocked(AsyncStorage.getItem).mockImplementation(async key => store.get(key) ?? null);
  jest.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => { store.set(key, value); });
  jest.mocked(AsyncStorage.multiRemove).mockImplementation(async keys => keys.forEach(key => store.delete(key)));
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(false);
  jest.mocked(Keychain.setGenericPassword).mockResolvedValue(false);
  native.createManagedPinVerifier.mockResolvedValue(record);
  native.verifyManagedPinVerifier.mockResolvedValue(false);
  native.clearAdbPinHash.mockResolvedValue(true);
});

test('missing managed PIN data fails closed', async () => {
  await expect(verifySecurePin('1234')).resolves.toMatchObject({ success: false });
});

test('an unreadable Keychain may not fall back to a legacy record', async () => {
  store.set('@kiosk_pin', '9876');
  jest.mocked(Keychain.getGenericPassword).mockRejectedValue(new Error('unavailable'));
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('corrupt PIN data cannot authorize', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential('{'));
  await expect(verifySecurePin('1234')).resolves.toMatchObject({ success: false });
});

test('unavailable and silently discarded attempt writes block credential access', async () => {
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('write failed')).mockResolvedValueOnce();
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  expect(Keychain.getGenericPassword).not.toHaveBeenCalled();
});

test('a corrupt attempt counter does not provide a fresh attempt', async () => {
  store.set(attempts, '{"count":-1}');
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  expect(Keychain.getGenericPassword).not.toHaveBeenCalled();
});

test('five failures lock subsequent verification', async () => {
  for (let i = 0; i < 5; i++) {
    await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  }
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false, lockoutTimeRemaining: expect.any(Number) });
  expect(Keychain.getGenericPassword).toHaveBeenCalledTimes(5);
});

test('a valid legacy PIN is upgraded only after Keychain read-back', async () => {
  store.set(fallback, JSON.stringify(record));
  native.verifyManagedPinVerifier.mockResolvedValue(true);
  jest.mocked(Keychain.getGenericPassword).mockResolvedValueOnce(false)
    .mockResolvedValueOnce(credential(JSON.stringify({ version: 3, ...record })));
  jest.mocked(Keychain.setGenericPassword).mockResolvedValue({ service: 'pin', storage: 'fixture' } as Awaited<ReturnType<typeof Keychain.setGenericPassword>>);
  await expect(verifySecurePin('9876')).resolves.toEqual({ success: true });
  expect(native.verifyManagedPinVerifier).toHaveBeenCalledWith('9876', record.salt, record.hash, true);
  expect(store.has(fallback)).toBe(false);
  expect(native.clearAdbPinHash).toHaveBeenCalledTimes(1);
});

test('failed migration keeps the legacy record and denies access', async () => {
  store.set(fallback, JSON.stringify(record));
  native.verifyManagedPinVerifier.mockResolvedValue(true);
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  expect(store.has(fallback)).toBe(true);
  expect(native.clearAdbPinHash).not.toHaveBeenCalled();
});

test('managed PIN creation never writes an AsyncStorage verifier', async () => {
  await expect(saveSecurePin('9876')).resolves.toBe(false);
  expect(store.has(fallback)).toBe(false);
});
