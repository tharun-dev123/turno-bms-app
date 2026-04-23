import { create } from 'zustand';

import { STORAGE_KEYS, storage } from '@/lib/storage';

/**
 * User-level UI preferences.
 *
 * `themeMode` controls appearance:
 *   - 'system' follows the OS setting (default for new installs)
 *   - 'light' / 'dark' pin the theme regardless of OS
 *
 * Persisted via the same AsyncStorage wrapper used by auth/plant stores.
 */
export type ThemeMode = 'system' | 'light' | 'dark';

export type UiState = {
  themeMode: ThemeMode;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
};

export const useUiStore = create<UiState>((set) => ({
  themeMode: 'system',
  hydrated: false,

  async hydrate() {
    const stored = await storage.get<ThemeMode>(STORAGE_KEYS.themeMode);
    set({
      themeMode: isThemeMode(stored) ? stored : 'system',
      hydrated: true,
    });
  },

  async setThemeMode(mode) {
    await storage.set(STORAGE_KEYS.themeMode, mode);
    set({ themeMode: mode });
  },
}));

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}
