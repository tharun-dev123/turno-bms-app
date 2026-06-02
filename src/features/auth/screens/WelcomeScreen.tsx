import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, BatteryCharging, Bus, ExternalLink, Wallet } from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import type { AuthStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Welcome'>;

const TURNO_URL = 'https://www.turnoev.com/';

const BG = '#F5F7FA';
const HEADER_BG = '#0E1A24';
const CARD_BG = '#FFFFFF';
const BRAND = '#0FA874';
const BRAND_BRIGHT = '#17C96A';
const TEXT_PRIMARY = '#0E1A24';
const TEXT_BODY = '#5B6673';

type Service = {
  icon: 'wallet' | 'battery' | 'bus';
  title: string;
  body: string;
};

// Sourced from turnoev.com — Turno is a battery-intelligence & lifecycle company
// for commercial EVs in India.
const SERVICES: Service[] = [
  {
    icon: 'wallet',
    title: 'EV financing for drivers',
    body: 'Lower interest rates, longer tenures and a buyback guarantee — up to 30% lower cost of ownership.',
  },
  {
    icon: 'bus',
    title: 'Fleet leasing',
    body: 'Electric vehicles for fleet operators with zero upfront capex. Turno handles charging, maintenance and buyback.',
  },
  {
    icon: 'battery',
    title: 'Battery intelligence',
    body: "Grade-A second-life EV batteries repurposed as energy storage — 80% value recovery, 30% cheaper than new.",
  },
];

export function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<Nav>();

  const openSite = () => {
    void Linking.openURL(TURNO_URL);
  };

  const backToLogin = () => {
    // Return to the start of the auth flow so the user can try another number.
    nav.navigate('PhoneEntry');
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <BrandLogo size={22} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.badge}>
          <Text style={styles.badgeText}>WELCOME</Text>
        </View>

        <Text style={styles.title}>
          India's Battery Intelligence platform for{'\n'}
          <Text style={styles.titleAccent}>commercial EVs</Text>
        </Text>
        <Text style={styles.body}>
          This number isn't registered with Turno yet — but here's what we do.
          Turno powers the financing, charging and battery lifecycle behind India's
          commercial electric vehicles.
        </Text>

        {/* Services */}
        <View style={styles.card}>
          {SERVICES.map((s, i) => (
            <View key={s.title} style={[styles.row, i > 0 && styles.rowDivider]}>
              <View style={styles.iconWrap}>
                <ServiceIcon kind={s.icon} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{s.title}</Text>
                <Text style={styles.rowBody}>{s.body}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Learn more */}
        <Pressable
          onPress={openSite}
          style={({ pressed }) => [styles.cta, { opacity: pressed ? 0.9 : 1 }]}
        >
          <ExternalLink size={18} color="#0E1A24" strokeWidth={2.5} />
          <Text style={styles.ctaText}>Learn more at turnoev.com</Text>
          <ArrowRight size={18} color="#0E1A24" strokeWidth={2.5} />
        </Pressable>

        {/* Back to login */}
        <Pressable onPress={backToLogin} hitSlop={8} style={styles.backWrap}>
          <Text style={styles.backText}>Back to login</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function ServiceIcon({ kind }: { kind: Service['icon'] }) {
  if (kind === 'wallet') return <Wallet size={20} color={BRAND} strokeWidth={2.2} />;
  if (kind === 'bus') return <Bus size={20} color={BRAND} strokeWidth={2.2} />;
  return <BatteryCharging size={20} color={BRAND} strokeWidth={2.2} />;
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: HEADER_BG,
    paddingHorizontal: 22,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 28,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(15, 168, 116, 0.12)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 16,
  },
  badgeText: {
    color: BRAND,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: TEXT_PRIMARY,
    letterSpacing: -0.5,
  },
  titleAccent: {
    color: BRAND,
    fontWeight: '800',
  },
  body: {
    marginTop: 12,
    fontSize: 14.5,
    lineHeight: 22,
    color: TEXT_BODY,
  },

  card: {
    marginTop: 24,
    backgroundColor: CARD_BG,
    borderRadius: 20,
    padding: 6,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 14,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: '#EEF1F5',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 168, 116, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  rowBody: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 19,
    color: TEXT_BODY,
  },

  cta: {
    marginTop: 28,
    height: 58,
    borderRadius: 16,
    backgroundColor: BRAND_BRIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    color: '#0E1A24',
    fontSize: 15.5,
    fontWeight: '800',
  },
  backWrap: {
    marginTop: 18,
    alignItems: 'center',
  },
  backText: {
    color: TEXT_BODY,
    fontSize: 15,
    fontWeight: '700',
  },
});
