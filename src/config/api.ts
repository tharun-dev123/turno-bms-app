import { Platform } from 'react-native';
import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;

const FALLBACK =
  Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';

export const BACKEND_BASE_URL = extra.BACKEND_BASE_URL ?? FALLBACK;

/**
 * Base URL for the Turno SMS OTP service (the /otp/v2 controller). The app hits
 * this directly to send / verify OTPs; after verification it exchanges the
 * mobile for a battery-backend JWT via BACKEND_BASE_URL.
 */
export const OTP_BASE_URL = extra.OTP_BASE_URL ?? 'https://non-prod-backend.turnocloud.com';
