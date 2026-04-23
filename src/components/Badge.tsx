import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

export type BadgeTone = 'neutral' | 'positive' | 'info' | 'warning' | 'danger';

type Props = { label: string; tone?: BadgeTone };

export function Badge({ label, tone = 'neutral' }: Props) {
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
    <View style={[styles.badge, { backgroundColor: bg, borderRadius: theme.radii.pill }]}>
      <Text style={[styles.label, { color: fg, ...theme.typography.label }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start' },
  label: { textTransform: 'uppercase' },
});
