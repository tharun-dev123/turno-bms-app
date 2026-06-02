import { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Inbox, type LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme';

type Props = {
  /** Lucide icon component to render inside the brand-soft badge. Defaults to Inbox. */
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Optional call-to-action. When provided, a brand-filled button is shown. */
  cta?: { label: string; onPress: () => void };
  /**
   * Visual tone of the icon badge. `danger` is used for error states so the
   * same component can express "empty" and "couldn't load".
   */
  tone?: 'brand' | 'danger';
  /** Tighter vertical padding for inline use inside a chart/card area. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Reusable empty / error placeholder for lists and charts.
 *
 * Icon (in a soft badge) + title + optional description + optional CTA button.
 * Used everywhere a data-fetching surface has no rows / no chart data, and —
 * with `tone="danger"` and a "Try again" CTA — for the error state too.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  cta,
  tone = 'brand',
  compact = false,
  style,
}: Props) {
  const theme = useTheme();
  const accent = tone === 'danger' ? theme.colors.danger : theme.colors.brand;
  const accentSoft = tone === 'danger' ? theme.colors.dangerSoft : theme.colors.brandSoft;

  return (
    <View style={[styles.root, compact && styles.rootCompact, style]}>
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: accentSoft, borderRadius: theme.radii.lg },
        ]}
      >
        <Icon size={28} color={accent} strokeWidth={2} />
      </View>
      <Text
        style={[styles.title, { color: theme.colors.textPrimary, ...theme.typography.h3 }]}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            styles.body,
            { color: theme.colors.textSecondary, ...theme.typography.caption },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {cta ? (
        <Pressable
          onPress={cta.onPress}
          accessibilityRole="button"
          accessibilityLabel={cta.label}
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: accent, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[styles.ctaText, { color: theme.colors.textOnBrand }]}>
            {cta.label}
          </Text>
        </Pressable>
      ) : null}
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
  rootCompact: {
    paddingVertical: 24,
  },
  iconWrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center' },
  body: { textAlign: 'center', lineHeight: 20 },
  cta: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  ctaText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
