import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'roomie_refresh_token';
const DEVICE_ID_KEY = 'roomie_device_id';
const TRUSTED_DEVICES_KEY = 'roomie_trusted_device_tokens';

async function readItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
      return null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeItem(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Storage unavailable; keep session in memory only
  }
}

async function removeItem(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore cleanup errors
  }
}

export async function saveRefreshToken(token: string): Promise<void> {
  await writeItem(REFRESH_TOKEN_KEY, token);
}

export async function loadRefreshToken(): Promise<string | null> {
  return readItem(REFRESH_TOKEN_KEY);
}

export async function clearRefreshToken(): Promise<void> {
  await removeItem(REFRESH_TOKEN_KEY);
}

function generateDeviceId(): string {
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `dev-${Date.now().toString(36)}-${rand()}-${rand()}`;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await readItem(DEVICE_ID_KEY);
  if (existing && existing.length >= 8) return existing;
  const created = generateDeviceId();
  await writeItem(DEVICE_ID_KEY, created);
  return created;
}

export async function saveTrustedDeviceToken(email: string, token: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const raw = await readItem(TRUSTED_DEVICES_KEY);
  let map: Record<string, string> = {};
  if (raw) {
    try {
      map = JSON.parse(raw) as Record<string, string>;
    } catch {
      map = {};
    }
  }
  map[normalized] = token;
  await writeItem(TRUSTED_DEVICES_KEY, JSON.stringify(map));
}

export async function loadTrustedDeviceToken(email: string): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  const raw = await readItem(TRUSTED_DEVICES_KEY);
  if (!raw) return null;
  try {
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[normalized] === 'string' ? map[normalized] : null;
  } catch {
    return null;
  }
}

export async function clearTrustedDeviceToken(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const raw = await readItem(TRUSTED_DEVICES_KEY);
  if (!raw) return;
  try {
    const map = JSON.parse(raw) as Record<string, string>;
    delete map[normalized];
    await writeItem(TRUSTED_DEVICES_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}
