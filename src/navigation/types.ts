import type { User } from '@/types/domain';

export type AuthStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  PhoneEntry: undefined;
  OtpVerify: { phone: string; dial: string };
  ProfileSetup: { token: string; user: User };
  PasswordLogin: undefined;
  // Shown when a phone passes OTP but has no account in the backend — a branded
  // intro to Turno for external (non-registered) users.
  Welcome: { phone?: string } | undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Device: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};
