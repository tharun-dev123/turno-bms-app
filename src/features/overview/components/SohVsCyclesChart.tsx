import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { useTheme } from '@/theme';
import type { SohCyclesPoint } from '@/types/domain';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  /** Latest SoH (0..100) and total cycles — the current real reading. */
  soh: number;
  cycles: number;
  /**
   * Real accumulated SoH-vs-cycles history (oldest → newest). Plotted as the
   * intermediate points of the trend. No fabricated trail — the line is
   * anchored at start-of-life (0 cycles, 100% SoH) and ends at the current
   * reading, with these real points in between.
   */
  data?: SohCyclesPoint[];
  /** Chart height in dp. */
  height?: number;
};

const PAD_LEFT = 58;
const PAD_RIGHT = 16;
const PAD_TOP = 20;
const PAD_BOTTOM = 50;

/**
 * State-of-Health vs Cycles trend chart (company-required view).
 *
 * X axis = charge cycles, Y axis = SoH %. The line runs from the battery's
 * start-of-life baseline (0 cycles → 100% SoH) through every recorded reading
 * to the current point, which is highlighted. Axes are labelled with real
 * values so the health-vs-usage relationship is readable at a glance.
 */
export function SohVsCyclesChart({ soh, cycles, data, height = 210 }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const reveal = useSharedValue(0);

  // Compose the plotted series: start-of-life anchor + real history + current
  // reading, de-duplicated by cycle count and sorted ascending.
  const series = useMemo(() => {
    const byCycles = new Map<number, SohCyclesPoint>();
    const add = (p: SohCyclesPoint) => {
      if (!Number.isFinite(p.cycles) || !Number.isFinite(p.soh)) return;
      byCycles.set(p.cycles, p);
    };
    add({ at: '', cycles: 0, soh: 100 });
    if (data) data.forEach(add);
    if (Number.isFinite(soh) && Number.isFinite(cycles) && !(soh <= 0 && cycles <= 0)) {
      add({ at: '', cycles, soh });
    }
    return [...byCycles.values()].sort((a, b) => a.cycles - b.cycles);
  }, [data, cycles, soh]);

  // Stroke reveal (left → right) on mount / when the series changes.
  useEffect(() => {
    let cancelled = false;
    reveal.value = 0;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      reveal.value = reduceMotion
        ? 1
        : withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) });
    });
    return () => {
      cancelled = true;
    };
  }, [reveal, series]);

  const geometry = useMemo(() => {
    if (width === 0 || series.length === 0) return null;

    const xs = series.map((p) => p.cycles);
    const ys = series.map((p) => p.soh);
    const minX = 0;
    const maxX = Math.max(1, ...xs);
    const minSoh = Math.min(100, ...ys);
    // Y domain in tidy 10% steps, floor near the lowest reading but never above
    // 80% (the conventional LFP end-of-life threshold) so degradation is visible.
    const yMin = Math.max(0, Math.min(80, Math.floor((minSoh - 2) / 10) * 10));
    const yMax = 100;

    const innerW = Math.max(1, width - PAD_LEFT - PAD_RIGHT);
    const innerH = Math.max(1, height - PAD_TOP - PAD_BOTTOM);

    const x = (c: number) =>
      PAD_LEFT + ((c - minX) / Math.max(1, maxX - minX)) * innerW;
    const y = (s: number) =>
      PAD_TOP + (1 - (s - yMin) / Math.max(0.001, yMax - yMin)) * innerH;

    const pts = series.map((p) => ({ x: x(p.cycles), y: y(p.soh) }));
    const baseY = PAD_TOP + innerH;

    const yTicks = uniqueNums([yMax, Math.round((yMax + yMin) / 2), yMin]);
    const xTicks = uniqueNums([minX, Math.round(maxX / 2), maxX]);

    return {
      pts,
      linePath: catmullRomPath(pts),
      fillPath: areaPath(pts, baseY),
      x,
      y,
      yTicks,
      xTicks,
      baseY,
      leftX: PAD_LEFT,
      rightX: PAD_LEFT + innerW,
    };
  }, [series, width, height]);

  const DASH = 4000;
  const animatedLineProps = useAnimatedProps(() => ({
    strokeDasharray: DASH,
    strokeDashoffset: DASH * (1 - reveal.value),
  }));

  const last = geometry?.pts[geometry.pts.length - 1] ?? null;

  return (
    <View
      style={styles.root}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {/* Headline values */}
      <View style={styles.headerRow}>
        <Headline
          label="STATE OF HEALTH"
          value={`${Math.round(soh)}%`}
          color={theme.colors.textPrimary}
        />
        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
        <Headline
          label="CYCLES"
          value={formatCycles(cycles)}
          color={theme.colors.textPrimary}
        />
      </View>

      {width > 0 && geometry ? (
        <View style={{ width, height }}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="sohArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.colors.brand} stopOpacity={0.28} />
                <Stop offset="1" stopColor={theme.colors.brand} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {/* Y axis title — "SoH (%)", rotated up the left edge */}
            <SvgText
              x={14}
              y={PAD_TOP + (geometry.baseY - PAD_TOP) / 2}
              fontSize={13}
              fontWeight="800"
              fill={theme.colors.textSecondary}
              textAnchor="middle"
              transform={`rotate(-90, 14, ${PAD_TOP + (geometry.baseY - PAD_TOP) / 2})`}
            >
              SoH
            </SvgText>

            {/* Y gridlines + % labels */}
            {geometry.yTicks.flatMap((v) => {
              const yy = geometry.y(v);
              return [
                <Line
                  key={`yl-${v}`}
                  x1={geometry.leftX}
                  y1={yy}
                  x2={geometry.rightX}
                  y2={yy}
                  stroke={theme.colors.border}
                  strokeWidth={StyleSheet.hairlineWidth}
                  strokeOpacity={0.7}
                  strokeDasharray={v === 100 ? undefined : [3, 4]}
                />,
                <SvgText
                  key={`yt-${v}`}
                  x={geometry.leftX - 8}
                  y={yy + 4}
                  fontSize={12}
                  fontWeight="800"
                  fill={theme.colors.textSecondary}
                  textAnchor="end"
                >
                  {v}
                </SvgText>,
              ];
            })}

            {/* X axis baseline + cycle labels */}
            <Line
              x1={geometry.leftX}
              y1={geometry.baseY}
              x2={geometry.rightX}
              y2={geometry.baseY}
              stroke={theme.colors.borderStrong}
              strokeWidth={StyleSheet.hairlineWidth}
            />
            {geometry.xTicks.map((v) => (
              <SvgText
                key={`x-${v}`}
                x={geometry.x(v)}
                y={geometry.baseY + 20}
                fontSize={12}
                fontWeight="800"
                fill={theme.colors.textSecondary}
                textAnchor={
                  v === 0 ? 'start' : v === geometry.xTicks[geometry.xTicks.length - 1] ? 'end' : 'middle'
                }
              >
                {formatCycles(v)}
              </SvgText>
            ))}

            {/* X axis title */}
            <SvgText
              x={geometry.leftX + (geometry.rightX - geometry.leftX) / 2}
              y={height - 6}
              fontSize={13}
              fontWeight="800"
              fill={theme.colors.textSecondary}
              textAnchor="middle"
            >
              Cycles
            </SvgText>

            {/* Area + animated line */}
            <Path d={geometry.fillPath} fill="url(#sohArea)" />
            <AnimatedPath
              d={geometry.linePath}
              stroke={theme.colors.brand}
              strokeWidth={2.6}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              animatedProps={animatedLineProps}
            />

            {/* Current point marker */}
            {last ? (
              <>
                <Circle cx={last.x} cy={last.y} r={7} fill={theme.colors.brand} opacity={0.18} />
                <Circle
                  cx={last.x}
                  cy={last.y}
                  r={4}
                  fill={theme.colors.brand}
                  stroke={theme.colors.surface}
                  strokeWidth={2}
                />
              </>
            ) : null}
          </Svg>
        </View>
      ) : (
        <View style={{ width: '100%', height }} />
      )}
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

// -------- Geometry helpers --------

type Pt = { x: number; y: number };

function uniqueNums(values: number[]): number[] {
  return [...new Set(values)];
}

function formatCycles(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}

/**
 * Smooth catmull-rom spline → cubic bezier path. Falls back to a single
 * moveto for one point (the marker still renders).
 */
function catmullRomPath(points: Pt[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0]!;
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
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

// -------- Styles --------

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 8,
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
  axisCaption: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
    marginTop: 2,
  },
});
