import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { OnboardingScreen } from '@/features/auth/screens/OnboardingScreen';
import { OtpVerifyScreen } from '@/features/auth/screens/OtpVerifyScreen';
import { PasswordLoginScreen } from '@/features/auth/screens/PasswordLoginScreen';
import { PhoneEntryScreen } from '@/features/auth/screens/PhoneEntryScreen';
import { ProfileSetupScreen } from '@/features/auth/screens/ProfileSetupScreen';
import { SplashScreen } from '@/features/auth/screens/SplashScreen';
import { WelcomeScreen } from '@/features/auth/screens/WelcomeScreen';

import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
      initialRouteName="Splash"
    >
      <Stack.Screen
        name="Splash"
        component={SplashScreen}
        options={{ animation: 'fade' }}
      />
      <Stack.Screen
        name="Onboarding"
        component={OnboardingScreen}
        options={{ animation: 'fade' }}
      />
      <Stack.Screen name="PhoneEntry" component={PhoneEntryScreen} />
      <Stack.Screen name="OtpVerify" component={OtpVerifyScreen} />
      <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
      <Stack.Screen name="PasswordLogin" component={PasswordLoginScreen} />
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
    </Stack.Navigator>
  );
}
