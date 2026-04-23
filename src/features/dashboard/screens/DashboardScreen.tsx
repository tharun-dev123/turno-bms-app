import { StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { OverviewScreen } from '@/features/overview/screens/OverviewScreen';
import { useTheme } from '@/theme';

/**
 * Dashboard tab — customer-facing telemetry and battery headline stats.
 *
 * Wraps the existing `OverviewScreen` with the shared `AppHeader` so the
 * tab shell presents a consistent branded header across all tabs.
 */
export function DashboardScreen() {
  const theme = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <AppHeader />
      <View style={styles.content}>
        <OverviewScreen />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
});
