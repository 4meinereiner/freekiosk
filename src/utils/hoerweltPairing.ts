export function normalizeAnnouncementKey(value: string): string {
  return value.replace(/\s/g, '').toLowerCase();
}

export function isAnnouncementKey(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(value);
}

export function readAnnouncementQr(value: string, expectedPrefix: string): string {
  if (value.length > 2048) throw new Error('invalid');
  let data: {kind?: unknown; prefix?: unknown; key?: unknown} | null;
  try {
    data = JSON.parse(value);
  } catch {
    throw new Error('invalid');
  }
  if (!data || data.kind !== 'hoerwelt-announcement-v1' || typeof data.prefix !== 'string' ||
      typeof data.key !== 'string' || !isAnnouncementKey(data.key)) {
    throw new Error('invalid');
  }
  if (data.prefix !== expectedPrefix) throw new Error('device');
  return data.key;
}

/** A runtime permission activity is a separate foreground window under LockTask. */
export async function prepareAnnouncementCamera(
  getPermission: () => string,
  isKioskLocked: () => Promise<boolean>,
  requestPermission: () => Promise<string>,
  isAuthorized: () => boolean,
): Promise<'granted' | 'locked' | 'denied' | 'cancelled'> {
  if (!isAuthorized()) return 'cancelled';
  if (getPermission() === 'granted') return 'granted';
  if (await isKioskLocked()) return 'locked';
  if (!isAuthorized()) return 'cancelled';
  return await requestPermission() === 'granted' ? 'granted' : 'denied';
}
