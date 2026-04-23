import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';
import type { BatteryStatus, LoadDetectionCode } from '@/types/domain';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  loadDetection: LoadDetectionCode;
  status: BatteryStatus;
};

export type Intensity = 'none' | 'low' | 'medium' | 'high';

/**
 * Load Status — visualised as a live "current-flow" sine wave.
 *
 * The waveform's amplitude, frequency, and sweep speed scale with the four
 * intensity levels (None / Low / Medium / High). At rest (None) the line is
 * flat; at High it's tall, tight, and fast — reading at a glance like
 * current actually flowing through the pack.
 *
 * The four intensities are derived from the BMS `Load_detection_Status` and
 * pack `status` (same mapping as before). The visual is fully theme-driven.
 */
export function LoadStatusCard({ loadDetection, status }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);

  const intensity = useMemo(
    () => deriveIntensity(loadDetection, status),
    [loadDetection, status],
  );
  const config = INTENSITY_CONFIG[intensity];
  const accent = config.colorKey
    ? theme.colors[config.colorKey]
    : theme.colors.textMuted;

  return (
    <Card style={styles.card}>
      <Text style={[styles.eyebrow, { color: theme.colors.brand }]}>
        LOAD STATUS
      </Text>

      {/* Big level readout */}
      <View style={styles.levelBlock}>
        <Text
          style={[styles.level, { color: accent }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {config.label}
        </Text>
        <View style={styles.dotsRow}>
          {INTENSITY_ORDER.map((lvl, i) => {
            const filled = i <= INTENSITY_ORDER.indexOf(intensity);
            return (
              <View
                key={lvl}
                style={[
                  styles.dot,
                  {
                    backgroundColor: filled ? accent : theme.colors.border,
                    width: filled ? 18 : 6,
                  },
                ]}
              />
            );
          })}
        </View>
      </View>

      {/* Waveform */}
      <View
        style={[
          styles.waveFrame,
          {
            backgroundColor: theme.colors.bg,
            borderColor: theme.colors.border,
          },
        ]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width - 24)}
      >
        {width > 0 ? (
          <Wave width={width} accent={accent} config={config} />
        ) : null}
      </View>
    </Card>
  );
}

// -------- Waveform --------

const WAVE_HEIGHT = 78;
const STEP = 4; // x sampling interval in dp; lower = smoother but more cost.

function Wave({
  width,
  accent,
  config,
}: {
  width: number;
  accent: string;
  config: IntensityConfig;
}) {
  const phase = useSharedValue(0);
  const amplitude = useSharedValue(0); // tweens between intensity levels

  const targetAmp = config.amplitude;
  const targetFreq = config.frequency;
  const targetSpeed = config.speed;

  // Tween amplitude smoothly when intensity changes (no jarring snap).
  useEffect(() => {
    amplitude.value = withTiming(targetAmp, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, [targetAmp, amplitude]);

  // Sweep loop drives `phase` (0 → 2π) at a speed determined by intensity.
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled || reduceMotion || targetSpeed === 0) {
        cancelAnimation(phase);
        phase.value = 0;
        return;
      }
      // Lower duration = faster sweep. Scale by intensity speed (0.5..1.5).
      const duration = Math.round(2400 / targetSpeed);
      phase.value = 0;
      phase.value = withRepeat(
        withTiming(Math.PI * 2, { duration, easing: Easing.linear }),
        -1,
        false,
      );
    });
    return () => {
      cancelled = true;
      cancelAnimation(phase);
    };
  }, [targetSpeed, phase]);

  // Sample the sine into a path string each frame on the UI thread.
  const animatedProps = useAnimatedProps(() => {
    const cx = WAVE_HEIGHT / 2;
    const amp = amplitude.value * (WAVE_HEIGHT * 0.36);
    const k = (Math.PI * 2 * targetFreq) / Math.max(1, width);
    const phi = phase.value;

    let d = '';
    for (let x = 0; x <= width; x += STEP) {
      const y = cx + Math.sin(x * k + phi) * amp;
      d += (x === 0 ? 'M ' : ' L ') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return { d };
  });

  // Soft area-fill mirror of the wave, baseline at the bottom.
  const animatedFillProps = useAnimatedProps(() => {
    const cx = WAVE_HEIGHT / 2;
    const amp = amplitude.value * (WAVE_HEIGHT * 0.36);
    const k = (Math.PI * 2 * targetFreq) / Math.max(1, width);
    const phi = phase.value;

    let d = '';
    for (let x = 0; x <= width; x += STEP) {
      const y = cx + Math.sin(x * k + phi) * amp;
      d += (x === 0 ? 'M ' : ' L ') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    d += ` L ${width.toFixed(1)} ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`;
    return { d };
  });

  return (
    <Svg width={width} height={WAVE_HEIGHT}>
      <Defs>
        <LinearGradient id="loadFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={accent} stopOpacity={0.22} />
          <Stop offset="1" stopColor={accent} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <AnimatedPath animatedProps={animatedFillProps} fill="url(#loadFill)" />
      <AnimatedPath
        animatedProps={animatedProps}
        stroke={accent}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

// -------- Derivation + config --------

const INTENSITY_ORDER: Intensity[] = ['none', 'low', 'medium', 'high'];

type IntensityConfig = {
  label: string;
  /** Sine amplitude, 0..1 (1 = fills available height). */
  amplitude: number;
  /** Visible cycles across the card width. */
  frequency: number;
  /** Animation speed multiplier; 0 disables motion. */
  speed: number;
  /** Theme palette key for the accent color. */
  colorKey: 'positive' | 'warning' | 'danger' | null;
};

const INTENSITY_CONFIG: Record<Intensity, IntensityConfig> = {
  none: {
    label: 'No Load',
    amplitude: 0,
    frequency: 1,
    speed: 0,
    colorKey: null,
  },
  low: {
    label: 'Low',
    amplitude: 0.35,
    frequency: 2,
    speed: 0.5,
    colorKey: 'positive',
  },
  medium: {
    label: 'Medium',
    amplitude: 0.7,
    frequency: 3,
    speed: 0.9,
    colorKey: 'warning',
  },
  high: {
    label: 'High',
    amplitude: 1,
    frequency: 4.5,
    speed: 1.4,
    colorKey: 'danger',
  },
};

function deriveIntensity(
  load: LoadDetectionCode,
  status: BatteryStatus,
): Intensity {
  if (load === 'BOTH') return 'high';
  if (load === 'LOAD') return status === 'DSCHG' ? 'medium' : 'low';
  return 'none';
}

// -------- Styles --------

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
  },

  levelBlock: {
    alignItems: 'flex-start',
    gap: 10,
  },
  level: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },

  waveFrame: {
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
