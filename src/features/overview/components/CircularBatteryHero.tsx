import { useEffect, useMemo } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Path,
  Rect,
} from 'react-native-svg';

import { AnimatedNumber } from '@/components/AnimatedNumber';
import type { BatteryStatus } from '@/types/domain';

const AnimatedG = Animated.createAnimatedComponent(G);

export type CircularBatteryHeroProps = {
  /** 0..100 */
  soc: number;
  status: BatteryStatus;
  /** Optional diameter; defaults to 220. */
  size?: number;
};

const DEFAULT_SIZE = 220;
const RING_THICKNESS = 6;
const WAVE_AMP = 8;
const WAVE_POINTS = 28;

/**
 * Circular battery hero.
 *
 *   - Dark circular shell with a brand-coloured ring stroke.
 *   - Animated wave fill at the bottom — the "water level" reflects SoC.
 *   - Horizontal wave translation loops while the pack is active
 *     (CHARGING / DISCHARGING) and pauses at IDLE to avoid decorative motion,
 *     matching the animation rules in the requirements doc.
 *   - Centre: animated SoC count-up + status label in a brand-green.
 */
export function CircularBatteryHero({
  soc,
  status,
  size = DEFAULT_SIZE,
}: CircularBatteryHeroProps) {
  const radius = size / 2;
  const innerRadius = radius - RING_THICKNESS;
  const clipped = size - RING_THICKNESS * 2;

  const clamped = Math.max(0, Math.min(100, soc));

  // Water level: 0 (empty, bottom) → 1 (full, top) of the clipped region.
  const waterLevel = useSharedValue(0);
  // Horizontal phase — animated on the UI thread while active.
  const phase = useSharedValue(0);

  useEffect(() => {
    waterLevel.value = withTiming(clamped / 100, {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, waterLevel]);

  useEffect(() => {
    const active = status === 'CHG' || status === 'DSCHG';
    if (!active) {
      cancelAnimation(phase);
      phase.value = 0;
      return;
    }
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled || reduceMotion) return;
      phase.value = 0;
      phase.value = withRepeat(
        withTiming(1, {
          duration: status === 'CHG' ? 2600 : 3400,
          easing: Easing.linear,
        }),
        -1,
        false,
      );
    });
    return () => {
      cancelled = true;
      cancelAnimation(phase);
      phase.value = 0;
    };
  }, [status, phase]);

  const waveColor = useMemo(() => {
    if (clamped < 20) return '#EF4444';
    if (clamped < 40) return '#F59E0B';
    return '#22C55E';
  }, [clamped]);
  const waveColorSoft = useMemo(
    () => hexToRgba(waveColor, 0.35),
    [waveColor],
  );

  // Pre-render a static 2-period wave path wider than the circle, then
  // translate it horizontally so the loop is seamless on the UI thread.
  const { wavePathD, waveWidth, waveCenterY } = useMemo(() => {
    const widthBand = clipped;
    const width = widthBand * 2; // two cycles, so translation wraps cleanly
    const centerY = 0;
    const pts: string[] = [];
    const freq = 2; // 2 full waves across `width`
    for (let i = 0; i <= WAVE_POINTS; i++) {
      const t = i / WAVE_POINTS;
      const x = t * width;
      const y = centerY + Math.sin(t * freq * Math.PI * 2) * WAVE_AMP;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
    }
    // Close down to fill area
    pts.push(`L ${width} ${clipped}`);
    pts.push(`L 0 ${clipped}`);
    pts.push('Z');
    return {
      wavePathD: pts.join(' '),
      waveWidth: width,
      waveCenterY: centerY,
    };
  }, [clipped]);

  // Animated group translate: wave shifts horizontally + vertically
  // (vertical = mapped water level). Using the `x` / `y` numeric props on
  // <G> instead of a `transform` string — the string form is not supported
  // by the Android native SVG bridge and throws a cast error.
  const waveAnimatedProps = useAnimatedProps(() => {
    const tx = -phase.value * (waveWidth / 2); // shift by one period
    const ty = clipped * (1 - waterLevel.value); // higher level → smaller offset
    return {
      x: RING_THICKNESS + tx,
      y: RING_THICKNESS + ty,
    } as never;
  });

  // Secondary wave: offset phase + different amplitude for depth.
  const waveAnimatedPropsBack = useAnimatedProps(() => {
    const tx = -phase.value * (waveWidth / 2) + waveWidth / 4;
    const ty = clipped * (1 - waterLevel.value) + WAVE_AMP * 0.5;
    return {
      x: RING_THICKNESS + tx,
      y: RING_THICKNESS + ty,
    } as never;
  });

  useDerivedValue(() => phase.value); // keep hook stable for future use

  const statusLabel =
    status === 'IDLE'
      ? 'IDLE'
      : status === 'CHG'
      ? 'CHARGING'
      : 'DISCHARGING';

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <ClipPath id="socClip">
            <Circle cx={radius} cy={radius} r={innerRadius} />
          </ClipPath>
        </Defs>

        {/* Circle background */}
        <Circle
          cx={radius}
          cy={radius}
          r={innerRadius}
          fill="#0E1A24"
        />

        {/* Ring stroke (slight brand tint) */}
        <Circle
          cx={radius}
          cy={radius}
          r={innerRadius}
          fill="none"
          stroke="rgba(34, 200, 145, 0.28)"
          strokeWidth={2}
        />
        <Circle
          cx={radius}
          cy={radius}
          r={radius - 1}
          fill="none"
          stroke="rgba(34, 200, 145, 0.12)"
          strokeWidth={2}
        />

        {/* Wave fill, clipped to circle */}
        <G clipPath="url(#socClip)">
          <Rect
            x={RING_THICKNESS}
            y={RING_THICKNESS}
            width={clipped}
            height={clipped}
            fill="#0E1A24"
          />
          {/* Back wave (softer) */}
          <AnimatedG animatedProps={waveAnimatedPropsBack}>
            <Path d={wavePathD} fill={waveColorSoft} />
          </AnimatedG>
          {/* Front wave (solid) */}
          <AnimatedG animatedProps={waveAnimatedProps}>
            <Path d={wavePathD} fill={waveColor} />
          </AnimatedG>
        </G>
      </Svg>

      {/* Centre text overlay */}
      <View style={styles.centerOverlay} pointerEvents="none">
        <View style={styles.socRow}>
          <AnimatedNumber
            value={Math.round(clamped)}
            style={styles.socNumber}
          />
          <Text style={styles.socUnit}>%</Text>
        </View>
        <Text style={[styles.statusLabel, { color: waveColor }]}>
          {statusLabel}
        </Text>
      </View>
    </View>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const styles = StyleSheet.create({
  root: {
    alignSelf: 'center',
    position: 'relative',
  },
  centerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  socRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  socNumber: {
    color: '#FFFFFF',
    fontSize: 56,
    fontWeight: '800',
    letterSpacing: -1.5,
  },
  socUnit: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginLeft: 2,
  },
  statusLabel: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.2,
  },
});
