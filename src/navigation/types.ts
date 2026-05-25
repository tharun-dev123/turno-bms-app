import type { User } from '@/types/domain';

export type AuthStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  PhoneEntry: undefined;
  OtpVerify: { phone: string; dial: string; requestId: string };
  ProfileSetup: { token: string; user: User };
  PasswordLogin: undefined;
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
