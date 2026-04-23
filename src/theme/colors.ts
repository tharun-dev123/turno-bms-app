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
  bg: '#07120E',
  surface: '#0F1E17',
  surfaceElevated: '#142A20',
  border: '#1F3A2B',
  borderStrong: '#2F4F3D',
  textPrimary: '#ECF4EF',
  textSecondary: '#B8C7BF',
  textMuted: '#7B8F84',
  textOnBrand: '#FFFFFF',

  brand: '#22C891',
  brandDark: '#0FA874',
  brandSoft: '#0F2921',
  brandGradientFrom: '#0FA874',
  brandGradientTo: '#094932',

  positive: '#2BCB8B',
  positiveSoft: '#0F2921',
  info: '#6A92FF',
  infoSoft: '#17244C',
  warning: '#F7B84B',
  warningSoft: '#3A2A10',
  danger: '#F25C73',
  dangerSoft: '#3A1620',

  socLow: '#F25C73',
  socMid: '#F7B84B',
  socGood: '#2BCB8B',

  inputBg: '#0F1E17',
  inputBgFocus: '#142A20',
  inputBorder: 'transparent',
  inputBorderFocus: '#22C891',

  overlay: 'rgba(0, 0, 0, 0.65)',
};
