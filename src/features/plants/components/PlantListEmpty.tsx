import { StyleSheet, Text, View } from 'react-native';
import { BatteryWarning } from 'lucide-react-native';

import { useTheme } from '@/theme';

/**
 * Shown when the authenticated user owns no plants.
 */
export function PlantListEmpty() {
  const theme = useTheme();
  return (
    <View style={styles.root}>
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: theme.colors.brandSoft,
            borderRadius: theme.radii.lg,
          },
        ]}
      >
        <BatteryWarning size={28} color={theme.colors.brand} />
      </View>
      <Text
        style={[
          styles.title,
          { color: theme.colors.textPrimary, ...theme.typography.h3 },
        ]}
      >
        No plants yet
      </Text>
      <Text
        style={[
          styles.body,
          { color: theme.colors.textSecondary, ...theme.typography.caption },
        ]}
      >
        Once your battery pack is installed and registered, it will show up here.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
    gap: 12,
  },
  iconWrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center' },
  body: { textAlign: 'center', lineHeight: 20 },
});
