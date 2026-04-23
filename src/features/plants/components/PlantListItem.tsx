import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Battery, ChevronRight } from 'lucide-react-native';

import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { useTheme } from '@/theme';
import type { Plant } from '@/types/domain';

type Props = {
  plant: Plant;
  onPress: () => void;
};

/**
 * Single plant row — pure presentation, no data/nav logic.
 * Layout: green battery tile · (name / serial / badges) · chevron.
 */
export function PlantListItem({ plant, onPress }: Props) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${plant.name}`}
      style={({ pressed }) => (pressed ? { opacity: 0.85 } : null)}
    >
      <Card style={styles.card}>
        <View style={styles.row}>
          <View
            style={[
              styles.icon,
              {
                backgroundColor: theme.colors.brandSoft,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <Battery size={22} color={theme.colors.brand} strokeWidth={2} />
          </View>

          <View style={styles.text}>
            <Text
              style={[styles.name, { color: theme.colors.textPrimary }]}
              numberOfLines={1}
            >
              {plant.name}
            </Text>
            <Text
              style={[styles.serial, { color: theme.colors.textMuted }]}
              numberOfLines={1}
            >
              {plant.serialNumber}
            </Text>
            <View style={styles.badges}>
              <Badge
                label={plant.type === 'ev' ? 'EV' : 'ESS'}
                tone={plant.type === 'ev' ? 'info' : 'positive'}
              />
              <Badge label={`${plant.cellCount} cells`} tone="neutral" />
            </View>
          </View>

          <ChevronRight size={20} color={theme.colors.textMuted} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  icon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  name: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  serial: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '500',
  },
  badges: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },
});
