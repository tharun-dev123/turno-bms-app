import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';
import type { BadgeTone } from '@/components/Badge';

type Props = { label: string; value: string; tone?: BadgeTone };

export function StatusChip({ label, value, tone = 'neutral' }: Props) {
  const theme = useTheme();
  const map = {
    neutral: { bg: theme.colors.border, fg: theme.colors.textSecondary },
    positive: { bg: theme.colors.positiveSoft, fg: theme.colors.positive },
    info: { bg: theme.colors.infoSoft, fg: theme.colors.info },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning },
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger },
  } as const;
  const { bg, fg } = map[tone];
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: bg, borderRadius: theme.radii.pill, paddingHorizontal: 12 },
      ]}
    >
      <Text style={[styles.label, { color: fg, ...theme.typography.label }]}>{label}</Text>
      <Text style={[styles.value, { color: fg, ...theme.typography.bodyBold }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  label: { textTransform: 'uppercase' },
  value: {},
});
