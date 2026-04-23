import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { useTheme } from '@/theme';

type Props = {
  title?: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  onBack?: () => void;
};

export function Header({ title, subtitle, left, right, onBack }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { paddingVertical: theme.spacing.md }]}>
      <View style={styles.side}>
        {left ??
          (onBack ? (
            <Pressable onPress={onBack} hitSlop={8}>
              <ChevronLeft size={26} color={theme.colors.textPrimary} />
            </Pressable>
          ) : null)}
      </View>
      <View style={styles.center}>
        {title ? (
          <Text style={[styles.title, { color: theme.colors.textPrimary, ...theme.typography.h2 }]}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text
            style={[
              styles.subtitle,
              { color: theme.colors.textMuted, ...theme.typography.caption },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  side: { minWidth: 44, flexDirection: 'row', alignItems: 'center' },
  right: { justifyContent: 'flex-end' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', marginTop: 2 },
});
