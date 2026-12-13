import {isAnnouncementKey, normalizeAnnouncementKey, readAnnouncementQr} from '../src/utils/hoerweltPairing';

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
