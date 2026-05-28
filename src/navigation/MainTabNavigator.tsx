import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Battery, LayoutDashboard, User } from 'lucide-react-native';

import { DashboardScreen } from '@/features/dashboard/screens/DashboardScreen';
import { DeviceScreen } from '@/features/device/screens/DeviceScreen';
import { ProfileTabScreen } from '@/features/profile/screens/ProfileTabScreen';
import { useEnsureCurrentPlant } from '@/hooks/useEnsureCurrentPlant';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';

import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

/**
 * Main tab shell — 3 tabs only:
 *   Dashboard: customer-facing telemetry and headline stats.
 *   Device:    currently selected device + other devices linked to the user.
 *   Profile:   user details.
 *
 * Each tab screen is wrapped at its top level with `AppHeader` so the brand
 * header is consistent across every authenticated screen.
 */
export function MainTabNavigator() {
  const theme = useTheme();
  // Keying the navigator by the authenticated user forces a fresh mount on
  // every sign-in, so the tab state from a previous session (e.g. Profile,
  // where the Sign Out button lives) cannot bleed into the new session.
  const authUuid = useAuthStore((s) => s.authUuid);
  // Auto-select the first plant so every tab can rely on `useCurrentPlant()`.
  useEnsureCurrentPlant();
  return (
    <Tab.Navigator
      key={authUuid ?? 'guest'}
      initialRouteName="Dashboard"
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.brand,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          paddingTop: 6,
          height: 62,
        },
        tabBarLabelStyle: {
          ...theme.typography.label,
          textTransform: 'none',
          fontSize: 12,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Device"
        component={DeviceScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Battery size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileTabScreen}
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}
