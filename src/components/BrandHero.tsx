import { ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

/**
 * Emerald brand hero — a gradient header with greeting text and an optional
 * slot for a back button / custom left control. The screen body then sits in a
 * white "sheet" that overlaps the bottom of the hero for the classic
 * "card-pushed-out-of-a-color-block" look.
 *
 * Used as the top half of every auth screen.
 */
export type BrandHeroProps = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Extra bottom padding so the overlapping sheet sits nicely. */
  bleedBottom?: number;
};

export function BrandHero({
  title,
  subtitle,
  leading,
  trailing,
  bleedBottom = 56,
}: BrandHeroProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={[theme.colors.brandGradientFrom, theme.colors.brandGradientTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.root,
        { paddingTop: insets.top + 20, paddingBottom: bleedBottom },
      ]}
    >
      <StatusBar style="light" />
      {(leading || trailing) && (
        <View style={styles.controlsRow}>
          <View style={styles.slot}>{leading}</View>
          <View style={[styles.slot, styles.slotRight]}>{trailing}</View>
        </View>
      )}
      <View style={styles.textBlock}>
        <Text
          numberOfLines={2}
          style={[
            styles.title,
            { color: theme.colors.textOnBrand, ...theme.typography.displayLg },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[
              styles.subtitle,
              {
                color: 'rgba(255,255,255,0.88)',
                ...theme.typography.body,
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 24,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    minHeight: 32,
  },
  slot: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  slotRight: { justifyContent: 'flex-end' },
  textBlock: { marginTop: 8 },
  title: { letterSpacing: -0.5 },
  subtitle: { marginTop: 8 },
});
