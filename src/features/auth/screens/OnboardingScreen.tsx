import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, BatteryCharging, BellRing, Leaf } from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import { useAuthStore } from '@/store/authStore';
import type { AuthStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Onboarding'>;

const BRAND = '#0FA874';
const BRAND_DEEP = '#0A7A55';
const BG = '#F5F7FA';
const TEXT_PRIMARY = '#0E1A24';
const TEXT_BODY = '#5B6673';

const { width: SCREEN_W } = Dimensions.get('window');

type Slide = {
  key: string;
  illustration: 'health' | 'alerts' | 'savings';
  titleLead: string;
  titleAccent?: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    key: 'health',
    illustration: 'health',
    titleLead: 'Monitor Battery',
    titleAccent: 'Health',
    body:
      'Advanced telemetry for your EV battery. Extend lifespan with precision thermal and cycle monitoring.',
  },
  {
    key: 'alerts',
    illustration: 'alerts',
    titleLead: 'Stay Ahead',
    titleAccent: 'with Alerts',
    body:
      'Get real-time notifications for battery health and maintenance. Avoid unexpected downtime with proactive service booking.',
  },
  {
    key: 'savings',
    illustration: 'savings',
    titleLead: 'Maximize Your',
    titleAccent: 'Savings',
    body:
      'Track your charging efficiency and reduce operational costs. Our smart analytics help you get the most out of every charge.',
  },
];

export function OnboardingScreen() {
  const nav = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const complete = useAuthStore((s) => s.completeOnboarding);

  const listRef = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  indexRef.current = index;

  // Render the 3 slides repeated many times. FlatList virtualises off-screen
  // items so memory is unaffected. Since the user completes onboarding in
  // seconds, they never reach the end — which means we never have to wrap,
  // and there is no silent-snap step to cause a flicker.
  const LOOP_DATA = useMemo(() => {
    const REPEATS = 40; // 40 × 3 slides × 2.5s = ~5 minutes of runway
    const out: Slide[] = [];
    for (let rep = 0; rep < REPEATS; rep++) {
      for (let i = 0; i < SLIDES.length; i++) {
        const s = SLIDES[i];
        if (s) out.push(s);
      }
    }
    return out;
  }, []);

  const realIndex = index % SLIDES.length; // drives the pagination dots

  const finish = async () => {
    await complete();
    nav.replace('PhoneEntry');
  };

  // Auto-advance every 2.5s — forward only, continuous. No wraps, no snaps.
  useEffect(() => {
    const interval = setInterval(() => {
      const current = indexRef.current;
      const nextIdx = current + 1;
      if (nextIdx >= LOOP_DATA.length) {
        clearInterval(interval);
        return;
      }
      listRef.current?.scrollToIndex({ index: nextIdx, animated: true });
    }, 2500);
    return () => clearInterval(interval);
  }, [LOOP_DATA.length]);

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (i !== index) setIndex(i);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <BrandLogo size={22} />
        <Pressable onPress={() => void finish()} hitSlop={10}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      {/* Swipeable slides */}
      <FlatList
        ref={listRef}
        data={LOOP_DATA}
        keyExtractor={(s, i) => `${s.key}-${i}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, i) => ({
          length: SCREEN_W,
          offset: SCREEN_W * i,
          index: i,
        })}
        initialNumToRender={3}
        windowSize={3}
        maxToRenderPerBatch={3}
        removeClippedSubviews
        renderItem={({ item }) => <SlideView slide={item} />}
      />

      {/* Pagination */}
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.key}
            style={[
              styles.dot,
              i === realIndex
                ? { width: 22, backgroundColor: BRAND }
                : { backgroundColor: '#D4DAE1' },
            ]}
          />
        ))}
      </View>

      {/* CTA */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
        <Pressable
          onPress={() => void finish()}
          style={({ pressed }) => [
            styles.cta,
            styles.ctaBrand,
            pressed && { opacity: 0.88 },
          ]}
        >
          <Text style={styles.ctaText}>Get Started</Text>
          <ArrowRight size={18} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.legal}>PRIVACY & DATA TERMS</Text>
      </View>
    </View>
  );
}

function SlideView({ slide }: { slide: Slide }) {
  return (
    <View style={[styles.slide, { width: SCREEN_W }]}>
      <Illustration kind={slide.illustration} />
      <Text style={styles.title}>
        {slide.titleLead}
        {slide.titleAccent ? '\n' : ''}
        {slide.titleAccent ? (
          <Text style={styles.titleAccent}>{slide.titleAccent}</Text>
        ) : null}
      </Text>
      <Text style={styles.body}>{slide.body}</Text>
    </View>
  );
}

function Illustration({ kind }: { kind: Slide['illustration'] }) {
  return (
    <View style={styles.illuCard}>
      <View style={styles.illuInner}>
        {kind === 'health' ? <HealthIllu /> : null}
        {kind === 'alerts' ? <AlertsIllu /> : null}
        {kind === 'savings' ? <SavingsIllu /> : null}
      </View>
    </View>
  );
}

function HealthIllu() {
  return (
    <View style={styles.illuTile}>
      <BatteryCharging size={44} color={BRAND} strokeWidth={2} />
      <View style={styles.healthBar}>
        <View style={styles.healthBarFill} />
      </View>
      <Text style={styles.illuCaption}>OPTIMAL STATUS</Text>
    </View>
  );
}

function AlertsIllu() {
  return (
    <View style={styles.alertsStack}>
      <View style={styles.alertPill}>
        <View style={styles.alertBellWrap}>
          <BellRing size={16} color={BRAND} strokeWidth={2.2} fill={BRAND} />
        </View>
        <View style={styles.alertBar} />
      </View>
      <View style={[styles.alertPill, styles.alertPillLive]}>
        <View style={styles.alertCheck}>
          <Text style={styles.alertCheckMark}>✓</Text>
        </View>
        <View style={styles.alertBarLive} />
      </View>
      <Text style={[styles.illuCaption, styles.alertsCaption]}>HEALTH OPTIMAL</Text>
    </View>
  );
}

function SavingsIllu() {
  return (
    <View style={styles.savingsWrap}>
      <View style={styles.savingsChip}>
        <View style={styles.savingsLeaf}>
          <Leaf size={14} color={BRAND} strokeWidth={2.2} />
        </View>
        <View>
          <Text style={styles.savingsLabel}>EFFICIENCY</Text>
          <Text style={styles.savingsValue}>+18.4%</Text>
        </View>
      </View>
      <View style={styles.savingsBar}>
        <Text style={styles.savingsBarText}>OPTIMIZATION ACTIVE</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  skip: { fontSize: 15, color: TEXT_BODY, fontWeight: '500' },

  slide: {
    paddingHorizontal: 26,
    alignItems: 'center',
  },
  illuCard: {
    width: '100%',
    aspectRatio: 0.92,
    maxHeight: 360,
    borderRadius: 26,
    backgroundColor: '#1B2735',
    padding: 22,
    justifyContent: 'center',
    alignItems: 'center',
    // Soft green glow (iOS)
    shadowColor: '#22c55e',
    shadowOpacity: 0.10,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 40,
    // Android: elevation + matching shadowColor
    elevation: 8,
    marginTop: 8,
  },
  illuInner: {
    width: '86%',
    aspectRatio: 1,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },

  // Health illustration
  illuTile: {
    alignItems: 'center',
    gap: 12,
  },
  healthBar: {
    width: 120,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5ECF1',
    overflow: 'hidden',
  },
  healthBarFill: {
    width: '65%',
    height: 8,
    backgroundColor: BRAND,
  },
  illuCaption: {
    color: BRAND_DEEP,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },

  // Alerts illustration
  alertsStack: {
    width: '100%',
    gap: 12,
    alignItems: 'center',
  },
  alertPill: {
    width: '100%',
    backgroundColor: '#0E1A24',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertPillLive: {
    backgroundColor: '#0C2B22',
  },
  alertBellWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(34, 200, 145, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  alertBarLive: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: BRAND,
  },
  alertCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertCheckMark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  alertsCaption: {
    marginTop: 4,
  },

  // Savings illustration
  savingsWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
  },
  savingsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-end',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 2,
  },
  savingsLeaf: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 168, 116, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savingsLabel: {
    fontSize: 9,
    letterSpacing: 1.2,
    color: TEXT_BODY,
    fontWeight: '700',
  },
  savingsValue: {
    fontSize: 16,
    color: TEXT_PRIMARY,
    fontWeight: '800',
  },
  savingsBar: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  savingsBarText: {
    color: BRAND,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },

  // Title/body
  title: {
    marginTop: 34,
    fontSize: 30,
    lineHeight: 36,
    textAlign: 'center',
    color: TEXT_PRIMARY,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  titleAccent: {
    color: BRAND_DEEP,
    fontWeight: '800',
  },
  body: {
    marginTop: 14,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: TEXT_BODY,
    fontWeight: '500',
    paddingHorizontal: 8,
  },

  // Dots
  dots: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 18,
  },
  dot: {
    height: 6,
    width: 6,
    borderRadius: 3,
  },

  // Footer CTA
  footer: {
    paddingHorizontal: 22,
    paddingTop: 18,
    alignItems: 'center',
    gap: 16,
  },
  cta: {
    width: '100%',
    height: 56,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaBrand: { backgroundColor: BRAND },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  legal: {
    color: TEXT_BODY,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
});
