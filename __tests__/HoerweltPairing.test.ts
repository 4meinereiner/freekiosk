import {isAnnouncementKey, normalizeAnnouncementKey, prepareAnnouncementCamera, readAnnouncementQr} from '../src/utils/hoerweltPairing';

const prefix = 'freekiosk/hoerwelt-0123456789abcdef_hw03';
const key = '0a'.repeat(32);
const qr = JSON.stringify({kind: 'hoerwelt-announcement-v1', prefix, key});

test('manual paste normalizes whitespace and case without hiding malformed input', () => {
  expect(normalizeAnnouncementKey(`  ${'0A'.repeat(31)}\n 0A\t`)).toBe(key);
  expect(isAnnouncementKey(key)).toBe(true);
  expect(isAnnouncementKey(key.slice(1))).toBe(false);
  expect(isAnnouncementKey(normalizeAnnouncementKey(`${key}!`))).toBe(false);
});

test('announcement QR accepts only a valid key for the current device', () => {
  expect(readAnnouncementQr(qr, prefix)).toBe(key);
  expect(() => readAnnouncementQr(qr, 'other/device')).toThrow('device');
  expect(() => readAnnouncementQr('https://example.com/', prefix)).toThrow('invalid');
  expect(() => readAnnouncementQr(qr.replace(key, key.slice(1)), prefix)).toThrow('invalid');
});

test('uses the existing camera permission in kiosk without opening Android permission UI', async () => {
  const checkLockTask = jest.fn(async () => true);
  const request = jest.fn(async () => 'granted');
  await expect(prepareAnnouncementCamera(() => 'granted', checkLockTask, request, () => true))
    .resolves.toBe('granted');
  expect(checkLockTask).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

test('blocks the Android permission dialog while kiosk is locked or when parent access expires', async () => {
  const request = jest.fn(async () => 'granted');
  await expect(prepareAnnouncementCamera(() => 'denied', async () => true, request, () => true))
    .resolves.toBe('locked');
  const authorized = jest.fn().mockReturnValueOnce(true).mockReturnValue(false);
  await expect(prepareAnnouncementCamera(() => 'denied', async () => false, request, authorized))
    .resolves.toBe('cancelled');
  expect(request).not.toHaveBeenCalled();
});

test.each(['granted', 'denied'] as const)('uses the permission response %s outside LockTask', async result => {
  const request = jest.fn(async () => result);
  await expect(prepareAnnouncementCamera(() => 'not-determined', async () => false, request, () => true))
    .resolves.toBe(result);
  expect(request).toHaveBeenCalledTimes(1);
});
