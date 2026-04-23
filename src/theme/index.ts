import { useColorScheme } from 'react-native';

import { useUiStore } from '@/store/uiStore';

import { darkPalette, lightPalette, type Palette } from './colors';
import { radii, spacing } from './spacing';
import { typography } from './typography';

export type Theme = {
  mode: 'light' | 'dark';
  colors: Palette;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
};

const lightTheme: Theme = {
  mode: 'light',
  colors: lightPalette,
  spacing,
  radii,
  typography,
};

const darkTheme: Theme = {
  mode: 'dark',
  colors: darkPalette,
  spacing,
  radii,
  typography,
};

/**
 * Resolves the active theme for the current render.
 *
 * `uiStore.themeMode` is the source of truth:
 *   - 'system' → follow OS via `useColorScheme()`
 *   - 'light' / 'dark' → pinned regardless of OS
 *
 * This keeps the theme override reactive across every consumer that calls
 * `useTheme()` without requiring a Context provider.
 */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  const themeMode = useUiStore((s) => s.themeMode);
  const resolved =
    themeMode === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : themeMode;
  return resolved === 'dark' ? darkTheme : lightTheme;
}

export { lightTheme, darkTheme };
export * from './colors';
export * from './spacing';
export * from './typography';
