import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import { StorageService } from './storage';

const { KioskModule } = NativeModules;

// Constants
const PIN_SERVICE = 'freekiosk_pin';
const API_KEY_SERVICE = 'freekiosk_api_key';
const MQTT_PASSWORD_SERVICE = 'freekiosk_mqtt_password';
const WIFI_PASSWORD_SERVICE_PREFIX = 'freekiosk_wifi_password:';
const BASIC_AUTH_PASSWORD_SERVICE = 'freekiosk_basic_auth_password';
const CLOUD_CREDENTIALS_SERVICE = 'freekiosk_cloud';
const LEGACY_API_KEY = '@kiosk_rest_api_key'; // Legacy AsyncStorage key for migration
const ATTEMPTS_KEY = '@kiosk_pin_attempts';
const LOCKOUT_KEY = '@kiosk_pin_lockout';
// AsyncStorage fallback for the PIN hash+salt, used when the device's Keychain
// (AndroidKeyStore) silently fails to persist — e.g. Rockchip signage firmwares
// (issue #200). Holds the same irreversible PBKDF2 payload, never plaintext.
const PIN_FALLBACK_KEY = '@kiosk_pin_secure_fallback';
const DEFAULT_MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes in milliseconds
const ATTEMPTS_RESET_DURATION = 60 * 60 * 1000; // 1 hour - Reset attempts after 1 hour of no activity

// Crypto constants
const PBKDF2_ITERATIONS = 100000; // 100k iterations (secure)
const SALT_LENGTH = 32; // 32 bytes = 256 bits

interface PinAttempts {
  count: number;
  lastAttempt: number;
  lockoutUntil: number | null;
}

const wifiPasswordService = (ssid: string): string =>
  `${WIFI_PASSWORD_SERVICE_PREFIX}${encodeURIComponent(ssid)}`;

export async function saveSecureWifiPassword(ssid: string, password: string): Promise<boolean> {
  if (!ssid || !password) return false;
  try {
    await Keychain.setGenericPassword(ssid, password, {
      service: wifiPasswordService(ssid),
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
    });
    return true;
  } catch (error) {
    console.error('[SecureStorage] Error saving WiFi password:', error);
    return false;
  }
}

export async function getSecureWifiPassword(ssid: string): Promise<string | null> {
  if (!ssid) return null;
  try {
    const credentials = await Keychain.getGenericPassword({
      service: wifiPasswordService(ssid),
    });
    return credentials ? credentials.password : null;
  } catch (error) {
    console.error('[SecureStorage] Error getting WiFi password:', error);
    return null;
  }
}

export async function clearSecureWifiPassword(ssid: string): Promise<void> {
  if (!ssid) return;
  try {
    await Keychain.resetGenericPassword({
      service: wifiPasswordService(ssid),
    });
  } catch (error) {
    console.error('[SecureStorage] Error clearing WiFi password:', error);
  }
}

/**
 * NOUVELLE IMPLÉMENTATION SÉCURISÉE
 * Utilise PBKDF2 avec 100 000 itérations
 */
async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  try {
    // Check if Web Crypto API is available
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      // Convert PIN to bytes
      const encoder = new TextEncoder();
      const pinBytes = encoder.encode(pin);

      // Import key material
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        pinBytes,
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );

      // Derive bits using PBKDF2
      const derivedBits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: salt,
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256'
        },
        keyMaterial,
        256 // 256 bits output
      );

      // Convert to hex string
      const hashArray = Array.from(new Uint8Array(derivedBits));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

      return hashHex;
    } else {
      // Fallback: Use react-native-keychain's internal crypto
      console.warn('[SecureStorage] Web Crypto API not available, using fallback');
      return await fallbackHashPin(pin, salt);
    }
  } catch (error) {
    console.error('[SecureStorage] Error in hashPin:', error);
    // Use fallback on error
    return await fallbackHashPin(pin, salt);
  }
}

/**
 * Fallback implementation using simple but stronger hashing
 * Still better than the original but not as good as PBKDF2
 */
async function fallbackHashPin(pin: string, salt: Uint8Array): Promise<string> {
  console.warn('[SecureStorage] Using fallback hash (not PBKDF2)');

  // Convert salt to string
  const saltStr = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');

  // Use multiple rounds of SHA-like hashing
  let hash = pin + saltStr;

  // More iterations than before (10000 instead of 1000)
  for (let i = 0; i < 10000; i++) {
    let h = 0;
    for (let j = 0; j < hash.length; j++) {
      const char = hash.charCodeAt(j);
      h = ((h << 5) - h) + char;
      h = h & h;
    }
    // Add iteration counter and mix better
    hash = h.toString(36) + i.toString(36) + hash.substring(0, 20);
  }

  return hash;
}

/**
 * NOUVELLE IMPLÉMENTATION SÉCURISÉE
 * Generate a cryptographically secure random salt
 */
function generateSalt(): Uint8Array {
  const array = new Uint8Array(SALT_LENGTH);

  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    // Use secure random (Web Crypto API)
    crypto.getRandomValues(array);
  } else {
    // Fallback: Use Math.random() but warn
    console.warn('[SecureStorage] crypto.getRandomValues not available, using Math.random (INSECURE)');
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }

  return array;
}

/**
 * Convert Uint8Array to hex string for storage
 */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Convert hex string to Uint8Array
 */
function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

// ── Keychain fallback (devices with a broken/absent AndroidKeyStore, #200) ──
// These persist the SAME PBKDF2 hash+salt as the Keychain (never the plaintext
// PIN) in AsyncStorage, which does survive restarts on the affected firmwares.

async function savePinFallback(payload: string): Promise<void> {
  await AsyncStorage.setItem(PIN_FALLBACK_KEY, payload);
  if (await AsyncStorage.getItem(PIN_FALLBACK_KEY) !== payload) {
    throw new Error('PIN fallback could not be verified');
  }
}

async function getPinFallback(): Promise<{ hash: string; salt: string } | null> {
  try {
    const raw = await AsyncStorage.getItem(PIN_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.hash === 'string' && typeof parsed.salt === 'string') {
      return parsed;
    }
    return null;
  } catch (e) {
    console.error('[SecureStorage] Error reading PIN fallback:', e);
    return null;
  }
}

async function clearPinFallback(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PIN_FALLBACK_KEY);
  } catch (e) {
    console.error('[SecureStorage] Error clearing PIN fallback:', e);
  }
}

// Android managed builds fail closed if the native bridge is unavailable.
const isManagedPin = () =>
  Platform.OS === 'android' && KioskModule?.HOERWELT_MANAGED_BUILD !== false;
const LEGACY_PIN_KEY = '@kiosk_pin';
const SHA256_HEX = /^[a-f0-9]{64}$/;
let managedVerificationInProgress = false;
let managedSetupInProgress = false;
let managedPinWriteInProgress = false;

// Older releases save these when the PIN or parent configuration has already been set.
const PRIOR_CONFIGURATION_KEYS = [
  '@kiosk_pin_mode', '@kiosk_pin_max_attempts', '@kiosk_display_mode', '@kiosk_enabled',
  '@kiosk_url', '@kiosk_managed_apps', '@kiosk_mqtt_broker_url',
];

export type ParentPinState = 'configured' | 'fresh' | 'unavailable';

export async function getParentPinState(): Promise<ParentPinState> {
  if (!isManagedPin()) return 'configured';
  try {
    const credential = await Keychain.getGenericPassword({ service: PIN_SERVICE });
    const payload = credential ? credential.password : await AsyncStorage.getItem(PIN_FALLBACK_KEY);
    if (payload !== null) {
      const { version, salt, hash } = JSON.parse(payload);
      const validHash = typeof hash === 'string' && (version === undefined
        ? SHA256_HEX.test(hash) || /^[a-z0-9-]{24,30}$/.test(hash)
        : version === 3 && !!credential && SHA256_HEX.test(hash));
      return typeof salt === 'string' && SHA256_HEX.test(salt) && validHash ? 'configured' : 'unavailable';
    }
    const legacy = await AsyncStorage.getItem(LEGACY_PIN_KEY);
    if (legacy && legacy !== '1234') return 'configured';
    if (legacy !== null || await KioskModule.hasManagedPinHistory()) return 'unavailable';
    const config = await AsyncStorage.multiGet(PRIOR_CONFIGURATION_KEYS);
    return config.some(([, value]) => value !== null) ? 'unavailable' : 'fresh';
  } catch {
    return 'unavailable';
  }
}

const androidConfirmationFailures = [
  'busy', 'not_managed_build', 'android_unsupported', 'activity_unavailable', 'provisioning_required',
  'kiosk_active', 'device_credential_required', 'activity_not_resumed', 'window_not_focused',
  'window_unavailable', 'keyboard_visible', 'window_unstable', 'prompt_start_failed',
  'confirmation_cancelled', 'confirmation_locked_out', 'confirmation_timeout',
  'platform_confirmation_failed', 'unexpected_authentication_type', 'setup_cancelled',
] as const;

type PinSetupResult = typeof androidConfirmationFailures[number] | 'saved' | 'invalid_format' |
  'pin_mismatch' | 'pin_disallowed' | 'not_fresh' | 'storage_unavailable' | 'pin_write_failed' |
  'bridge_unavailable';

export function validateNewParentPin(pin: string): 'invalid_format' | 'pin_disallowed' | null {
  if (!/^[0-9]{6}$/.test(pin)) return 'invalid_format';
  return pin === '123456' ? 'pin_disallowed' : null;
}

export async function setUpParentPin(pin: string, repeatedPin: string,
                                    isActive: () => boolean,
                                    recovery = false): Promise<PinSetupResult> {
  const result = (status: PinSetupResult): PinSetupResult => {
    console.info('[HoerweltPinSetup] result=' + status);
    return status;
  };
  const validation = validateNewParentPin(pin);
  if (validation) return result(validation);
  if (!/^[0-9]{6}$/.test(repeatedPin)) return result('invalid_format');
  if (pin !== repeatedPin) return result('pin_mismatch');
  if (managedSetupInProgress || managedVerificationInProgress || managedPinWriteInProgress) return result('busy');
  if (!isManagedPin() || (recovery ? !KioskModule?.confirmManagedPinRecovery : !KioskModule?.confirmManagedPinSetup)) {
    return result('bridge_unavailable');
  }
  managedSetupInProgress = true;
  try {
    if (!recovery) {
      const before = await getParentPinState();
      if (before !== 'fresh') return result(before === 'unavailable' ? 'storage_unavailable' : 'not_fresh');
    }
    if (!isActive()) return result('setup_cancelled');
    console.info('[HoerweltPinSetup] requesting_android_confirmation');
    let approval: unknown;
    try {
      approval = recovery ? await KioskModule.confirmManagedPinRecovery() : await KioskModule.confirmManagedPinSetup();
    } catch {
      return result('bridge_unavailable');
    }
    if (approval !== 'confirmed') {
      const reason = androidConfirmationFailures.find(code => code === approval);
      return result(reason ?? 'platform_confirmation_failed');
    }
    if (!recovery) {
      const after = await getParentPinState();
      if (after !== 'fresh') return result(after === 'unavailable' ? 'storage_unavailable' : 'not_fresh');
    }
    if (!isActive()) return result('setup_cancelled');
    try {
      await writeManagedPin(pin);
      await clearManagedPinAttempts();
      return result('saved');
    } catch {
      return result('pin_write_failed');
    }
  } finally {
    managedSetupInProgress = false;
  }
}

async function removeManagedPinBackups(): Promise<void> {
  // Only called after a version-3 record has been read back from the Keychain.
  await AsyncStorage.multiRemove([PIN_FALLBACK_KEY, LEGACY_PIN_KEY]);
  await KioskModule.clearAdbPinHash();
}

async function writeManagedPin(pin: string): Promise<void> {
  const { hash, salt } = await KioskModule.createManagedPinVerifier(pin);
  if (!SHA256_HEX.test(hash) || !SHA256_HEX.test(salt)) {
    throw new Error('Invalid native PIN verifier');
  }
  const payload = JSON.stringify({ version: 3, hash, salt });
  const saved = await Keychain.setGenericPassword('pin', payload, {
    service: PIN_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
  });
  const readback = await Keychain.getGenericPassword({ service: PIN_SERVICE });
  if (!saved || !readback || readback.password !== payload) {
    throw new Error('PIN Keychain write could not be verified');
  }
  if (await KioskModule.markManagedPinConfigured() !== true) {
    throw new Error('PIN setup history could not be persisted');
  }
  await removeManagedPinBackups();
}

async function getManagedPinAttempts(now: number): Promise<PinAttempts> {
  const raw = await AsyncStorage.getItem(ATTEMPTS_KEY);
  const empty = { count: 0, lastAttempt: 0, lockoutUntil: null };
  if (raw === null) {
    return empty;
  }

  const attempts: PinAttempts = JSON.parse(raw);
  if (!Number.isSafeInteger(attempts.count) || attempts.count < 0 ||
      !Number.isSafeInteger(attempts.lastAttempt) || attempts.lastAttempt < 0 ||
      !(attempts.lockoutUntil === null ||
        (Number.isSafeInteger(attempts.lockoutUntil) && attempts.lockoutUntil >= attempts.lastAttempt))) {
    throw new Error('Invalid PIN attempts record');
  }

  if (attempts.lockoutUntil !== null) {
    return attempts.lockoutUntil > now ? attempts : empty;
  }
  return now - attempts.lastAttempt > ATTEMPTS_RESET_DURATION ? empty : attempts;
}

type ManagedPinError = 'verification_busy' | 'attempt_storage_error' |
  'credential_storage_error' | 'verification_error' | 'credential_update_error';

type PinVerificationResult = {
  success: boolean;
  attemptsRemaining?: number;
  lockoutTimeRemaining?: number;
  message?: string;
  reason?: ManagedPinError;
};

async function loadManagedPinComparison(pin: string): Promise<{
  current: boolean;
  compare: () => Promise<boolean>;
}> {
  const credentials = await Keychain.getGenericPassword({ service: PIN_SERVICE });
  const payload = credentials ? credentials.password : await AsyncStorage.getItem(PIN_FALLBACK_KEY);
  if (payload === null) {
    const legacyPin = await AsyncStorage.getItem(LEGACY_PIN_KEY);
    if (!legacyPin || legacyPin === '1234') throw new Error('PIN credential missing');
    return { current: false, compare: async () => legacyPin === pin };
  }
  const { version, hash, salt } = JSON.parse(payload);
  if (typeof salt !== 'string' || !SHA256_HEX.test(salt) || typeof hash !== 'string') {
    throw new Error('Invalid PIN record');
  }
  if (version === 3 && credentials && SHA256_HEX.test(hash)) {
    return { current: true, compare: () => KioskModule.verifyManagedPinVerifier(pin, salt, hash, false) };
  }
  if (version === undefined && SHA256_HEX.test(hash)) {
    return { current: false, compare: () => KioskModule.verifyManagedPinVerifier(pin, salt, hash, true) };
  }
  if (version === undefined && /^[a-z0-9-]{24,30}$/.test(hash)) {
    return { current: false, compare: async () => await fallbackHashPin(pin, hexToBytes(salt)) === hash };
  }
  throw new Error('Unknown PIN record');
}

async function persistManagedPinAttempts(attempts: PinAttempts): Promise<void> {
  const value = JSON.stringify(attempts);
  await AsyncStorage.setItem(ATTEMPTS_KEY, value);
  if (await AsyncStorage.getItem(ATTEMPTS_KEY) !== value) {
    throw new Error('PIN attempt write could not be verified');
  }
}

async function clearManagedPinAttempts(): Promise<void> {
  await AsyncStorage.multiRemove([ATTEMPTS_KEY, LOCKOUT_KEY]);
  if (await AsyncStorage.getItem(ATTEMPTS_KEY) !== null) {
    throw new Error('PIN attempt reset could not be verified');
  }
}

async function verifyManagedPin(pin: string): Promise<PinVerificationResult> {
  if (managedVerificationInProgress || managedSetupInProgress || managedPinWriteInProgress) {
    return { success: false, reason: 'verification_busy' };
  }
  managedVerificationInProgress = true;
  let stage: ManagedPinError = 'attempt_storage_error';
  let previous: PinAttempts | undefined;
  try {
    const now = Date.now();
    const attempts = await getManagedPinAttempts(now);
    if (attempts.lockoutUntil !== null) {
      return { success: false, lockoutTimeRemaining: attempts.lockoutUntil - now };
    }

    stage = 'credential_storage_error';
    const { current, compare } = await loadManagedPinComparison(pin);
    stage = 'attempt_storage_error';
    const maxAttempts = await getMaxAttempts();
    const count = attempts.count + 1;
    const attemptAt = Date.now();
    const lockoutUntil = count >= maxAttempts ? attemptAt + LOCKOUT_DURATION : null;
    // Reserve an attempt durably before comparing any submitted PIN.
    await persistManagedPinAttempts({ count, lastAttempt: attemptAt, lockoutUntil });
    previous = attempts;

    stage = 'verification_error';
    const valid = await compare();
    if (typeof valid !== 'boolean') throw new Error('Invalid comparison result');
    if (!valid) {
      return lockoutUntil === null
        ? { success: false, attemptsRemaining: maxAttempts - count }
        : { success: false, lockoutTimeRemaining: Math.max(1, lockoutUntil - Date.now()) };
    }

    stage = 'credential_update_error';
    if (current) {
      await removeManagedPinBackups();
    } else {
      await writeManagedPin(pin);
    }
    stage = 'attempt_storage_error';
    await clearManagedPinAttempts();
    return { success: true };
  } catch {
    // Restore the exact effective attempt state only when there was no mismatch.
    // An interrupted process keeps the durable reservation, including its lockout.
    if (previous) {
      try {
        await persistManagedPinAttempts(previous);
      } catch {
        console.warn('[HoerweltPinLogin] reason=attempt_restore_failed');
        stage = 'attempt_storage_error';
      }
    }
    console.warn('[HoerweltPinLogin] reason=' + stage);
    return { success: false, reason: stage };
  } finally {
    managedVerificationInProgress = false;
  }
}

/**
 * Securely save PIN with PBKDF2 hashing
 */
export async function saveSecurePin(pin: string): Promise<boolean> {
  try {
    if (isManagedPin()) {
      if (managedSetupInProgress || managedVerificationInProgress || managedPinWriteInProgress) return false;
      managedPinWriteInProgress = true;
      try {
        await writeManagedPin(pin);
        await clearManagedPinAttempts();
        return true;
      } finally {
        managedPinWriteInProgress = false;
      }
    }
    const salt = generateSalt();
    const hashedPin = await hashPin(pin, salt);
    const payload = JSON.stringify({ hash: hashedPin, salt: bytesToHex(salt) });

    // Primary store: Android Keystore via react-native-keychain.
    let keychainOk = false;
    try {
      await Keychain.setGenericPassword('pin', payload, {
        service: PIN_SERVICE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
      });
      // Read-back check: some firmwares (e.g. Rockchip RK3568 signage boards,
      // issue #200) report a successful write but never persist a readable
      // value. Trust the Keychain only if we can read the payload straight back.
      const check = await Keychain.getGenericPassword({ service: PIN_SERVICE });
      keychainOk = !!check && check.password === payload;
    } catch (e) {
      console.warn('[SecureStorage] Keychain write/read-back failed:', e);
    }

    if (keychainOk) {
      // Keychain is reliable here → make sure no stale fallback lingers.
      await clearPinFallback();
    } else {
      // Keychain unreliable on this device → persist the irreversible PBKDF2
      // hash+salt (never the plaintext PIN) in AsyncStorage, which does survive
      // restarts on these boards (other settings already persist fine there).
      console.warn('[SecureStorage] Keychain did not persist PIN; using AsyncStorage fallback (issue #200)');
      await savePinFallback(payload);
    }

    // Also save hash for ADB verification (keeps native and RN in sync)
    if (Platform.OS === 'android' && KioskModule?.saveAdbPinHash) {
      try {
        await KioskModule.saveAdbPinHash(pin);
        console.log('[SecureStorage] ADB PIN hash synced');
      } catch (e) {
        console.warn('[SecureStorage] Failed to sync ADB PIN hash:', e);
        // Non-fatal: ADB config just won't work, but app PIN still works
      }
    }

    // Reset attempts when new PIN is set
    await resetPinAttempts();

    return true;
  } catch (error) {
    console.error('[SecureStorage] Error saving PIN:', error);
    return false;
  }
}

/**
 * Verify PIN against stored hash
 * Supports migration from legacy plaintext PIN (v1.0.0-1.0.3) to PBKDF2
 */
export async function verifySecurePin(inputPin: string): Promise<PinVerificationResult> {
  if (isManagedPin()) {
    return verifyManagedPin(inputPin);
  }
  try {
    // Check if locked out
    const lockoutStatus = await checkLockout();
    if (lockoutStatus.isLockedOut) {
      return {
        success: false,
        lockoutTimeRemaining: lockoutStatus.timeRemaining ?? undefined,
        message: `Too many failed attempts. Try again in ${Math.ceil((lockoutStatus.timeRemaining || 0) / 60000)} minutes.`,
      };
    }

    // Only stored credentials can authorize a managed device.
    let keychainReadFailed = false;
    let credentials: Awaited<ReturnType<typeof Keychain.getGenericPassword>> = false;
    try {
      credentials = await Keychain.getGenericPassword({ service: PIN_SERVICE });
    } catch (e) {
      keychainReadFailed = true;
      console.warn('[SecureStorage] Keychain unavailable during PIN verification');
    }

    if (!credentials) {
      // Keychain empty — either genuinely unset, or a broken keystore that
      // never persisted the PIN (issue #200). Try the AsyncStorage fallback
      // (same PBKDF2 hash+salt) BEFORE the legacy/default paths.
      const fallback = await getPinFallback();
      if (fallback) {
        const inputHash = await hashPin(inputPin, hexToBytes(fallback.salt));
        if (inputHash === fallback.hash) {
          await resetPinAttempts();
          return { success: true };
        }
        await recordFailedAttempt();
        const maxAttempts = await getMaxAttempts();
        const attempts = await getPinAttempts();
        if (attempts.count >= maxAttempts) {
          return {
            success: false,
            lockoutTimeRemaining: LOCKOUT_DURATION,
            message: `Too many failed attempts. Locked for 15 minutes.`,
          };
        }
        return {
          success: false,
          attemptsRemaining: maxAttempts - attempts.count,
          message: 'Incorrect PIN',
        };
      }

      // No PIN in Keystore - Check for legacy plaintext PIN in AsyncStorage (v0)
      const legacyPlaintextPin = await checkLegacyPlaintextPin();

      if (legacyPlaintextPin) {
        // Found plaintext PIN from v1.0.0-1.0.3
        if (inputPin === legacyPlaintextPin) {
          // Success - migrate to v2
          if (!(await saveSecurePin(inputPin))) {
            return { success: false, message: 'PIN storage unavailable. Contact the administrator.' };
          }
          await clearLegacyPlaintextPin(); // Remove plaintext only after verified persistence
          await resetPinAttempts();
          return {
            success: true,
            message: 'PIN upgraded from plaintext to secure PBKDF2'
          };
        } else {
          // Failed plaintext verification
          await recordFailedAttempt();
          const maxAttempts = await getMaxAttempts();
          const attempts = await getPinAttempts();

          if (attempts.count >= maxAttempts) {
            return {
              success: false,
              lockoutTimeRemaining: LOCKOUT_DURATION,
              message: `Too many failed attempts. Locked for 15 minutes.`,
            };
          }

          return {
            success: false,
            attemptsRemaining: maxAttempts - attempts.count,
            message: 'Incorrect PIN',
          };
        }
      }

      if (keychainReadFailed) {
        return { success: false, message: 'PIN storage unavailable. Contact the administrator.' };
      }

      // Unmanaged installations retain the existing initial setup behavior.
      if (inputPin === '1234') {
        await resetPinAttempts();
        return { success: true };
      } else {
        await recordFailedAttempt();
        const maxAttempts = await getMaxAttempts();
        const attempts = await getPinAttempts();
        return {
          success: false,
          attemptsRemaining: maxAttempts - attempts.count,
          message: 'Incorrect PIN',
        };
      }
    }

    // Has PIN in Keystore - Verify with PBKDF2 (v2)
    const pinData = JSON.parse(credentials.password);
    const { hash: storedHash, salt: saltHex } = pinData;
    const salt = hexToBytes(saltHex);
    const inputHash = await hashPin(inputPin, salt);

    if (inputHash === storedHash) {
      // Success - reset attempts
      await resetPinAttempts();
      return { success: true };
    } else {
      // Failed - record attempt
      await recordFailedAttempt();
      const maxAttempts = await getMaxAttempts();
      const attempts = await getPinAttempts();

      if (attempts.count >= maxAttempts) {
        return {
          success: false,
          lockoutTimeRemaining: LOCKOUT_DURATION,
          message: `Too many failed attempts. Locked for 15 minutes.`,
        };
      }

      return {
        success: false,
        attemptsRemaining: maxAttempts - attempts.count,
        message: 'Incorrect PIN',
      };
    }
  } catch (error) {
    console.error('[SecureStorage] Error verifying PIN:', error);
    return {
      success: false,
      message: 'Error verifying PIN',
    };
  }
}

/**
 * Get current PIN attempts data
 */
async function getPinAttempts(): Promise<PinAttempts> {
  try {
    const data = await AsyncStorage.getItem(ATTEMPTS_KEY);
    if (data) {
      const attempts: PinAttempts = JSON.parse(data);
      const now = Date.now();
      
      // Reset attempts if more than 1 hour has passed since last attempt
      if (attempts.lastAttempt > 0 && (now - attempts.lastAttempt) > ATTEMPTS_RESET_DURATION) {
        // Reset and persist to storage
        const resetAttempts: PinAttempts = {
          count: 0,
          lastAttempt: 0,
          lockoutUntil: null,
        };
        await AsyncStorage.setItem(ATTEMPTS_KEY, JSON.stringify(resetAttempts));
        return resetAttempts;
      }
      
      return attempts;
    }
  } catch (error) {
    console.error('[SecureStorage] Error reading attempts:', error);
  }

  return {
    count: 0,
    lastAttempt: 0,
    lockoutUntil: null,
  };
}

/**
 * Get max attempts from settings
 */
async function getMaxAttempts(): Promise<number> {
  try {
    const maxAttempts = await StorageService.getPinMaxAttempts();
    return Number.isSafeInteger(maxAttempts) ? Math.max(1, Math.min(100, maxAttempts)) : DEFAULT_MAX_ATTEMPTS;
  } catch (error) {
    console.error('[SecureStorage] Error getting max attempts:', error);
    return DEFAULT_MAX_ATTEMPTS;
  }
}

/**
 * Record a failed PIN attempt
 */
async function recordFailedAttempt(): Promise<void> {
  try {
    const maxAttempts = await getMaxAttempts();
    const attempts = await getPinAttempts();
    const now = Date.now();

    attempts.count += 1;
    attempts.lastAttempt = now;

    // If max attempts reached, set lockout
    if (attempts.count >= maxAttempts) {
      attempts.lockoutUntil = now + LOCKOUT_DURATION;
      console.warn(`[SecureStorage] Max attempts (${maxAttempts}) reached - locking for 15 minutes`);
    }

    await AsyncStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
  } catch (error) {
    console.error('[SecureStorage] Error recording attempt:', error);
  }
}

/**
 * Reset PIN attempts counter
 */
async function resetPinAttempts(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([ATTEMPTS_KEY, LOCKOUT_KEY]);
  } catch (error) {
    console.error('[SecureStorage] Error resetting attempts:', error);
  }
}

/**
 * Check if currently locked out
 */
async function checkLockout(): Promise<{
  isLockedOut: boolean;
  timeRemaining: number | null;
}> {
  try {
    const attempts = await getPinAttempts();

    if (!attempts.lockoutUntil) {
      return { isLockedOut: false, timeRemaining: null };
    }

    const now = Date.now();
    const timeRemaining = attempts.lockoutUntil - now;

    if (timeRemaining > 0) {
      return { isLockedOut: true, timeRemaining };
    } else {
      // Lockout expired - reset
      await resetPinAttempts();
      return { isLockedOut: false, timeRemaining: null };
    }
  } catch (error) {
    console.error('[SecureStorage] Error checking lockout:', error);
    return { isLockedOut: false, timeRemaining: null };
  }
}

/**
 * Get lockout status for UI display
 */
export async function getLockoutStatus(): Promise<{
  isLockedOut: boolean;
  timeRemaining: number | null;
  attemptsRemaining: number;
}> {
  const maxAttempts = await getMaxAttempts();
  if (isManagedPin()) {
    try {
      const now = Date.now();
      const attempts = await getManagedPinAttempts(now);
      return {
        isLockedOut: attempts.lockoutUntil !== null,
        timeRemaining: attempts.lockoutUntil === null ? null : attempts.lockoutUntil - now,
        attemptsRemaining: Math.max(0, maxAttempts - attempts.count),
      };
    } catch {
      return { isLockedOut: false, timeRemaining: null, attemptsRemaining: 0 };
    }
  }
  const lockout = await checkLockout();
  const attempts = await getPinAttempts();

  return {
    isLockedOut: lockout.isLockedOut,
    timeRemaining: lockout.timeRemaining,
    attemptsRemaining: Math.max(0, maxAttempts - attempts.count),
  };
}

/**
 * Check if PIN exists (for migration from old system)
 * Returns true if there's a PIN in Keychain OR a legacy PIN in AsyncStorage
 */
export async function hasSecurePin(): Promise<boolean> {
  if (isManagedPin()) return await getParentPinState() === 'configured';
  try {
    // Check Keychain first (may throw on a broken keystore — treat as absent)
    try {
      const credentials = await Keychain.getGenericPassword({ service: PIN_SERVICE });
      if (credentials) {
        return true;
      }
    } catch (e) {
      console.warn('[SecureStorage] Keychain read failed in hasSecurePin:', e);
    }

    // AsyncStorage fallback (set when the keystore is unreliable — issue #200)
    if (await getPinFallback()) {
      return true;
    }

    // Check for legacy plaintext PIN in AsyncStorage
    const legacyPin = await checkLegacyPlaintextPin();
    return !!legacyPin;
  } catch (error) {
    return false;
  }
}

/**
 * Migrate old plaintext PIN to secure storage
 */
export async function migrateOldPin(oldPin: string | null): Promise<void> {
  try {
    if (oldPin && oldPin !== '1234') {
      await saveSecurePin(oldPin);
    }
  } catch (error) {
    console.error('[SecureStorage] Error migrating PIN:', error);
  }
}

/**
 * Clear all PIN data (for reset)
 */
export async function clearSecurePin(): Promise<void> {
  if (isManagedPin()) return;
  try {
    await Keychain.resetGenericPassword({ service: PIN_SERVICE });
    await resetPinAttempts();
    await clearLegacyPlaintextPin(); // Also clear any plaintext PIN
    await clearPinFallback(); // And the AsyncStorage fallback (issue #200)
    
    // Also clear ADB PIN hash
    if (Platform.OS === 'android' && KioskModule?.clearAdbPinHash) {
      try {
        await KioskModule.clearAdbPinHash();
        console.log('[SecureStorage] ADB PIN hash cleared');
      } catch (e) {
        console.warn('[SecureStorage] Failed to clear ADB PIN hash:', e);
      }
    }
  } catch (error) {
    console.error('[SecureStorage] Error clearing PIN:', error);
  }
}

/**
 * Check for legacy plaintext PIN in AsyncStorage (v1.0.0-1.0.3)
 */
async function checkLegacyPlaintextPin(): Promise<string | null> {
  try {
    // Check old storage key used in v1.0.0-1.0.3
    const plaintextPin = await AsyncStorage.getItem('@kiosk_pin');
    if (plaintextPin && plaintextPin !== '' && plaintextPin !== '1234') {
      return plaintextPin;
    }
    return null;
  } catch (error) {
    console.error('[SecureStorage] Error checking legacy PIN:', error);
    return null;
  }
}

/**
 * Clear legacy plaintext PIN from AsyncStorage
 */
async function clearLegacyPlaintextPin(): Promise<void> {
  try {
    await AsyncStorage.removeItem('@kiosk_pin');
  } catch (error) {
    console.error('[SecureStorage] Error clearing legacy PIN:', error);
  }
}

// ============================================
// REST API KEY SECURE STORAGE
// ============================================

/**
 * Save REST API key securely in Keychain
 * Migrates from AsyncStorage if exists (backward compatibility)
 */
export async function saveSecureApiKey(apiKey: string): Promise<boolean> {
  try {
    if (!apiKey || apiKey.trim() === '') {
      // Empty key - remove from both storages
      await clearSecureApiKey();
      return true;
    }

    // Store in Keychain
    await Keychain.setGenericPassword(
      'api_key',
      apiKey,
      {
        service: API_KEY_SERVICE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
      }
    );

    // Clear legacy storage if exists (migration cleanup)
    await clearLegacyApiKey();

    console.log('[SecureStorage] API key saved to Keychain');
    return true;
  } catch (error) {
    console.error('[SecureStorage] Error saving API key:', error);
    return false;
  }
}

/**
 * Get REST API key from secure storage
 * Supports migration from legacy AsyncStorage (backward compatibility)
 */
/**
 * The outcome of reading a secret, with the one distinction that matters for security:
 * a secret that is not set is not the same thing as a secret we could not read.
 *
 * Both used to come back as an empty string. On a device whose Keystore HAL is broken
 * (issue #258) every Keychain call throws, the REST API key read as "", and
 * KioskHttpServer skips its auth check entirely when no key is set: the server then
 * served every endpoint unauthenticated on the LAN, for a configuration whose owner had
 * deliberately set a key. Nothing said so. Telling the two apart lets the caller fail
 * closed on a read failure while leaving a deliberately keyless setup alone.
 */
export type SecureRead = { value: string; readFailed: boolean };

export async function readSecureApiKey(): Promise<SecureRead> {
  try {
    // First, try to get from Keychain
    const credentials = await Keychain.getGenericPassword({ service: API_KEY_SERVICE });

    if (credentials && credentials.password) {
      return { value: credentials.password, readFailed: false };
    }

    // If not in Keychain, check legacy AsyncStorage (migration)
    const legacyKey = await checkLegacyApiKey();
    if (legacyKey) {
      console.log('[SecureStorage] Migrating API key from AsyncStorage to Keychain');
      // Migrate to Keychain
      await saveSecureApiKey(legacyKey);
      // Return the migrated key
      return { value: legacyKey, readFailed: false };
    }

    // No key found anywhere
    return { value: '', readFailed: false };
  } catch (error) {
    console.error('[SecureStorage] Error getting API key:', error);
    return { value: '', readFailed: true };
  }
}

export async function getSecureApiKey(): Promise<string> {
  return (await readSecureApiKey()).value;
}

/**
 * Clear REST API key from secure storage
 */
export async function clearSecureApiKey(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: API_KEY_SERVICE });
    await clearLegacyApiKey();
    console.log('[SecureStorage] API key cleared');
  } catch (error) {
    console.error('[SecureStorage] Error clearing API key:', error);
  }
}

/**
 * Check for legacy API key in AsyncStorage
 */
async function checkLegacyApiKey(): Promise<string | null> {
  try {
    const legacyKey = await AsyncStorage.getItem(LEGACY_API_KEY);
    if (legacyKey && legacyKey !== '') {
      return legacyKey;
    }
    return null;
  } catch (error) {
    console.error('[SecureStorage] Error checking legacy API key:', error);
    return null;
  }
}

/**
 * Clear legacy API key from AsyncStorage
 */
async function clearLegacyApiKey(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LEGACY_API_KEY);
  } catch (error) {
    console.error('[SecureStorage] Error clearing legacy API key:', error);
  }
}

// ============================================
// MQTT PASSWORD SECURE STORAGE
// ============================================

/**
 * Save MQTT password securely in Keychain
 */
export async function saveSecureMqttPassword(password: string): Promise<boolean> {
  try {
    if (!password || password.trim() === '') {
      await clearSecureMqttPassword();
      return true;
    }

    await Keychain.setGenericPassword(
      'mqtt_password',
      password,
      {
        service: MQTT_PASSWORD_SERVICE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
      }
    );

    console.log('[SecureStorage] MQTT password saved to Keychain');
    return true;
  } catch (error) {
    console.error('[SecureStorage] Error saving MQTT password:', error);
    return false;
  }
}

/**
 * Get MQTT password from secure storage
 */
export async function getSecureMqttPassword(): Promise<string> {
  try {
    const credentials = await Keychain.getGenericPassword({ service: MQTT_PASSWORD_SERVICE });

    if (credentials && credentials.password) {
      return credentials.password;
    }

    return '';
  } catch (error) {
    console.error('[SecureStorage] Error getting MQTT password:', error);
    return '';
  }
}

/**
 * Clear MQTT password from secure storage
 */
export async function clearSecureMqttPassword(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: MQTT_PASSWORD_SERVICE });
    console.log('[SecureStorage] MQTT password cleared');
  } catch (error) {
    console.error('[SecureStorage] Error clearing MQTT password:', error);
  }
}

// ============================================
// HTTP Basic Auth Password
// ============================================

export async function saveSecureBasicAuthPassword(password: string): Promise<boolean> {
  try {
    if (!password || password.trim() === '') {
      await clearSecureBasicAuthPassword();
      return true;
    }
    await Keychain.setGenericPassword('basic_auth_password', password, {
      service: BASIC_AUTH_PASSWORD_SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
    });
    return true;
  } catch (error) {
    console.error('[SecureStorage] Error saving basic auth password:', error);
    return false;
  }
}

export async function getSecureBasicAuthPassword(): Promise<string> {
  try {
    const credentials = await Keychain.getGenericPassword({ service: BASIC_AUTH_PASSWORD_SERVICE });
    return credentials ? credentials.password : '';
  } catch (error) {
    console.error('[SecureStorage] Error getting basic auth password:', error);
    return '';
  }
}

export async function clearSecureBasicAuthPassword(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: BASIC_AUTH_PASSWORD_SERVICE });
  } catch (error) {
    console.error('[SecureStorage] Error clearing basic auth password:', error);
  }
}

// ============================================
// CLOUD CREDENTIALS
// ============================================

export interface CloudCredentials {
  deviceId: string;
  apiKey: string;
  cloudUrl: string;
  organizationName: string;
}

export async function saveCloudCredentials(creds: CloudCredentials): Promise<void> {
  try {
    await Keychain.setGenericPassword(
      'cloud',
      JSON.stringify(creds),
      { service: CLOUD_CREDENTIALS_SERVICE, accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED },
    );
  } catch (error) {
    console.error('[SecureStorage] Error saving cloud credentials:', error);
  }
}

export async function getCloudCredentials(): Promise<CloudCredentials | null> {
  try {
    const creds = await Keychain.getGenericPassword({ service: CLOUD_CREDENTIALS_SERVICE });
    if (!creds) return null;
    return JSON.parse(creds.password) as CloudCredentials;
  } catch (error) {
    console.error('[SecureStorage] Error getting cloud credentials:', error);
    return null;
  }
}

export async function clearCloudCredentials(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: CLOUD_CREDENTIALS_SERVICE });
  } catch (error) {
    console.error('[SecureStorage] Error clearing cloud credentials:', error);
  }
}

// ============================================
// SENSITIVE CONFIG EXPORT / IMPORT
// ============================================

export interface SensitiveConfig {
  pin?: string | null;
  mqttPassword?: string;
  restApiKey?: string;
  httpBasicAuthPassword?: string;
}

export async function exportSensitiveConfig(): Promise<SensitiveConfig> {
  const [mqttPassword, restApiKey, httpBasicAuthPassword] = await Promise.all([
    getSecureMqttPassword(),
    getSecureApiKey(),
    getSecureBasicAuthPassword(),
  ]);
  return {
    pin: null, // Never exported — PIN is one-way (cloud → device only)
    mqttPassword,
    restApiKey,
    httpBasicAuthPassword,
  };
}

export async function importSensitiveConfig(sensitive: SensitiveConfig): Promise<void> {
  const tasks: Promise<unknown>[] = [];

  if (sensitive.pin && sensitive.pin.length > 0) {
    tasks.push(saveSecurePin(sensitive.pin));
  }
  if (sensitive.mqttPassword !== undefined) {
    tasks.push(saveSecureMqttPassword(sensitive.mqttPassword));
  }
  if (sensitive.restApiKey !== undefined) {
    tasks.push(saveSecureApiKey(sensitive.restApiKey));
  }
  if (sensitive.httpBasicAuthPassword !== undefined) {
    tasks.push(saveSecureBasicAuthPassword(sensitive.httpBasicAuthPassword));
  }

  await Promise.all(tasks);
}
