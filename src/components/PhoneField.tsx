import { forwardRef, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChevronDown } from 'lucide-react-native';

import { TextField, TextFieldProps } from '@/components/TextField';
import { useTheme } from '@/theme';

export type Country = { code: string; dial: string; flag: string; name: string };

const COUNTRIES: Country[] = [
  { code: 'IN', dial: '+91', flag: '🇮🇳', name: 'India' },
  { code: 'US', dial: '+1', flag: '🇺🇸', name: 'United States' },
  { code: 'GB', dial: '+44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: 'AE', dial: '+971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: 'SG', dial: '+65', flag: '🇸🇬', name: 'Singapore' },
  { code: 'AU', dial: '+61', flag: '🇦🇺', name: 'Australia' },
];

export type PhoneFieldProps = {
  value: string;
  onChangeText: (v: string) => void;
  country?: Country;
  onChangeCountry?: (c: Country) => void;
  error?: string | null;
  hint?: string;
  label?: string;
  required?: boolean;
  maxLength?: number;
} & Pick<TextFieldProps, 'onSubmitEditing' | 'returnKeyType' | 'autoFocus'>;

export const PhoneField = forwardRef<TextInput, PhoneFieldProps>(function PhoneField(
  {
    value,
    onChangeText,
    country,
    onChangeCountry,
    error,
    hint,
    label = 'Phone number',
    required = true,
    maxLength = 10,
    ...rest
  },
  ref,
) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => country ?? COUNTRIES[0] ?? fallback, [country]);

  return (
    <>
      <TextField
        ref={ref}
        label={label}
        required={required}
        value={value}
        onChangeText={(v) => onChangeText(v.replace(/\D/g, ''))}
        keyboardType="phone-pad"
        maxLength={maxLength}
        error={error ?? null}
        hint={hint}
        placeholder="Phone Number"
        leading={
          <Pressable
            onPress={() => setOpen(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.ccBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.flag]}>{selected.flag}</Text>
            <Text
              style={[
                styles.dial,
                { color: theme.colors.textPrimary, ...theme.typography.bodyBold },
              ]}
            >
              {selected.dial}
            </Text>
            <ChevronDown size={14} color={theme.colors.textSecondary} />
          </Pressable>
        }
        {...rest}
      />

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderTopLeftRadius: theme.radii.xl,
              borderTopRightRadius: theme.radii.xl,
            },
          ]}
        >
          <View
            style={[
              styles.grip,
              { backgroundColor: theme.colors.borderStrong },
            ]}
          />
          <Text
            style={[
              styles.sheetTitle,
              { color: theme.colors.textPrimary, ...theme.typography.h2 },
            ]}
          >
            Country
          </Text>
          {COUNTRIES.map((c) => (
            <Pressable
              key={c.code}
              onPress={() => {
                onChangeCountry?.(c);
                setOpen(false);
              }}
              style={({ pressed }) => [
                styles.countryRow,
                {
                  backgroundColor: pressed ? theme.colors.brandSoft : 'transparent',
                },
              ]}
            >
              <Text style={styles.flagLarge}>{c.flag}</Text>
              <Text
                style={[
                  styles.countryName,
                  { color: theme.colors.textPrimary, ...theme.typography.body },
                ]}
              >
                {c.name}
              </Text>
              <Text
                style={[
                  { color: theme.colors.textMuted, ...theme.typography.bodyBold },
                ]}
              >
                {c.dial}
              </Text>
            </Pressable>
          ))}
        </View>
      </Modal>
    </>
  );
});

const fallback: Country = { code: 'IN', dial: '+91', flag: '🇮🇳', name: 'India' };

const styles = StyleSheet.create({
  ccBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
    paddingVertical: 2,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: 'rgba(0,0,0,0.1)',
    marginRight: 10,
  },
  flag: { fontSize: 18, marginRight: 6 },
  dial: { marginRight: 4 },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  grip: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 12,
  },
  sheetTitle: { marginBottom: 12 },
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 12,
  },
  flagLarge: { fontSize: 22 },
  countryName: { flex: 1 },
});

export { COUNTRIES };
