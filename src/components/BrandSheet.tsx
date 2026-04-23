import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

/**
 * White rounded sheet that sits underneath a BrandHero and curves at the top.
 * Optionally wraps content in a ScrollView so keyboards don't occlude inputs.
 */
export type BrandSheetProps = {
  children: ReactNode;
  scrollable?: boolean;
  /** How much the sheet should pull UP into the hero (negative margin). */
  overlap?: number;
};

export function BrandSheet({ children, scrollable = true, overlap = 36 }: BrandSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const Container = scrollable ? ScrollView : View;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.bg,
          borderTopLeftRadius: 36,
          borderTopRightRadius: 36,
          marginTop: -overlap,
        },
      ]}
    >
      <Container
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          scrollable
            ? [
                styles.content,
                { paddingBottom: insets.bottom + 24 },
              ]
            : undefined
        }
        style={!scrollable ? [styles.content, { paddingBottom: insets.bottom + 24 }] : undefined}
      >
        {children}
      </Container>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 24 },
});
