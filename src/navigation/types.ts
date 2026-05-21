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

/**
 * Stack inside the Device tab. The user first lands on the list; tapping a
 * row pushes the details screen (which reads the active plant from `plantStore`).
 */
export type DeviceStackParamList = {
  DeviceList: undefined;
  DeviceDetails: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};
