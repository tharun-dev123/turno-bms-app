import { useEffect, useRef, useState } from 'react';
import {
  NativeSyntheticEvent,
  StyleSheet,
  TextInput,
  TextInputKeyPressEventData,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '@/theme';

/**
 * 6-digit OTP input with:
 *  - auto-advance between boxes as you type
 *  - auto-focus previous on backspace-when-empty
 *  - paste support (paste the whole code into any box and it distributes)
 *  - SMS auto-fill support via textContentType="oneTimeCode" / autoComplete="sms-otp"
 *  - error state ring
 *  - light haptic feedback on each digit
 */
export type OtpFieldProps = {
  length?: number;
  value: string;
  onChangeText: (v: string) => void;
  onComplete?: (v: string) => void;
  error?: boolean;
  autoFocus?: boolean;
};

export function OtpField({
  length = 6,
  value,
  onChangeText,
  onComplete,
  error,
  autoFocus = true,
}: OtpFieldProps) {
  const theme = useTheme();
  const refs = useRef<(TextInput | null)[]>([]);
  const [focusedIdx, setFocusedIdx] = useState<number>(autoFocus ? 0 : -1);

  const chars = valueToChars(value, length);

  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => refs.current[0]?.focus(), 80);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [autoFocus]);

  useEffect(() => {
    if (value.length === length) {
      onComplete?.(value);
    }
  }, [value, length, onComplete]);

  const handleChange = (i: number, raw: string) => {
    // Handle paste: if raw is longer than 1 char, distribute into boxes.
    if (raw.length > 1) {
      const digits = raw.replace(/\D/g, '').slice(0, length);
      onChangeText(digits);
      const targetIdx = Math.min(digits.length, length - 1);
      refs.current[targetIdx]?.focus();
      if (digits.length >= 1) {
        void Haptics.selectionAsync().catch(() => undefined);
      }
      return;
    }
    const digit = raw.replace(/\D/g, '').slice(-1);
    const next = chars.slice();
    next[i] = digit;
    const joined = next.join('').slice(0, length);
    onChangeText(joined);
    if (digit) {
      void Haptics.selectionAsync().catch(() => undefined);
      if (i < length - 1) {
        refs.current[i + 1]?.focus();
      }
    }
  };

  const handleKeyPress = (
    i: number,
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
  ) => {
    if (e.nativeEvent.key === 'Backspace' && !chars[i] && i > 0) {
      refs.current[i - 1]?.focus();
      const next = chars.slice();
      next[i - 1] = '';
      onChangeText(next.join(''));
    }
  };

  return (
    <View style={styles.row}>
      {Array.from({ length }).map((_, i) => {
        const isFocused = focusedIdx === i;
        const char = chars[i] ?? '';
        const borderColor = error
          ? theme.colors.danger
          : isFocused
          ? theme.colors.brand
          : theme.colors.border;
        return (
          <TextInput
            key={i}
            ref={(r) => {
              refs.current[i] = r;
            }}
            style={[
              styles.box,
              {
                backgroundColor: theme.colors.surface,
                borderColor,
                borderRadius: theme.radii.md,
                color: theme.colors.textPrimary,
              },
            ]}
            value={char}
            onChangeText={(v) => handleChange(i, v)}
            onKeyPress={(e) => handleKeyPress(i, e)}
            onFocus={() => setFocusedIdx(i)}
            onBlur={() => setFocusedIdx((f) => (f === i ? -1 : f))}
            keyboardType="number-pad"
            maxLength={1}
            selectTextOnFocus
            textContentType={i === 0 ? 'oneTimeCode' : 'none'}
            autoComplete={i === 0 ? 'sms-otp' : 'off'}
            caretHidden={Boolean(char)}
          />
        );
      })}
    </View>
  );
}

function valueToChars(v: string, length: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < length; i += 1) out.push(v[i] ?? '');
  return out;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: {
    flex: 1,
    aspectRatio: 0.9,
    borderWidth: 1.5,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 0,
  },
});
