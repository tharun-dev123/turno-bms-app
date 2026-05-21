/**
 * Color tokens for light + dark modes.
 * Brand: Turno emerald green (EV/energy theme) with blue as info accent.
 * All color access must go through useTheme() — no hard-coded hex outside this file.
 */

export type Palette = {
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnBrand: string;

  brand: string;
  brandDark: string;
  brandSoft: string;
  brandGradientFrom: string;
  brandGradientTo: string;

  positive: string;
  positiveSoft: string;
  info: string;
  infoSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;

  socLow: string;
  socMid: string;
  socGood: string;

  inputBg: string;
  inputBgFocus: string;
  inputBorder: string;
  inputBorderFocus: string;

  overlay: string;
};

export const lightPalette: Palette = {
  bg: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border: '#E3E8EF',
  borderStrong: '#C8D1DC',
  textPrimary: '#0E1A24',
  textSecondary: '#475467',
  textMuted: '#8A94A6',
  textOnBrand: '#FFFFFF',

  brand: '#0FA874',
  brandDark: '#0A7D58',
  brandSoft: '#E6F6EF',
  brandGradientFrom: '#14B880',
  brandGradientTo: '#0A7D58',

  positive: '#17A673',
  positiveSoft: '#E3F7EE',
  info: '#2F6BF5',
  infoSoft: '#E6EEFE',
  warning: '#F59E0B',
  warningSoft: '#FEF3E0',
  danger: '#E0324A',
  dangerSoft: '#FCE4E8',

  socLow: '#E0324A',
  socMid: '#F59E0B',
  socGood: '#17A673',

  inputBg: '#EEF5F1',
  inputBgFocus: '#FFFFFF',
  inputBorder: 'transparent',
  inputBorderFocus: '#0FA874',

  overlay: 'rgba(10, 15, 25, 0.45)',
};

export const darkPalette: Palette = {
  bg: '#051424',
  surface: '#0A2036',
  surfaceElevated: '#112C48',
  border: '#1A3550',
  borderStrong: '#284664',
  textPrimary: '#EAF2FB',
  textSecondary: '#A8C0D6',
  textMuted: '#6E869F',
  textOnBrand: '#FFFFFF',

  brand: '#22C891',
  brandDark: '#0FA874',
  brandSoft: '#0E3331',
  brandGradientFrom: '#14B880',
  brandGradientTo: '#06513A',

  positive: '#2BCB8B',
  positiveSoft: '#0E3331',
  info: '#6A92FF',
  infoSoft: '#11244C',
  warning: '#F7B84B',
  warningSoft: '#3A2A10',
  danger: '#F25C73',
  dangerSoft: '#3A1620',

  socLow: '#F25C73',
  socMid: '#F7B84B',
  socGood: '#2BCB8B',

  inputBg: '#0A2036',
  inputBgFocus: '#112C48',
  inputBorder: 'transparent',
  inputBorderFocus: '#22C891',

  overlay: 'rgba(0, 4, 10, 0.7)',
};
