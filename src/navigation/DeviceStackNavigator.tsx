import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { DeviceListScreen } from '@/features/device/screens/DeviceListScreen';
import { DeviceScreen } from '@/features/device/screens/DeviceScreen';

import type { DeviceStackParamList } from './types';

const Stack = createNativeStackNavigator<DeviceStackParamList>();

/**
 * Nested stack inside the Device bottom tab.
 *
 *   DeviceList  → pick a device from the customer's linked plants
 *        ↓
 *   DeviceDetails  → the existing `DeviceScreen` (untouched)
 */
export function DeviceStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="DeviceList" component={DeviceListScreen} />
      <Stack.Screen name="DeviceDetails" component={DeviceScreen} />
    </Stack.Navigator>
  );
}
