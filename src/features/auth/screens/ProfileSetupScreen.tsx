import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, User2 } from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import { useAuthStore } from '@/store/authStore';
import type { AuthStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'ProfileSetup'>;
type Rt = RouteProp<AuthStackParamList, 'ProfileSetup'>;

const BG = '#F5F7FA';
const HEADER_BG = '#0E1A24';
const TEXT_PRIMARY = '#0E1A24';
const TEXT_BODY = '#5B6673';
const TEXT_MUTED = '#8A94A6';
const INPUT_BG = '#ECEFF3';
const CARD_BG = '#FFFFFF';
const BRAND = '#0FA874';
const BRAND_BRIGHT = '#17C96A';
const BRAND_SOFT = 'rgba(15, 168, 116, 0.1)';
const DANGER = '#E0324A';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = Partial<{
  name: string;
  email: string;
  address: string;
  altPhone: string;
}>;

export function ProfileSetupScreen() {
  const nav = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { token, user } = route.params;
  const setSession = useAuthStore((s) => s.setSession);

  const [name, setName] = useState(user.name ?? '');
  const [email, setEmail] = useState(user.email ?? '');
  const [address, setAddress] = useState(user.address ?? '');
  const [altPhone, setAltPhone] = useState(user.altPhone ?? '');
  const [notifications, setNotifications] = useState<boolean>(
    user.notificationsEnabled ?? true,
  );

  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<
    'name' | 'email' | 'address' | 'altPhone' | null
  >(null);
  const focusHandlers = (field: NonNullable<typeof focusedField>) => ({
    onFocus: () => setFocusedField(field),
    onBlur: () => setFocusedField((f) => (f === field ? null : f)),
  });

  // Scroll + field-position tracking for auto-scroll-to-error behaviour.
  const scrollRef = useRef<ScrollView>(null);
  const fieldOffsets = useRef<Record<keyof FieldErrors, number>>({
    name: 0,
    email: 0,
    address: 0,
    altPhone: 0,
  });
  const inputRefs = useRef<Record<keyof FieldErrors, TextInput | null>>({
    name: null,
    email: null,
    address: null,
    altPhone: null,
  });
  const registerLayout =
    (field: keyof FieldErrors) => (e: LayoutChangeEvent) => {
      fieldOffsets.current[field] = e.nativeEvent.layout.y;
    };

  const phoneDisplay = formatPhone(user.phone);

  const clearFieldError = (field: keyof FieldErrors) => {
    if (!errors[field]) return;
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const validate = (): FieldErrors => {
    const out: FieldErrors = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      out.name = 'Please enter your full name.';
    }
    if (email.trim() && !EMAIL_RE.test(email.trim())) {
      out.email = 'Enter a valid email address.';
    }
    const altDigits = altPhone.replace(/\D/g, '');
    if (altPhone.trim() && altDigits.length !== 10) {
      out.altPhone = 'Alternate number must be 10 digits.';
    }
    return out;
  };

  const submit = async () => {
    const fieldErrors = validate();
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setSubmitError(null);
      // Scroll to the first invalid field and focus it.
      const order: (keyof FieldErrors)[] = ['name', 'email', 'address', 'altPhone'];
      const firstInvalid = order.find((f) => fieldErrors[f]);
      if (firstInvalid) {
        const y = fieldOffsets.current[firstInvalid] ?? 0;
        scrollRef.current?.scrollTo({
          y: Math.max(0, y - 16),
          animated: true,
        });
        // Give the scroll a beat before pulling focus so the input isn't
        // covered by the keyboard mid-scroll.
        setTimeout(() => inputRefs.current[firstInvalid]?.focus(), 260);
      }
      return;
    }
    setErrors({});
    setSubmitError(null);
    setLoading(true);
    try {
      await setSession(token, {
        ...user,
        name: name.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        altPhone: altPhone.replace(/\D/g, '') || undefined,
        notificationsEnabled: notifications,
      });
    } catch (e) {
      setSubmitError((e as Error).message || 'Unable to create your account.');
    } finally {
      setLoading(false);
    }
  };

  const skip = async () => {
    setLoading(true);
    try {
      await setSession(token, user);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = name.trim().length >= 2 && !loading;

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <BrandLogo size={22} />
        <View style={styles.avatar}>
          <User2 size={18} color={HEADER_BG} />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>
            A few details to personalise your Turno experience.
          </Text>

          {/* Full Name */}
          <View style={styles.field} onLayout={registerLayout('name')}>
            <Text style={styles.label}>
              Full Name <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              ref={(r) => {
                inputRefs.current.name = r;
              }}
              value={name}
              onChangeText={(v) => {
                setName(v);
                clearFieldError('name');
              }}
              placeholder="Anika Sharma"
              placeholderTextColor={TEXT_MUTED}
              autoCapitalize="words"
              autoComplete="name"
              returnKeyType="next"
              {...focusHandlers('name')}
              style={[
                styles.input,
                focusedField === 'name' && !errors.name ? styles.inputFocused : null,
                errors.name ? styles.inputError : null,
              ]}
            />
            {errors.name ? <Text style={styles.errorText}>{errors.name}</Text> : null}
          </View>

          {/* Phone (readonly) */}
          <View style={styles.field}>
            <Text style={styles.label}>Phone Number</Text>
            <View style={[styles.input, styles.inputReadonly]}>
              <Text style={styles.readonlyText}>{phoneDisplay}</Text>
              <View style={styles.verifiedChip}>
                <View style={styles.verifiedDot} />
                <Text style={styles.verifiedText}>VERIFIED</Text>
              </View>
            </View>
          </View>

          {/* Email */}
          <View style={styles.field} onLayout={registerLayout('email')}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              ref={(r) => {
                inputRefs.current.email = r;
              }}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                clearFieldError('email');
              }}
              placeholder="you@example.com"
              placeholderTextColor={TEXT_MUTED}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType="next"
              {...focusHandlers('email')}
              style={[
                styles.input,
                focusedField === 'email' && !errors.email ? styles.inputFocused : null,
                errors.email ? styles.inputError : null,
              ]}
            />
            {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
          </View>

          {/* Address */}
          <View style={styles.field} onLayout={registerLayout('address')}>
            <Text style={styles.label}>City, State or Full Address</Text>
            <TextInput
              ref={(r) => {
                inputRefs.current.address = r;
              }}
              value={address}
              onChangeText={(v) => {
                setAddress(v);
                clearFieldError('address');
              }}
              placeholder="Bengaluru, Karnataka"
              placeholderTextColor={TEXT_MUTED}
              autoCapitalize="words"
              multiline
              numberOfLines={2}
              {...focusHandlers('address')}
              style={[
                styles.input,
                styles.inputMultiline,
                focusedField === 'address' && !errors.address ? styles.inputFocused : null,
                errors.address ? styles.inputError : null,
              ]}
            />
          </View>

          {/* Alternate phone */}
          <View style={styles.field} onLayout={registerLayout('altPhone')}>
            <Text style={styles.label}>Alternate Contact Number</Text>
            <View
              style={[
                styles.phoneRow,
                focusedField === 'altPhone' && !errors.altPhone
                  ? styles.inputFocused
                  : null,
                errors.altPhone ? styles.inputError : null,
              ]}
            >
              <View style={styles.dialBox}>
                <Text style={styles.dialText}>+91</Text>
              </View>
              <View style={styles.phoneDivider} />
              <TextInput
                ref={(r) => {
                  inputRefs.current.altPhone = r;
                }}
                value={altPhone}
                onChangeText={(v) => {
                  const only = v.replace(/\D/g, '').slice(0, 10);
                  setAltPhone(only);
                  clearFieldError('altPhone');
                }}
                placeholder="98765 43210"
                placeholderTextColor={TEXT_MUTED}
                keyboardType="phone-pad"
                maxLength={10}
                returnKeyType="done"
                {...focusHandlers('altPhone')}
                style={styles.phoneInput}
              />
            </View>
            {errors.altPhone ? <Text style={styles.errorText}>{errors.altPhone}</Text> : null}
          </View>

          {/* Notifications toggle */}
          <View style={styles.toggleCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Notifications</Text>
              <Text style={styles.toggleBody}>
                Get alerts for battery health, charging, and service updates.
              </Text>
            </View>
            <Switch
              value={notifications}
              onValueChange={setNotifications}
              trackColor={{ false: '#C8D1DC', true: BRAND }}
              thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
              ios_backgroundColor="#C8D1DC"
            />
          </View>

          {submitError ? (
            <Text style={[styles.errorText, styles.submitError]}>{submitError}</Text>
          ) : null}

          {/* CTA */}
          <Pressable
            onPress={() => void submit()}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.cta,
              { backgroundColor: canSubmit ? BRAND_BRIGHT : '#C2EBD5' },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.ctaText}>
              {loading ? 'Creating account…' : 'Create Account'}
            </Text>
            {!loading ? (
              <ArrowRight size={18} color={HEADER_BG} strokeWidth={2.5} />
            ) : null}
          </Pressable>

          <Pressable
            onPress={() => void skip()}
            disabled={loading}
            style={styles.skipBtn}
            hitSlop={8}
          >
            <Text style={styles.skipText}>Skip for now</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function formatPhone(raw: string): string {
  // Expected format from auth flow: +91XXXXXXXXXX
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && digits.length >= 11) {
    const cc = digits.slice(0, digits.length - 10);
    const local = digits.slice(-10);
    return `+${cc} ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return raw;
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: HEADER_BG,
    paddingHorizontal: 22,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F4C28E',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: TEXT_PRIMARY,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14.5,
    lineHeight: 20,
    color: TEXT_BODY,
  },

  field: { marginTop: 18 },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  required: { color: DANGER },
  input: {
    backgroundColor: INPUT_BG,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    fontSize: 15,
    color: TEXT_PRIMARY,
    fontWeight: '500',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputMultiline: {
    minHeight: 64,
    textAlignVertical: 'top',
    paddingTop: 14,
  },
  inputFocused: {
    borderColor: BRAND,
    backgroundColor: '#FFFFFF',
  },
  inputError: {
    borderColor: DANGER,
  },
  inputReadonly: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#E4EAF0',
  },
  readonlyText: {
    fontSize: 15,
    color: TEXT_BODY,
    fontWeight: '600',
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND_SOFT,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: BRAND,
  },
  verifiedText: {
    color: BRAND,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  errorText: {
    color: DANGER,
    fontSize: 12.5,
    marginTop: 6,
    marginLeft: 4,
    fontWeight: '500',
  },
  submitError: {
    textAlign: 'center',
    marginTop: 14,
  },

  // Alt phone
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: INPUT_BG,
    borderRadius: 12,
    height: 52,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dialBox: {
    paddingHorizontal: 16,
    height: '100%',
    justifyContent: 'center',
  },
  dialText: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  phoneDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#C8D1DC',
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    letterSpacing: 1,
    color: TEXT_PRIMARY,
    fontWeight: '600',
    height: '100%',
  },

  // Notifications toggle card
  toggleCard: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 2,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: TEXT_PRIMARY,
  },
  toggleBody: {
    marginTop: 4,
    fontSize: 12.5,
    lineHeight: 18,
    color: TEXT_BODY,
  },

  // CTA
  cta: {
    marginTop: 26,
    height: 56,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    color: HEADER_BG,
    fontSize: 16,
    fontWeight: '800',
  },
  skipBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 14,
    color: TEXT_BODY,
    fontWeight: '600',
  },
});
