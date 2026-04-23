import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'onBrand';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  disabled,
  loading,
  style,
  fullWidth,
  iconLeft,
  iconRight,
}: ButtonProps) {
  const theme = useTheme();

  const palette = {
    primary: { bg: theme.colors.brand, fg: theme.colors.textOnBrand, border: 'transparent' },
    secondary: { bg: theme.colors.brandSoft, fg: theme.colors.brand, border: 'transparent' },
    ghost: { bg: 'transparent', fg: theme.colors.brand, border: theme.colors.border },
    onBrand: { bg: '#FFFFFF', fg: theme.colors.brandDark, border: 'transparent' },
  }[variant];

  const sizing = {
    sm: { paddingVertical: 8, paddingHorizontal: 14, fontSize: 14, gap: 6 },
    md: { paddingVertical: 11, paddingHorizontal: 18, fontSize: 15, gap: 8 },
    lg: { paddingVertical: 15, paddingHorizontal: 24, fontSize: 16, gap: 10 },
  }[size];

  const effectivelyDisabled = disabled || loading;

  return (
    <Pressable
      onPress={effectivelyDisabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(effectivelyDisabled) }}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: theme.radii.pill,
          paddingVertical: sizing.paddingVertical,
          paddingHorizontal: sizing.paddingHorizontal,
          opacity: effectivelyDisabled ? 0.55 : pressed ? 0.88 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={[styles.inner, { gap: sizing.gap }]}>
          {iconLeft ? <View>{iconLeft}</View> : null}
          <Text
            style={[
              styles.label,
              { color: palette.fg, fontSize: sizing.fontSize, fontWeight: '700' },
            ]}
          >
            {title}
          </Text>
          {iconRight ? <View>{iconRight}</View> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
