import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, User2, Zap } from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import { requestOtp } from '@/lib/api/endpoints';
import type { AuthStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'PhoneEntry'>;

const BG = '#F5F7FA';
const HEADER_BG = '#0E1A24';
const TEXT_PRIMARY = '#0E1A24';
const TEXT_BODY = '#5B6673';
const INPUT_BG = '#ECEFF3';
const BRAND = '#0FA874';
const BRAND_BRIGHT = '#17C96A';

const DIAL_DEFAULT = '+91';

export function PhoneEntryScreen() {
  const nav = useNavigation<Nav>();
  const insets = useSafeAreaInsets();

  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const digits = phone.replace(/\D/g, '');
  const valid = digits.length === 10;

  const onChange = (v: string) => {
    const only = v.replace(/\D/g, '').slice(0, 10);
    // pretty format: "XXXXX XXXXX"
    const formatted =
      only.length <= 5 ? only : `${only.slice(0, 5)} ${only.slice(5)}`;
    setPhone(formatted);
    if (error) setError(null);
  };

  const submit = async () => {
    if (!valid) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { requestId } = await requestOtp(`${DIAL_DEFAULT}${digits}`);
      nav.navigate('OtpVerify', { phone: digits, dial: DIAL_DEFAULT, requestId });
    } catch (e) {
      setError((e as Error).message || 'Unable to send OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" />

      {/* Dark header bar */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <BrandLogo size={22} />
        <View style={styles.avatar}>
          <User2 size={18} color="#0E1A24" />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Hero card */}
          <View style={styles.hero}>
            <View style={styles.heroGlow} />
            <View style={styles.heroPlug}>
              <View style={styles.heroPlugInner}>
                <Zap size={22} color={BRAND} fill={BRAND} strokeWidth={0} />
              </View>
            </View>
            <View style={styles.secureChip}>
              <View style={styles.secureDot} />
              <Text style={styles.secureText}>SECURE ACCESS</Text>
            </View>
            <Text style={styles.heroTitle}>Powering Your Journey</Text>
          </View>

          {/* Form block */}
          <View style={styles.form}>
            <Text style={styles.formTitle}>Enter Mobile Number</Text>
            <Text style={styles.formBody}>
              We'll send a secure verification code to your device.
            </Text>

            <View
              style={[
                styles.inputRow,
                error
                  ? { borderColor: '#E0324A', borderWidth: 1 }
                  : { borderColor: 'transparent', borderWidth: 1 },
              ]}
            >
              <View style={styles.dialBox}>
                <Text style={styles.dialText}>{DIAL_DEFAULT}</Text>
              </View>
              <View style={styles.divider} />
              <TextInput
                value={phone}
                onChangeText={onChange}
                placeholder="00000 00000"
                placeholderTextColor="#9AA3AE"
                keyboardType="phone-pad"
                style={styles.input}
                maxLength={11}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable
              onPress={() => nav.navigate('PasswordLogin')}
              accessibilityRole="button"
              accessibilityLabel="Sign in with username and password"
              style={styles.altLogin}
              hitSlop={6}
            >
              <Text style={styles.altLoginText}>
                Sign in with{' '}
                <Text style={styles.altLoginLink}>username & password</Text>
              </Text>
            </Pressable>
          </View>

          <View style={{ flex: 1 }} />

          {/* CTA */}
          <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
            <Pressable
              onPress={() => void submit()}
              disabled={!valid || loading}
              style={({ pressed }) => [
                styles.cta,
                {
                  backgroundColor: valid ? BRAND_BRIGHT : '#C2EBD5',
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text style={styles.ctaText}>{loading ? 'Sending…' : 'Continue'}</Text>
              {!loading ? <ArrowRight size={18} color="#0E1A24" strokeWidth={2.5} /> : null}
            </Pressable>
            <Text style={styles.helpText}>
              Need help?{' '}
              <Text style={styles.helpLink}>Contact Support</Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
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
    flexGrow: 1,
    paddingHorizontal: 22,
  },

  // Hero card
  hero: {
    marginTop: 18,
    height: 200,
    borderRadius: 20,
    backgroundColor: '#0E1A24',
    overflow: 'hidden',
    padding: 18,
    justifyContent: 'flex-end',
  },
  heroGlow: {
    position: 'absolute',
    top: 30,
    alignSelf: 'center',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(34, 200, 145, 0.14)',
    left: '38%',
  },
  heroPlug: {
    position: 'absolute',
    top: 34,
    alignSelf: 'center',
    left: '42%',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#1A2A38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPlugInner: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(34, 200, 145, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secureChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(34, 200, 145, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 8,
  },
  secureDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C891',
  },
  secureText: {
    color: '#22C891',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  // Form
  form: { marginTop: 26 },
  formTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: TEXT_PRIMARY,
    letterSpacing: -0.5,
  },
  formBody: {
    fontSize: 14,
    lineHeight: 20,
    color: TEXT_BODY,
    marginTop: 6,
  },
  inputRow: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: INPUT_BG,
    borderRadius: 12,
    height: 56,
    overflow: 'hidden',
  },
  dialBox: {
    paddingHorizontal: 18,
    height: '100%',
    justifyContent: 'center',
  },
  dialText: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: '#C8D1DC',
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    letterSpacing: 1.5,
    color: TEXT_PRIMARY,
    fontWeight: '600',
    height: '100%',
  },
  errorText: {
    color: '#E0324A',
    fontSize: 12,
    marginTop: 8,
    marginLeft: 4,
    fontWeight: '500',
  },
  altLogin: {
    marginTop: 16,
    alignSelf: 'center',
  },
  altLoginText: {
    fontSize: 13,
    color: TEXT_BODY,
  },
  altLoginLink: {
    color: BRAND,
    fontWeight: '700',
  },
  // Footer
  footer: {
    paddingTop: 18,
    alignItems: 'center',
    gap: 12,
  },
  cta: {
    width: '100%',
    height: 58,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    color: '#0E1A24',
    fontSize: 16,
    fontWeight: '800',
  },
  helpText: {
    fontSize: 13,
    color: TEXT_BODY,
  },
  helpLink: {
    color: BRAND,
    fontWeight: '700',
  },
});
