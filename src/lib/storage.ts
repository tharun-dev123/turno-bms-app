/**
 * Storage wrapper — delegates to AsyncStorage. Swap with MMKV later without
 * touching call sites.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export const storage = {
  async get<T = unknown>(key: string): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
      return null;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  },
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export const STORAGE_KEYS = {
  authToken: 'turno.auth.token',
  currentUser: 'turno.auth.user',
  authRole: 'turno.auth.role',
  authUuid: 'turno.auth.uuid',
  currentPlantId: 'turno.plant.current',
  onboardingDone: 'turno.onboarding.done',
  themeMode: 'turno.ui.themeMode',
} as const;

/**
 * Per-device key for the locally-accumulated SoH-vs-cycles history. Each live
 * reading appends a real (cycles, soh) sample so the device chart builds a
 * genuine trend over time — there is no server history endpoint yet.
 */
export function sohHistoryKey(deviceUuid: string): string {
  return `turno.soh.history.${deviceUuid}`;
}
