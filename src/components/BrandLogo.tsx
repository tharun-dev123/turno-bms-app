import { Image, StyleSheet, View } from 'react-native';

// Source PNG is 1600 × 255 (aspect ratio ≈ 6.27).
const LOGO_SRC = require('../../assets/brand/turnovolt-logo.png');
const LOGO_ASPECT = 1600 / 255;

type BrandLogoProps = {
  /** Height of the rendered logo in dp. Width scales via aspect ratio. */
  size?: number;
  /**
   * Accepted for backwards compatibility with previous text-based BrandLogo.
   * Ignored — the PNG keeps its original green/blue palette.
   */
  showWordmark?: boolean;
  wordmarkColor?: string;
  tileColor?: string;
  boltColor?: string;
};

/**
 * TURNOVOLT brand mark rendered from the PNG asset.
 * Used in page headers across the auth flow.
 */
export function BrandLogo({ size = 28 }: BrandLogoProps) {
  const height = size;
  const width = Math.round(height * LOGO_ASPECT);
  return (
    <View style={styles.row}>
      <Image
        source={LOGO_SRC}
        style={{ width, height }}
        resizeMode="contain"
        accessibilityLabel="Turnovolt"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
