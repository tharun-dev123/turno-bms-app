import { create } from 'zustand';

import { STORAGE_KEYS, storage } from '@/lib/storage';

/**
 * User-level UI preferences.
 *
 * `themeMode` controls appearance — 'light' / 'dark' pin the theme.
 *
 * Persisted via the same AsyncStorage wrapper used by auth/plant stores.
 */
export type ThemeMode = 'light' | 'dark';

export type UiState = {
  themeMode: ThemeMode;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
};

export const useUiStore = create<UiState>((set) => ({
  themeMode: 'light',
  hydrated: false,

  async hydrate() {
    const stored = await storage.get<ThemeMode>(STORAGE_KEYS.themeMode);
    set({
      themeMode: isThemeMode(stored) ? stored : 'light',
      hydrated: true,
    });
  },

  async setThemeMode(mode) {
    await storage.set(STORAGE_KEYS.themeMode, mode);
    set({ themeMode: mode });
  },
}));

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark';
}
