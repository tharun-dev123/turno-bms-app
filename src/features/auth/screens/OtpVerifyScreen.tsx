import { useCallback, useEffect, useRef, useState } from 'react';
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
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, Clock, User2 } from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import { initiateOtp, verifyOtp } from '@/lib/api/otpService';
import { otpLogin } from '@/lib/api/backendEndpoints';
import { BackendError } from '@/lib/api/backendClient';
import { useAuthStore } from '@/store/authStore';
import type { AuthStackParamList } from '@/navigation/types';

type Rt = RouteProp<AuthStackParamList, 'OtpVerify'>;
type Nav = NativeStackNavigationProp<AuthStackParamList, 'OtpVerify'>;

const RESEND_TOTAL_SEC = 60;
const OTP_LEN = 6;

const BG = '#F5F7FA';
const HEADER_BG = '#0E1A24';
const CARD_BG = '#FFFFFF';
const BRAND = '#0FA874';
const BRAND_BRIGHT = '#17C96A';
const TEXT_PRIMARY = '#0E1A24';
const TEXT_BODY = '#5B6673';

export function OtpVerifyScreen() {
  const route = useRoute<Rt>();
  const nav = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { phone, dial } = route.params;

  const setBackendSession = useAuthStore((s) => s.setBackendSession);

  // The OTP service keys everything off the mobile number — initiate and verify
  // must use the exact same string.
  const mobile = `${dial}${phone.slice(-10)}`;

  // The 6-digit code is a single string — the one source of truth. The boxes
  // below are just a visual rendering of it, so there is no per-box state to
  // keep in sync and Backspace deletes characters natively.
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resendSec, setResendSec] = useState(RESEND_TOTAL_SEC);
  const [resending, setResending] = useState(false);
  const [resendNonce, setResendNonce] = useState(0);
  const inputRef = useRef<TextInput | null>(null);

  // Resend countdown — restarts whenever resendNonce changes (i.e. on resend)
  // and stops itself once it reaches zero.
  useEffect(() => {
    const id = setInterval(() => {
      setResendSec((s) => {
        if (s <= 1) {
          clearInterval(id);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [resendNonce]);

  useEffect(() => {
    // autofocus the code input on mount
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, []);

  const submit = useCallback(
    async (overrideCode?: string) => {
      const value = overrideCode ?? code;
      if (value.length !== OTP_LEN) {
        setError('Enter all 6 digits.');
        return;
      }
      setError(null);
      setLoading(true);
      try {
        // 1) Verify the OTP against the Turno /otp/v2 service.
        await verifyOtp(mobile, value);
        // 2) Exchange the verified mobile for a battery-backend session JWT.
        const session = await otpLogin(mobile);
        // 3) Store the session — flips RootNavigator from Auth → Main.
        await setBackendSession({
          token: session.token,
          role: session.role,
          uuid: session.uuid,
        });
      } catch (e) {
        if (e instanceof BackendError && e.status === 404) {
          setLoading(false);
          nav.navigate('Welcome', { phone: mobile });
          return;
        }
        setError((e as Error).message || 'Invalid code. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [code, mobile, nav, setBackendSession],
  );

  // A single hidden input owns the whole code, so typing, pasting and — most
  // importantly — Backspace all behave natively across every digit. (The old
  // six-input design juggled focus on each keypress, which was unreliable:
  // Backspace would only clear one box and then get stuck.)
  const onChangeCode = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(0, OTP_LEN);
    setCode(cleaned);
    if (error) setError(null);
    if (cleaned.length === OTP_LEN) void submit(cleaned);
  };

  const resend = async () => {
    if (resendSec > 0 || resending) return;
    setResending(true);
    try {
      await initiateOtp(mobile);
      setCode('');
      setError(null);
      setResendSec(RESEND_TOTAL_SEC);
      setResendNonce((n) => n + 1);
      inputRef.current?.focus();
    } catch (e) {
      setError((e as Error).message || 'Unable to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <BrandLogo size={22} />
        <View style={styles.avatar}>
          <User2 size={18} color="#0E1A24" />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Verify Your Identity</Text>
          <Text style={styles.body}>
            We've sent a 6-digit security code to your registered mobile number.
          </Text>

          {/* OTP card */}
          <View style={styles.card}>
            <Pressable style={styles.otpRow} onPress={() => inputRef.current?.focus()}>
              {Array.from({ length: OTP_LEN }, (_, i) => {
                const d = code.charAt(i);
                const focused = i === code.length && code.length < OTP_LEN;
                return (
                  <View
                    key={i}
                    style={[
                      styles.otpBox,
                      focused ? { borderColor: BRAND, borderWidth: 1.5 } : null,
                      error ? { borderColor: '#E0324A', borderWidth: 1.5 } : null,
                    ]}
                  >
                    {d ? (
                      <Text style={styles.otpDigit}>{d}</Text>
                    ) : (
                      <View style={styles.otpDot} />
                    )}
                  </View>
                );
              })}

              {/* Single hidden input that owns the entire code. It sits on top
                  of the boxes (transparent text) so Backspace deletes digits
                  natively, right-to-left, with no per-box focus juggling. */}
              <TextInput
                ref={inputRef}
                value={code}
                onChangeText={onChangeCode}
                keyboardType="number-pad"
                style={styles.codeInput}
                maxLength={OTP_LEN}
                textContentType="oneTimeCode"
                autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                caretHidden
              />
            </Pressable>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {/* Resend */}
            <View style={styles.resendBlock}>
              <View style={styles.resendRow}>
                <View style={styles.clockBadge}>
                  <Clock size={14} color="#FFFFFF" />
                </View>
                <Text style={styles.resendText}>
                  Resend in{' '}
                  <Text style={styles.resendCounter}>
                    {formatSec(resendSec)}
                  </Text>
                </Text>
              </View>
              <Pressable
                onPress={() => void resend()}
                disabled={resendSec > 0 || resending}
                hitSlop={8}
              >
                <View style={styles.resendLinkWrap}>
                  <Text
                    style={[
                      styles.resendLink,
                      {
                        color: resendSec > 0 ? '#A5AEB9' : BRAND,
                      },
                    ]}
                  >
                    {resending ? 'Sending…' : 'Resend OTP'}
                  </Text>
                  <View
                    style={[
                      styles.resendUnderline,
                      { backgroundColor: resendSec > 0 ? '#CFD4DB' : BRAND },
                    ]}
                  />
                </View>
              </Pressable>
            </View>

            {/* Verify CTA */}
            <Pressable
              onPress={() => void submit()}
              disabled={loading || code.length !== OTP_LEN}
              style={({ pressed }) => [
                styles.cta,
                {
                  backgroundColor: code.length === OTP_LEN ? BRAND_BRIGHT : '#C2EBD5',
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text style={styles.ctaText}>{loading ? 'Verifying…' : 'Verify Code'}</Text>
              {!loading ? <ArrowRight size={18} color="#0E1A24" strokeWidth={2.5} /> : null}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function formatSec(s: number): string {
  const mm = Math.floor(s / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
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
    backgroundColor: '#E1C9A8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 28,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    color: TEXT_PRIMARY,
    letterSpacing: -0.6,
  },
  body: {
    marginTop: 10,
    fontSize: 14.5,
    lineHeight: 22,
    color: TEXT_BODY,
  },

  card: {
    marginTop: 26,
    backgroundColor: CARD_BG,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 2,
  },

  // OTP row
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#EEF1F5',
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  otpDigit: {
    fontSize: 22,
    fontWeight: '800',
    color: TEXT_PRIMARY,
  },
  otpDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#8A94A6',
  },
  codeInput: {
    // Transparent input layered over the full row of boxes; captures all
    // keystrokes (incl. Backspace) while the boxes above render the digits.
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    color: 'transparent',
  },
  errorText: {
    color: '#E0324A',
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
    fontWeight: '600',
  },

  // Resend
  resendBlock: {
    marginTop: 18,
    alignItems: 'center',
    gap: 8,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clockBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0E1A24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendText: {
    fontSize: 14,
    color: TEXT_BODY,
    fontWeight: '500',
  },
  resendCounter: {
    color: TEXT_PRIMARY,
    fontWeight: '700',
  },
  resendLinkWrap: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  resendLink: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  resendUnderline: {
    marginTop: 2,
    width: '100%',
    minWidth: 84,
    height: 2,
    borderRadius: 2,
  },

  // CTA
  cta: {
    marginTop: 20,
    height: 58,
    borderRadius: 16,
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
});
