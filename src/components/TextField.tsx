import { forwardRef, ReactNode, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  required?: boolean;
  error?: string | null;
  hint?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  containerStyle?: ViewStyle;
};

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    required,
    error,
    hint,
    leading,
    trailing,
    containerStyle,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? theme.colors.danger
    : focused
    ? theme.colors.inputBorderFocus
    : theme.colors.inputBorder;

  const bg = focused ? theme.colors.inputBgFocus : theme.colors.inputBg;

  return (
    <View style={containerStyle}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={[{ color: theme.colors.textPrimary, ...theme.typography.caption }]}>
            {label}
          </Text>
          {required ? (
            <Text style={[{ color: theme.colors.danger, marginLeft: 2 }]}>*</Text>
          ) : null}
        </View>
      ) : null}
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: bg,
            borderColor,
            borderRadius: theme.radii.lg,
          },
        ]}
      >
        {leading ? <View style={styles.slot}>{leading}</View> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={theme.colors.textMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              color: theme.colors.textPrimary,
              ...theme.typography.body,
            },
          ]}
          {...rest}
        />
        {trailing ? <View style={styles.slot}>{trailing}</View> : null}
      </View>
      {error ? (
        <Text
          style={[styles.hint, { color: theme.colors.danger, ...theme.typography.caption }]}
        >
          {error}
        </Text>
      ) : hint ? (
        <Text
          style={[styles.hint, { color: theme.colors.textMuted, ...theme.typography.caption }]}
        >
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1.5,
  },
  input: { flex: 1, paddingVertical: 0, fontSize: 16 },
  slot: { paddingHorizontal: 4 },
  hint: { marginTop: 6 },
});
