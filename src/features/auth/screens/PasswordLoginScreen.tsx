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
import { ArrowRight, ChevronLeft, ShieldCheck } from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import { BackendError } from '@/lib/api/backendClient';
import { loginWithPassword } from '@/lib/api/backendEndpoints';
import { connectWebSocket } from '@/lib/api/wsClient';
import { useAuthStore } from '@/store/authStore';
import type { AuthStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'PasswordLogin'>;

const BG = '#F5F7FA';
const HEADER_BG = '#0E1A24';
const TEXT_PRIMARY = '#0E1A24';
const TEXT_BODY = '#5B6673';
const INPUT_BG = '#ECEFF3';
const BRAND = '#0FA874';
const BRAND_BRIGHT = '#17C96A';

export function PasswordLoginScreen() {
  const nav = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const setBackendSession = useAuthStore((s) => s.setBackendSession);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const valid = username.trim().length > 0 && password.length > 0;

  const submit = async () => {
    if (!valid || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await loginWithPassword(username.trim(), password);
      await setBackendSession({
        token: res.token,
        role: res.role,
        uuid: res.uuid,
      });
      connectWebSocket(res.token).catch((err) => console.warn('[ws] connect after login failed', err));
      // RootNavigator switches on `token` — no manual navigation needed.
    } catch (e) {
      if (e instanceof BackendError && (e.status === 401 || e.status === 400)) {
        setError('Invalid username or password');
      } else {
        setError((e as Error).message || 'Login failed. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable
          onPress={() => nav.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backBtn}
          hitSlop={10}
        >
          <ChevronLeft size={20} color="#FFFFFF" />
        </Pressable>
        <BrandLogo size={22} />
        <View style={{ width: 28 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.iconBlob}>
            <ShieldCheck size={28} color={BRAND} strokeWidth={2.2} />
          </View>

          <View style={styles.form}>
            <Text style={styles.formTitle}>Sign in</Text>
            <Text style={styles.formBody}>
              Use your username and password issued by your administrator.
            </Text>

            <Text style={styles.label}>Username</Text>
            <View
              style={[
                styles.inputRow,
                error
                  ? { borderColor: '#E0324A', borderWidth: 1 }
                  : { borderColor: 'transparent', borderWidth: 1 },
              ]}
            >
              <TextInput
                value={username}
                onChangeText={(v) => {
                  setUsername(v);
                  if (error) setError(null);
                }}
                placeholder="vendor.example"
                placeholderTextColor="#9AA3AE"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                returnKeyType="next"
              />
            </View>

            <Text style={styles.label}>Password</Text>
            <View
              style={[
                styles.inputRow,
                error
                  ? { borderColor: '#E0324A', borderWidth: 1 }
                  : { borderColor: 'transparent', borderWidth: 1 },
              ]}
            >
              <TextInput
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (error) setError(null);
                }}
                placeholder="••••••••"
                placeholderTextColor="#9AA3AE"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>

          <View style={{ flex: 1 }} />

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
              <Text style={styles.ctaText}>
                {loading ? 'Signing in…' : 'Login'}
              </Text>
              {!loading ? (
                <ArrowRight size={18} color="#0E1A24" strokeWidth={2.5} />
              ) : null}
            </Pressable>

            <Pressable onPress={() => nav.goBack()} hitSlop={6}>
              <Text style={styles.altText}>
                Back to <Text style={styles.altLink}>phone login</Text>
              </Text>
            </Pressable>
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
  backBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  iconBlob: {
    marginTop: 28,
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(15, 168, 116, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { marginTop: 22 },
  formTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: TEXT_PRIMARY,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  formBody: {
    fontSize: 14,
    lineHeight: 20,
    color: TEXT_BODY,
    marginTop: 6,
    textAlign: 'center',
  },
  label: {
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '700',
    color: TEXT_BODY,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: INPUT_BG,
    borderRadius: 12,
    height: 56,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    color: TEXT_PRIMARY,
    fontWeight: '600',
    height: '100%',
  },
  errorText: {
    color: '#E0324A',
    fontSize: 12,
    marginTop: 10,
    marginLeft: 4,
    fontWeight: '500',
  },
  footer: {
    paddingTop: 18,
    alignItems: 'center',
    gap: 14,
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
  altText: {
    fontSize: 13,
    color: TEXT_BODY,
  },
  altLink: {
    color: BRAND,
    fontWeight: '700',
  },
});
