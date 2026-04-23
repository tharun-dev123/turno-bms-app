import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';

type Props = {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  /** Leading icon rendered inside the tinted circle. */
  icon?: ReactNode;
  /** Background tint for the icon circle. Defaults to `brandSoft`. */
  iconBg?: string;
};

/**
 * Dashboard stat card — tinted circle icon on the left, label + value stacked
 * on the right. Values auto-shrink to fit so large numbers never overflow
 * the card on narrow screens.
 */
export function StatCard({ label, value, unit, hint, icon, iconBg }: Props) {
  const theme = useTheme();
  const bg = iconBg ?? theme.colors.brandSoft;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        {icon ? (
          <View style={[styles.iconCircle, { backgroundColor: bg }]}>
            {icon}
          </View>
        ) : null}
        <View style={styles.textCol}>
          <Text
            style={[
              styles.label,
              { color: theme.colors.textMuted, ...theme.typography.label },
            ]}
            numberOfLines={1}
          >
            {label.toUpperCase()}
          </Text>
          <View style={styles.valueRow}>
            <Text
              style={[
                styles.value,
                { color: theme.colors.textPrimary, ...theme.typography.h1 },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {value}
            </Text>
            {unit ? (
              <Text
                style={[
                  styles.unit,
                  { color: theme.colors.textSecondary, ...theme.typography.bodyBold },
                ]}
                numberOfLines={1}
              >
                {unit}
              </Text>
            ) : null}
          </View>
          {hint ? (
            <Text
              style={[
                styles.hint,
                { color: theme.colors.textMuted, ...theme.typography.caption },
              ]}
              numberOfLines={1}
            >
              {hint}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    letterSpacing: 0.8,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  value: {
    flexShrink: 1,
  },
  unit: {
    marginLeft: 4,
    flexShrink: 0,
  },
  hint: {
    marginTop: 2,
  },
});
