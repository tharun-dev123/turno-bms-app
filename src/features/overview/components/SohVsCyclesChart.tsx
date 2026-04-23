import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';

import { useTheme } from '@/theme';
import type { SohCyclesPoint } from '@/types/domain';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  /** Latest SoH (0..100) and total cycles. */
  soh: number;
  cycles: number;
  /** Optional precomputed series. When omitted, a mock declining trail is built. */
  data?: SohCyclesPoint[];
  /** Chart height in dp. */
  height?: number;
};

const PAD_LEFT = 8;
const PAD_RIGHT = 14;
const PAD_TOP = 22;
const PAD_BOTTOM = 22;

/**
 * SoH-vs-Cycles trend chart shown inside the Battery hero card.
 *
 * Replaces the two numeric "State of Health / Cycles" tiles with:
 *  - the same headline values at the top (kept for at-a-glance reading)
 *  - a smooth catmull-rom spline of SoH over Cycles
 *  - an animated stroke reveal (left → right) on mount
 *  - a pulsing brand-green marker at the current position with a callout
 *
 * Themed via `useTheme()` so it adapts to light/dark.
 */
export function SohVsCyclesChart({
  soh,
  cycles,
  data,
  height = 150,
}: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const reveal = useSharedValue(0);
  const pulse = useSharedValue(0);

  const series = useMemo(
    () => data ?? buildMockSohSeries(cycles, soh),
    [data, cycles, soh],
  );

  // Stroke reveal (left → right) on mount.
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      if (reduceMotion) {
        reveal.value = 1;
        return;
      }
      reveal.value = withTiming(1, {
        duration: 1100,
        easing: Easing.out(Easing.cubic),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [reveal]);

  // Marker pulse (subtle scale loop).
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled || reduceMotion) return;
      pulse.value = 0;
      pulse.value = withRepeat(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      );
    });
    return () => {
      cancelled = true;
      cancelAnimation(pulse);
      pulse.value = 0;
    };
  }, [pulse]);

  const geometry = useMemo(() => {
    if (width === 0 || series.length === 0) return null;

    const xs = series.map((p) => p.cycles);
    const ys = series.map((p) => p.soh);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    // Y axis: pin to [min(soh)-2, 100] so the current point sits near the top
    // when SoH is healthy, and the line still has visible vertical room when
    // there's drift.
    const minY = Math.max(0, Math.min(...ys) - 2);
    const maxY = 100;

    const innerW = Math.max(1, width - PAD_LEFT - PAD_RIGHT);
    const innerH = Math.max(1, height - PAD_TOP - PAD_BOTTOM);

    const x = (c: number) =>
      PAD_LEFT + ((c - minX) / Math.max(1, maxX - minX)) * innerW;
    const y = (s: number) =>
      PAD_TOP + (1 - (s - minY) / Math.max(0.001, maxY - minY)) * innerH;

    const pts = series.map((p) => ({ x: x(p.cycles), y: y(p.soh) }));

    return {
      pts,
      linePath: catmullRomPath(pts),
      fillPath: areaPath(pts, height - PAD_BOTTOM),
      gridY: { top: PAD_TOP, bottom: height - PAD_BOTTOM },
    };
  }, [series, width, height]);

  // Animated dasharray reveal — strokeDasharray is a fixed large value, the
  // dashoffset starts at the same length and tweens to 0.
  const DASH = 4000;
  const animatedLineProps = useAnimatedProps(() => ({
    strokeDasharray: DASH,
    strokeDashoffset: DASH * (1 - reveal.value),
  }));

  // Marker pulse halo
  const markerHaloProps = useAnimatedProps(() => ({
    r: 8 + pulse.value * 6,
    opacity: 0.35 - pulse.value * 0.25,
  }));

  const markerCoreStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ scale: 0.8 + reveal.value * 0.2 }],
  }));

  const calloutStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * 6 }],
  }));

  const last = geometry?.pts[geometry.pts.length - 1] ?? null;

  return (
    <View
      style={styles.root}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {/* Headline values — kept above the chart */}
      <View style={styles.headerRow}>
        <Headline
          label="STATE OF HEALTH"
          value={`${Math.round(soh)}%`}
          color={theme.colors.textPrimary}
        />
        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />
        <Headline
          label="CYCLES"
          value={String(cycles)}
          color={theme.colors.textPrimary}
        />
      </View>

      {width > 0 && geometry ? (
        <View style={{ width, height }}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="sohArea" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0"
                  stopColor={theme.colors.brand}
                  stopOpacity={0.32}
                />
                <Stop
                  offset="1"
                  stopColor={theme.colors.brand}
                  stopOpacity={0}
                />
              </LinearGradient>
            </Defs>

            {/* Top + bottom guide lines (very light) */}
            <Line
              x1={PAD_LEFT}
              y1={geometry.gridY.top}
              x2={width - PAD_RIGHT}
              y2={geometry.gridY.top}
              stroke={theme.colors.border}
              strokeWidth={StyleSheet.hairlineWidth}
            />
            <Line
              x1={PAD_LEFT}
              y1={geometry.gridY.bottom}
              x2={width - PAD_RIGHT}
              y2={geometry.gridY.bottom}
              stroke={theme.colors.border}
              strokeWidth={StyleSheet.hairlineWidth}
            />

            {/* Area fill */}
            <Path d={geometry.fillPath} fill="url(#sohArea)" />

            {/* Animated stroke */}
            <AnimatedPath
              d={geometry.linePath}
              stroke={theme.colors.brand}
              strokeWidth={2.6}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              animatedProps={animatedLineProps}
            />

            {/* Current marker — pulsing halo */}
            {last ? (
              <AnimatedCircle
                cx={last.x}
                cy={last.y}
                fill={theme.colors.brand}
                animatedProps={markerHaloProps}
              />
            ) : null}
          </Svg>

          {/* Marker core (View instead of Circle so we can use opacity-tween cleanly) */}
          {last ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.markerCore,
                {
                  left: last.x - 6,
                  top: last.y - 6,
                  borderColor: theme.colors.surface,
                  backgroundColor: theme.colors.brand,
                },
                markerCoreStyle,
              ]}
            />
          ) : null}

          {/* Callout pill */}
          {last ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.callout,
                calloutPositionFor(last, width, height),
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
                calloutStyle,
              ]}
            >
              <Text
                style={[
                  styles.calloutText,
                  { color: theme.colors.textPrimary },
                ]}
                numberOfLines={1}
              >
                Current:{' '}
                <Text style={{ color: theme.colors.brand, fontWeight: '800' }}>
                  {Math.round(soh)}% SoH
                </Text>
                {'  @  '}
                {cycles} cycles
              </Text>
            </Animated.View>
          ) : null}
        </View>
      ) : (
        <View style={{ width: '100%', height }} />
      )}

      {/* Axis hints */}
      <View style={styles.axisRow}>
        <Text style={[styles.axisLabel, { color: theme.colors.textMuted }]}>
          0 cycles
        </Text>
        <Text style={[styles.axisLabel, { color: theme.colors.textMuted }]}>
          {cycles} cycles
        </Text>
      </View>
    </View>
  );
}

// -------- Pieces --------

function Headline({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.headlineCol}>
      <Text style={[styles.headlineLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text style={[styles.headlineValue, { color }]}>{value}</Text>
    </View>
  );
}

// -------- Mock data --------

/**
 * Builds a plausible declining SoH-vs-Cycles trail for the given current
 * point. Used until the backend `/plants/:id/soh-cycles` endpoint ships.
 */
export function buildMockSohSeries(
  currentCycles: number,
  currentSoh: number,
  samples = 14,
): SohCyclesPoint[] {
  const start = Math.max(0, currentCycles - samples * 220);
  const step = (currentCycles - start) / Math.max(1, samples - 1);
  const out: SohCyclesPoint[] = [];
  for (let i = 0; i < samples; i++) {
    const cycles = Math.round(start + step * i);
    const t = i / Math.max(1, samples - 1);
    // Linear taper from ~100 down to current SoH, with mild jitter so the
    // line doesn't look perfectly straight.
    const noise = Math.sin(i * 1.37) * 0.35;
    const soh = Math.max(
      55,
      Math.min(100, 100 - (100 - currentSoh) * t + noise),
    );
    out.push({
      at: new Date(Date.now() - (samples - i - 1) * 86_400_000).toISOString(),
      cycles,
      soh: Number(soh.toFixed(1)),
    });
  }
  // Ensure the last point is exactly the current value.
  const lastIdx = out.length - 1;
  if (out[lastIdx]) {
    out[lastIdx] = {
      ...out[lastIdx]!,
      cycles: currentCycles,
      soh: Number(currentSoh.toFixed(1)),
    };
  }
  return out;
}

// -------- Geometry helpers --------

type Pt = { x: number; y: number };

/**
 * Smooth catmull-rom spline → cubic bezier path. Tension factor 0.5 gives a
 * gentle curve without overshoot.
 */
function catmullRomPath(points: Pt[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0]!;
    return `M ${p.x} ${p.y}`;
  }

  const p0 = points[0]!;
  let d = `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const pPrev = points[i - 1] ?? points[i]!;
    const pCurr = points[i]!;
    const pNext = points[i + 1]!;
    const pAfter = points[i + 2] ?? pNext;

    const c1x = pCurr.x + (pNext.x - pPrev.x) / 6;
    const c1y = pCurr.y + (pNext.y - pPrev.y) / 6;
    const c2x = pNext.x - (pAfter.x - pCurr.x) / 6;
    const c2y = pNext.y - (pAfter.y - pCurr.y) / 6;

    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${pNext.x.toFixed(2)} ${pNext.y.toFixed(2)}`;
  }
  return d;
}

function areaPath(points: Pt[], baselineY: number): string {
  if (points.length === 0) return '';
  const linePath = catmullRomPath(points);
  const last = points[points.length - 1]!;
  const first = points[0]!;
  return `${linePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

/**
 * Position the callout above the current point, but flip below if there's no
 * room above. Horizontal-clamped so it never spills past the chart bounds.
 */
function calloutPositionFor(last: Pt, width: number, height: number) {
  const calloutW = 200;
  const calloutH = 28;
  const margin = 6;
  let left = last.x - calloutW / 2;
  if (left < 4) left = 4;
  if (left + calloutW > width - 4) left = width - calloutW - 4;

  let top = last.y - calloutH - margin - 6;
  if (top < 0) top = last.y + margin + 6;
  if (top + calloutH > height) top = height - calloutH - 2;

  return { left, top, width: calloutW, height: calloutH };
}

// -------- Styles --------

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  headlineCol: { alignItems: 'center', minWidth: 110 },
  headlineLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  headlineValue: {
    marginTop: 4,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
  },

  markerCore: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  callout: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  calloutText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  axisLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
