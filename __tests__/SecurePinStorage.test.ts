import { pbkdf2Sync, randomBytes } from 'node:crypto';
import * as Keychain from 'react-native-keychain';
import { NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getParentPinState, saveSecurePin, setUpParentPin, verifySecurePin } from '../src/utils/secureStorage';

jest.mock('react-native', () => ({ Platform: { OS: 'android' }, NativeModules: {
  KioskModule: {
    HOERWELT_MANAGED_BUILD: true, createManagedPinVerifier: jest.fn(),
    verifyManagedPinVerifier: jest.fn(), clearAdbPinHash: jest.fn(),
    hasManagedPinHistory: jest.fn(), markManagedPinConfigured: jest.fn(), confirmManagedPinSetup: jest.fn(),
    confirmManagedPinRecovery: jest.fn(),
  },
} }));
jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(), setGenericPassword: jest.fn(), ACCESSIBLE: { WHEN_UNLOCKED: 'fixture' },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(), setItem: jest.fn(), multiGet: jest.fn(), multiRemove: jest.fn(),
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
  jest.mocked(AsyncStorage.multiGet).mockImplementation(async keys => keys.map(key => [key, store.get(key) ?? null]));
  jest.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => { store.set(key, value); });
  jest.mocked(AsyncStorage.multiRemove).mockImplementation(async keys => keys.forEach(key => store.delete(key)));
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(false);
  jest.mocked(Keychain.setGenericPassword).mockResolvedValue(false);
  native.createManagedPinVerifier.mockResolvedValue(record);
  native.verifyManagedPinVerifier.mockResolvedValue(false);
  native.clearAdbPinHash.mockResolvedValue(true);
  native.hasManagedPinHistory.mockResolvedValue(false);
  native.markManagedPinConfigured.mockResolvedValue(true);
  native.confirmManagedPinSetup.mockResolvedValue('confirmation_cancelled');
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

test('unavailable and silently discarded attempt writes block PIN comparison', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential(JSON.stringify({ version: 3, ...record })));
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('write failed')).mockResolvedValueOnce();
  await expect(verifySecurePin('9876')).resolves.toEqual({ success: false, reason: 'attempt_storage_error' });
  await expect(verifySecurePin('9876')).resolves.toEqual({ success: false, reason: 'attempt_storage_error' });
  expect(native.verifyManagedPinVerifier).not.toHaveBeenCalled();
});

test('a corrupt attempt counter does not provide a fresh attempt', async () => {
  store.set(attempts, '{"count":-1}');
  await expect(verifySecurePin('9876')).resolves.toMatchObject({ success: false });
  expect(Keychain.getGenericPassword).not.toHaveBeenCalled();
});

test('five failures lock subsequent verification', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential(JSON.stringify({ version: 3, ...record })));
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

const stillActive = () => true;
const newPin = '586403';

test('a fresh device needs positive Android confirmation and a verified PIN write', async () => {
  await expect(getParentPinState()).resolves.toBe('fresh');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('confirmation_cancelled');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();

  native.confirmManagedPinSetup.mockResolvedValueOnce('confirmed');
  jest.mocked(Keychain.setGenericPassword).mockImplementationOnce(async (_username, password) => {
    jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential(password));
    return { service: 'pin', storage: 'fixture' } as Exclude<Awaited<ReturnType<typeof Keychain.setGenericPassword>>, false>;
  });
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('saved');
  expect(native.markManagedPinConfigured).toHaveBeenCalledTimes(1);
  expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
  expect(JSON.parse(jest.mocked(Keychain.setGenericPassword).mock.calls[0][1])).toEqual({ version: 3, ...record });
  await expect(getParentPinState()).resolves.toBe('configured');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('not_fresh');
  expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
});

test.each(['provisioning_required', 'device_credential_required', 'kiosk_active', 'keyboard_visible',
  'window_not_focused', 'activity_not_resumed', 'prompt_start_failed', 'confirmation_timeout',
  'unexpected_authentication_type', 'platform_confirmation_failed'])('blocked Android prerequisite %s prevents setup', async reason => {
  native.confirmManagedPinSetup.mockResolvedValueOnce(reason);
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe(reason);
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('an update keeps the current verifier and denies bootstrap even to a device admin', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential(JSON.stringify({ version: 3, ...record })));
  native.verifyManagedPinVerifier.mockResolvedValue(true);
  native.confirmManagedPinSetup.mockResolvedValue('confirmed');
  await expect(getParentPinState()).resolves.toBe('configured');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('not_fresh');
  await expect(verifySecurePin('9876')).resolves.toEqual({ success: true });
  expect(native.confirmManagedPinSetup).not.toHaveBeenCalled();
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('version 76 four-digit PIN and durable lockout survive update without an Android credential', async () => {
  // Version 76 used the same version-3 Keychain record and native PBKDF2
  // (600,000 iterations), before setup/recovery and the native PIN history existed.
  const oldPin = '7482';
  const salt = '71'.repeat(32);
  const derive = (pin: string) => pbkdf2Sync(pin, Buffer.from(salt, 'hex'), 600_000, 32, 'sha256').toString('hex');
  const oldCredential = credential(JSON.stringify({version: 3, salt, hash: derive(oldPin)}));
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(oldCredential);
  native.verifyManagedPinVerifier.mockImplementation(async (pin: string, storedSalt: string, hash: string, legacy: boolean) =>
    !legacy && storedSalt === salt && derive(pin) === hash);
  native.confirmManagedPinRecovery.mockResolvedValueOnce('device_credential_required');
  store.set('@kiosk_enabled', 'true');
  store.set('@kiosk_mqtt_broker_url', 'mqtts://fixture.invalid');
  const time = Date.now();
  store.set(attempts, JSON.stringify({count: 5, lastAttempt: time, lockoutUntil: time + 60_000}));

  await expect(getParentPinState()).resolves.toBe('configured');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('not_fresh');
  await expect(verifySecurePin(oldPin)).resolves.toMatchObject({success: false, lockoutTimeRemaining: expect.any(Number)});
  const locked = store.get(attempts);
  await expect(setUpParentPin(newPin, newPin, stillActive, true)).resolves.toBe('device_credential_required');
  expect(store.get(attempts)).toBe(locked);
  expect(native.verifyManagedPinVerifier).not.toHaveBeenCalled();

  // Simulate the old, persisted lockout elapsing without altering the verifier.
  store.set(attempts, JSON.stringify({count: 5, lastAttempt: time - 120_000, lockoutUntil: time - 60_000}));
  await expect(verifySecurePin(oldPin)).resolves.toEqual({success: true});
  expect(native.confirmManagedPinSetup).not.toHaveBeenCalled();
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  expect(store.get('@kiosk_enabled')).toBe('true');
  expect(store.get('@kiosk_mqtt_broker_url')).toBe('mqtts://fixture.invalid');
});

test.each(['keychain_failure', 'broken_record', 'prior_pin', 'prior_configuration', 'native_history'])(
  '%s is a storage problem, never a fresh setup', async situation => {
    if (situation === 'keychain_failure') jest.mocked(Keychain.getGenericPassword).mockRejectedValue(new Error('keystore'));
    if (situation === 'broken_record') jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential('{'));
    if (situation === 'prior_pin') store.set('@kiosk_pin', '');
    if (situation === 'prior_configuration') store.set('@kiosk_managed_apps', '[]');
    if (situation === 'native_history') native.hasManagedPinHistory.mockResolvedValue(true);
    await expect(getParentPinState()).resolves.toBe('unavailable');
    await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('storage_unavailable');
    expect(native.confirmManagedPinSetup).not.toHaveBeenCalled();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  },
);

test('a verified legacy PIN offers login rather than fresh setup', async () => {
  store.set(fallback, JSON.stringify(record));
  await expect(getParentPinState()).resolves.toBe('configured');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('not_fresh');
  expect(native.confirmManagedPinSetup).not.toHaveBeenCalled();
});

test('setup checks again after Android confirmation and blocks concurrent submissions', async () => {
  native.confirmManagedPinSetup.mockImplementationOnce(async () => {
    await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('busy');
    store.set('@kiosk_pin_mode', 'numeric');
    return 'confirmed';
  });
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('storage_unavailable');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('a confirmation that returns after leaving the screen does not save', async () => {
  let active = true;
  native.confirmManagedPinSetup.mockImplementationOnce(async () => {
    active = false;
    return 'confirmed';
  });
  await expect(setUpParentPin(newPin, newPin, () => active)).resolves.toBe('setup_cancelled');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('a failed Keychain write grants no access and records no successful setup', async () => {
  native.confirmManagedPinSetup.mockResolvedValueOnce('confirmed');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('pin_write_failed');
  expect(native.markManagedPinConfigured).not.toHaveBeenCalled();
});

test.each([
  ['12345', '12345', 'invalid_format'],
  ['586403', '586404', 'pin_mismatch'],
  ['123456', '123456', 'pin_disallowed'],
])('invalid input is distinguished before requesting Android confirmation (%#)', async (pin, repeat, reason) => {
  await expect(setUpParentPin(pin, repeat, stillActive)).resolves.toBe(reason);
  expect(native.confirmManagedPinSetup).not.toHaveBeenCalled();
});

test('a failed Android bridge and unknown platform result cannot authorize setup', async () => {
  native.confirmManagedPinSetup.mockRejectedValueOnce(new Error('bridge')).mockResolvedValueOnce('unexpected');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('bridge_unavailable');
  await expect(setUpParentPin(newPin, newPin, stillActive)).resolves.toBe('platform_confirmation_failed');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('technical Keychain failures keep the remaining attempts and never report a mismatch', async () => {
  const prior = JSON.stringify({ count: 4, lastAttempt: Date.now(), lockoutUntil: null });
  store.set(attempts, prior);
  jest.mocked(Keychain.getGenericPassword).mockRejectedValue(new Error('test storage failure'));
  for (let index = 0; index < 5; index++) {
    await expect(verifySecurePin('058642')).resolves.toEqual({ success: false, reason: 'credential_storage_error' });
  }
  expect(store.get(attempts)).toBe(prior);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(native.verifyManagedPinVerifier).not.toHaveBeenCalled();
});

test('a comparison error restores the prior state, and a genuine fifth mismatch still locks', async () => {
  const prior = JSON.stringify({ count: 4, lastAttempt: Date.now(), lockoutUntil: null });
  store.set(attempts, prior);
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential(JSON.stringify({ version: 3, ...record })));
  native.verifyManagedPinVerifier.mockRejectedValueOnce(new Error('test compare failure'));
  await expect(verifySecurePin('058642')).resolves.toEqual({ success: false, reason: 'verification_error' });
  expect(store.get(attempts)).toBe(prior);
  await expect(verifySecurePin('658245')).resolves.toMatchObject({ success: false, lockoutTimeRemaining: expect.any(Number) });
  await expect(verifySecurePin('058642')).resolves.toMatchObject({ success: false, lockoutTimeRemaining: expect.any(Number) });
  expect(native.verifyManagedPinVerifier).toHaveBeenCalledTimes(2);
});

test('a failed rollback keeps the durable lockout and still reports a technical error', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(credential(JSON.stringify({ version: 3, ...record })));
  store.set(attempts, JSON.stringify({ count: 4, lastAttempt: Date.now(), lockoutUntil: null }));
  native.verifyManagedPinVerifier.mockRejectedValueOnce(new Error('test compare failure'));
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(async (key, value) => { store.set(key, value); })
    .mockRejectedValueOnce(new Error('test write failure'));
  await expect(verifySecurePin('058642')).resolves.toEqual({ success: false, reason: 'attempt_storage_error' });
  await expect(verifySecurePin('058642')).resolves.toMatchObject({ success: false, lockoutTimeRemaining: expect.any(Number) });
  expect(native.verifyManagedPinVerifier).toHaveBeenCalledTimes(1);
});

test('setup produces a persistent verifier and the same six-digit PIN logs in after the JS module reloads', async () => {
  const pin = '058642';
  const derive = (value: string, salt: string, legacy = false) =>
    pbkdf2Sync(value, Buffer.from(salt, 'hex'), legacy ? 100_000 : 600_000, 32, 'sha256').toString('hex');
  native.createManagedPinVerifier.mockImplementation(async (value: string) => {
    const salt = randomBytes(32).toString('hex');
    return { salt, hash: derive(value, salt) };
  });
  native.verifyManagedPinVerifier.mockImplementation(async (value: string, salt: string, hash: string, legacy: boolean) =>
    derive(value, salt, legacy) === hash);
  native.confirmManagedPinSetup.mockResolvedValueOnce('confirmed');
  const persisted = new Map<string, Awaited<ReturnType<typeof Keychain.getGenericPassword>>>();
  jest.mocked(Keychain.setGenericPassword).mockImplementation(async (_username, password, options) => {
    const service = options?.service ?? '';
    persisted.set(service, credential(password));
    return { service, storage: 'fixture' } as Exclude<Awaited<ReturnType<typeof Keychain.setGenericPassword>>, false>;
  });
  jest.mocked(Keychain.getGenericPassword).mockImplementation(async options => persisted.get(options?.service ?? '') ?? false);

  await expect(setUpParentPin(pin, pin, stillActive)).resolves.toBe('saved');
  await expect(verifySecurePin(pin)).resolves.toEqual({ success: true });
  const stored = Array.from(persisted.values())[0];

  await jest.isolateModulesAsync(async () => {
    const restarted = require('../src/utils/secureStorage') as typeof import('../src/utils/secureStorage');
    await expect(restarted.getParentPinState()).resolves.toBe('configured');
    await expect(restarted.verifySecurePin(pin)).resolves.toEqual({ success: true });
    expect(Array.from(persisted.values())[0]).toEqual(stored);
    const deadline = Date.now() + 900_000;
    store.set(attempts, JSON.stringify({ count: 5, lastAttempt: Date.now(), lockoutUntil: deadline }));
    await expect(restarted.verifySecurePin(pin)).resolves.toMatchObject({ success: false, lockoutTimeRemaining: expect.any(Number) });
    expect(JSON.parse(store.get(attempts)!).lockoutUntil).toBe(deadline);
  });
});

test('recovery replaces a configured PIN only after Android approval and clears its lockout', async () => {
  let saved = credential(JSON.stringify({ version: 3, ...record }));
  jest.mocked(Keychain.getGenericPassword).mockImplementation(async () => saved);
  jest.mocked(Keychain.setGenericPassword).mockImplementation(async (_user, password) => {
    saved = credential(password);
    return { service: 'pin', storage: 'fixture' } as Exclude<Awaited<ReturnType<typeof Keychain.setGenericPassword>>, false>;
  });
  store.set(attempts, JSON.stringify({ count: 5, lastAttempt: Date.now(), lockoutUntil: Date.now() + 60_000 }));
  store.set('@kiosk_mqtt_broker_url', 'mqtts://fixture.invalid');
  native.confirmManagedPinRecovery.mockResolvedValueOnce('confirmation_cancelled');

  await expect(setUpParentPin('042681', '042681', () => true, true)).resolves.toBe('confirmation_cancelled');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  expect(store.has(attempts)).toBe(true);

  native.confirmManagedPinRecovery.mockResolvedValueOnce('confirmed');
  native.createManagedPinVerifier.mockResolvedValueOnce({ ...record, hash: 'c'.repeat(64) });
  await expect(setUpParentPin('042681', '042681', () => true, true)).resolves.toBe('saved');
  expect(native.confirmManagedPinSetup).not.toHaveBeenCalled();
  expect(native.createManagedPinVerifier).toHaveBeenCalledWith('042681');
  expect(store.has(attempts)).toBe(false);
  expect(store.get('@kiosk_mqtt_broker_url')).toBe('mqtts://fixture.invalid');
  native.verifyManagedPinVerifier.mockResolvedValueOnce(true);
  await expect(verifySecurePin('042681')).resolves.toEqual({ success: true });
  expect(native.verifyManagedPinVerifier).toHaveBeenCalledWith('042681', record.salt, 'c'.repeat(64), false);
});

test('a recovery approval that arrives after the PIN screen was left does not write', async () => {
  let active = true;
  native.confirmManagedPinRecovery.mockImplementationOnce(async () => {
    active = false;
    return 'confirmed';
  });
  await expect(setUpParentPin('042681', '042681', () => active, true)).resolves.toBe('setup_cancelled');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});
