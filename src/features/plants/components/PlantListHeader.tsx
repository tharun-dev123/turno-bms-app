import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  onSignOut: () => void;
};

/**
 * Section header for the Plant List screen: large "My Plants" title on the
 * left, tappable "Sign out" action on the right. This is the only place in
 * the authenticated flow that doesn't use the brand-logo AppHeader — the
 * design treats it as a transitional picker, not a tab screen.
 */
export function PlantListHeader({ onSignOut }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.title, { color: theme.colors.textPrimary }]}>My Plants</Text>
      <Pressable
        onPress={onSignOut}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
      >
        <Text style={[styles.signOut, { color: theme.colors.textSecondary }]}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  signOut: {
    fontSize: 15,
    fontWeight: '600',
  },
});
