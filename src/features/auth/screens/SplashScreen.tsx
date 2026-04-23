import { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAuthStore } from '@/store/authStore';
import type { AuthStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Splash'>;

const BG = '#0B1D2E';
const BG_SOFT = '#0F2A3F';
const BRAND = '#22C891';
const MUTED = 'rgba(200, 220, 215, 0.55)';

const FILL_TRACK_WIDTH = 140;
const SPLASH_HOLD_MS = 2000;

export function SplashScreen() {
  const nav = useNavigation<Nav>();
  const hydrated = useAuthStore((s) => s.hydrated);

  const tileScale = useSharedValue(0.7);
  const tileOpacity = useSharedValue(0);
  const fillProgress = useSharedValue(0);
  const wordOpacity = useSharedValue(0);
  const wordY = useSharedValue(14);

  // Refs guard against stale closures and double-navigation on reload.
  const didNavigateRef = useRef(false);
  const navRef = useRef(nav);
  navRef.current = nav;

  // Run animations exactly once per mount. Explicitly reset shared values
  // first so Fast Refresh / remount starts from a deterministic state.
  useEffect(() => {
    cancelAnimation(tileScale);
    cancelAnimation(tileOpacity);
    cancelAnimation(fillProgress);
    cancelAnimation(wordOpacity);
    cancelAnimation(wordY);

    tileScale.value = 0.7;
    tileOpacity.value = 0;
    fillProgress.value = 0;
    wordOpacity.value = 0;
    wordY.value = 14;

    tileOpacity.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
    tileScale.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    fillProgress.value = withDelay(
      220,
      withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }),
    );
    wordOpacity.value = withDelay(480, withTiming(1, { duration: 420 }));
    wordY.value = withDelay(480, withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }));

    return () => {
      cancelAnimation(tileScale);
      cancelAnimation(tileOpacity);
      cancelAnimation(fillProgress);
      cancelAnimation(wordOpacity);
      cancelAnimation(wordY);
    };
    // Shared values are stable refs; intentional single-run effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Schedule the splash → onboarding navigation once storage is hydrated.
  // `token` is read lazily inside the timer so mid-wait auth changes don't
  // cancel/re-schedule this timer. RootNavigator handles the token branch.
  useEffect(() => {
    if (!hydrated || didNavigateRef.current) return;
    const timer = setTimeout(() => {
      if (didNavigateRef.current) return;
      const { token } = useAuthStore.getState();
      if (token) {
        // RootNavigator will swap to Main as soon as token is truthy.
        return;
      }
      didNavigateRef.current = true;
      navRef.current.replace('Onboarding');
    }, SPLASH_HOLD_MS);
    return () => clearTimeout(timer);
  }, [hydrated]);

  const tileAnim = useAnimatedStyle(() => ({
    opacity: tileOpacity.value,
    transform: [{ scale: tileScale.value }],
  }));
  const fillAnim = useAnimatedStyle(() => ({
    width: FILL_TRACK_WIDTH * fillProgress.value,
  }));
  const wordAnim = useAnimatedStyle(() => ({
    opacity: wordOpacity.value,
    transform: [{ translateY: wordY.value }],
  }));

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Soft radial-like glow behind the tile */}
      <View style={styles.bgGlow} pointerEvents="none" />

      <View style={styles.center}>
        <Animated.View style={[styles.logoWrap, tileAnim]}>
          <Image
            source={require('../../../../assets/brand/turnovolt-logo.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Turnovolt"
          />
        </Animated.View>

        <Animated.View style={[styles.wordmarkBlock, wordAnim]}>
          <Text style={styles.tagline}>PRECISION MANAGEMENT SYSTEMS</Text>
        </Animated.View>

        {/* Fill bar anchored beneath the tile — animates 0→100% as brand reveal */}
        <View style={styles.fillTrack}>
          <Animated.View style={[styles.fillBar, fillAnim]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  bgGlow: {
    position: 'absolute',
    top: '28%',
    alignSelf: 'center',
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: BG_SOFT,
    opacity: 0.7,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 280,
    height: Math.round((280 * 255) / 1600),
  },
  wordmarkBlock: {
    marginTop: 22,
    alignItems: 'center',
  },
  tagline: {
    marginTop: 10,
    color: MUTED,
    fontSize: 12,
    letterSpacing: 3.5,
    fontWeight: '500',
  },
  fillTrack: {
    marginTop: 36,
    width: FILL_TRACK_WIDTH,
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  fillBar: {
    height: 2,
    backgroundColor: BRAND,
  },
});
