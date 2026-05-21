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
 * `uiStore.themeMode` ('light' | 'dark') is the source of truth, so every
 * consumer that calls `useTheme()` re-renders when the user flips the switch.
 */
export function useTheme(): Theme {
  const themeMode = useUiStore((s) => s.themeMode);
  return themeMode === 'dark' ? darkTheme : lightTheme;
}

export { lightTheme, darkTheme };
export * from './colors';
export * from './spacing';
export * from './typography';
