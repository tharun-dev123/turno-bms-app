import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Line,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { ArrowDown, ArrowUp } from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';

type Props = {
  /** Live "today" charging Wh from telemetry — drives the Today scenario. */
  chargingWhToday: number;
  /** Live "today" discharging Wh from telemetry. */
  dischargingWhToday: number;
};

type Period = 'today' | 'yesterday' | 'month' | 'year' | 'total';

const CHG_COLOR = '#22C55E';
const DSCHG_COLOR = '#EF4444';

/**
 * Energy Flow card — replaces the simple Charging/Discharging tiles with a
 * rich timeseries view. Top: period selector (Today / Yesterday / Last Month
 * / Last Year / Total). Middle: total charging + discharging tiles with
 * period-over-period delta. Bottom: line+area chart showing charging above
 * zero and discharging below, both smoothly interpolated.
 *
 * All data is derived from the live "today" Wh totals — other periods are
 * plausible extrapolations so the card demos cleanly without a backend.
 */
export function EnergyFlowCard({
  chargingWhToday,
  dischargingWhToday,
}: Props) {
  const theme = useTheme();
  const [period, setPeriod] = useState<Period>('today');

  const series = useMemo(
    () =>
      buildSeries(
        period,
        Math.max(1, chargingWhToday / 1000),
        Math.max(1, dischargingWhToday / 1000),
      ),
    [period, chargingWhToday, dischargingWhToday],
  );

  return (
    <Card style={styles.card}>
      {/* Header */}
      <View style={styles.headerBlock}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Energy Flow
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
          Charging and discharging overview
        </Text>
      </View>

      {/* Period selector */}
      <PeriodSelector value={period} onChange={setPeriod} />

      {/* Summary tiles */}
      <View style={[styles.summary, { backgroundColor: theme.colors.bg }]}>
        <SummaryTile
          label="Total Charging"
          value={series.totals.charging}
          deltaPct={series.totals.chargingDeltaPct}
          accent={CHG_COLOR}
          Icon={ArrowUp}
          comparisonLabel={series.totals.comparisonLabel}
        />
        <View style={[styles.summaryDivider, { backgroundColor: theme.colors.border }]} />
        <SummaryTile
          label="Total Discharging"
          value={series.totals.discharging}
          deltaPct={series.totals.dischargingDeltaPct}
          accent={DSCHG_COLOR}
          Icon={ArrowDown}
          comparisonLabel={series.totals.comparisonLabel}
        />
      </View>

      {/* Chart */}
      <EnergyChart series={series} />
    </Card>
  );
}

// ---------- Period selector ----------

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'month', label: 'Last Month' },
  { key: 'year', label: 'Last Year' },
  { key: 'total', label: 'Total' },
];

function PeriodSelector({
  value,
  onChange,
}: {
  value: Period;
  onChange: (p: Period) => void;
}) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.selectorRow}
    >
      <View
        style={[
          styles.selectorTrack,
          { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
        ]}
      >
        {PERIODS.map((p) => {
          const selected = p.key === value;
          return (
            <Pressable
              key={p.key}
              onPress={() => onChange(p.key)}
              style={({ pressed }) => [
                styles.selectorItem,
                selected && {
                  backgroundColor: softColor(CHG_COLOR, 0.14),
                  borderColor: CHG_COLOR,
                },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text
                style={[
                  styles.selectorText,
                  {
                    color: selected ? CHG_COLOR : theme.colors.textSecondary,
                    fontWeight: selected ? '800' : '600',
                  },
                ]}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

// ---------- Summary tile ----------

function SummaryTile({
  label,
  value,
  deltaPct,
  accent,
  Icon,
  comparisonLabel,
}: {
  label: string;
  value: number;
  deltaPct: number;
  accent: string;
  Icon: typeof ArrowUp;
  comparisonLabel: string;
}) {
  const theme = useTheme();
  const deltaPositive = deltaPct >= 0;
  const DeltaIcon = deltaPositive ? ArrowUp : ArrowDown;
  return (
    <View style={styles.summaryTile}>
      <View
        style={[
          styles.summaryIcon,
          { backgroundColor: softColor(accent, 0.12) },
        ]}
      >
        <Icon size={18} color={accent} strokeWidth={2.6} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={[styles.summaryLabel, { color: theme.colors.textMuted }]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <View style={styles.summaryValueRow}>
          <Text
            style={[styles.summaryValue, { color: accent }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatNumber(value)}
          </Text>
          <Text
            style={[styles.summaryUnit, { color: theme.colors.textSecondary }]}
          >
            kWh
          </Text>
        </View>
        <View style={styles.summaryDeltaRow}>
          <DeltaIcon
            size={11}
            color={accent}
            strokeWidth={2.8}
          />
          <Text style={[styles.summaryDelta, { color: accent }]}>
            {Math.abs(deltaPct).toFixed(1)}%
          </Text>
          <Text style={[styles.summaryDeltaHint, { color: theme.colors.textMuted }]}>
            {comparisonLabel}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ---------- Chart ----------

const CHART_H = 200;
const PAD_LEFT = 36;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;
const Y_GRID_STEPS = [60, 40, 20, 0, -20, -40, -60];

function EnergyChart({ series }: { series: EnergySeries }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);

  const geom = useMemo(() => {
    if (width === 0) return null;
    const innerW = Math.max(1, width - PAD_LEFT - PAD_RIGHT);
    const innerH = Math.max(1, CHART_H - PAD_TOP - PAD_BOTTOM);
    const yMax = series.yMax;
    const yMin = -series.yMax;
    const xCount = series.points.length;

    const x = (i: number) =>
      PAD_LEFT + (i / Math.max(1, xCount - 1)) * innerW;
    const y = (v: number) =>
      PAD_TOP + (1 - (v - yMin) / (yMax - yMin)) * innerH;

    const chargingPts = series.points.map((p, i) => ({ x: x(i), y: y(p.charging) }));
    const dischargingPts = series.points.map((p, i) => ({ x: x(i), y: y(-p.discharging) }));
    const zeroY = y(0);

    return {
      innerW,
      innerH,
      yMax,
      yMin,
      zeroY,
      chargingPath: catmullRomPath(chargingPts),
      chargingArea: areaPath(chargingPts, zeroY),
      dischargingPath: catmullRomPath(dischargingPts),
      dischargingArea: areaPath(dischargingPts, zeroY),
      x,
      y,
    };
  }, [series, width]);

  return (
    <View style={styles.chartWrap}>
      {/* Legend */}
      <View style={styles.legend}>
        <Text style={[styles.axisHint, { color: theme.colors.textMuted }]}>
          Energy (kWh)
        </Text>
        <View style={styles.legendItems}>
          <LegendDot color={CHG_COLOR} label="Charging (kWh)" />
          <LegendDot color={DSCHG_COLOR} label="Discharging (kWh)" />
        </View>
      </View>

      <View
        style={{ width: '100%', height: CHART_H }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {geom && width > 0 ? (
          <Svg width={width} height={CHART_H}>
            <Defs>
              <LinearGradient id="chgFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={CHG_COLOR} stopOpacity={0.3} />
                <Stop offset="1" stopColor={CHG_COLOR} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id="dschgFill" x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={DSCHG_COLOR} stopOpacity={0.3} />
                <Stop offset="1" stopColor={DSCHG_COLOR} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {/* Y grid lines + labels */}
            {Y_GRID_STEPS.filter(
              (v) => v <= geom.yMax && v >= geom.yMin,
            ).map((v) => {
              const yy = geom.y(v);
              const isZero = v === 0;
              return (
                <GridRow
                  key={v}
                  v={v}
                  yy={yy}
                  widthRight={width - PAD_RIGHT}
                  color={
                    isZero ? theme.colors.textMuted : theme.colors.border
                  }
                  opacity={isZero ? 0.6 : 0.4}
                  dash={isZero ? undefined : [3, 4]}
                  labelColor={theme.colors.textMuted}
                />
              );
            })}

            {/* Charging area + line */}
            <Path d={geom.chargingArea} fill="url(#chgFill)" />
            <Path
              d={geom.chargingPath}
              stroke={CHG_COLOR}
              strokeWidth={2.2}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Discharging area + line */}
            <Path d={geom.dischargingArea} fill="url(#dschgFill)" />
            <Path
              d={geom.dischargingPath}
              stroke={DSCHG_COLOR}
              strokeWidth={2.2}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ) : null}
      </View>

      {/* X axis ticks */}
      <View style={styles.xAxisRow}>
        {series.xTicks.map((t, i) => (
          <Text
            key={`${i}-${t}`}
            style={[styles.xTick, { color: theme.colors.textMuted }]}
          >
            {t}
          </Text>
        ))}
      </View>
    </View>
  );
}

function GridRow({
  v,
  yy,
  widthRight,
  color,
  opacity,
  dash,
  labelColor,
}: {
  v: number;
  yy: number;
  widthRight: number;
  color: string;
  opacity: number;
  dash?: number[];
  labelColor: string;
}) {
  return (
    <>
      <Line
        x1={PAD_LEFT}
        y1={yy}
        x2={widthRight}
        y2={yy}
        stroke={color}
        strokeWidth={StyleSheet.hairlineWidth}
        strokeOpacity={opacity}
        strokeDasharray={dash}
      />
      <SvgText
        x={PAD_LEFT - 6}
        y={yy + 3}
        fontSize={10}
        fontWeight="700"
        fill={labelColor}
        textAnchor="end"
      >
        {v}
      </SvgText>
    </>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.legendDotWrap}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendLabel, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

// ---------- Data generation ----------

export type EnergyPoint = {
  t: string; // x-tick label
  charging: number; // kWh, always positive
  discharging: number; // kWh, always positive (rendered as negative)
};

export type EnergySeries = {
  points: EnergyPoint[];
  xTicks: string[];
  yMax: number;
  totals: {
    charging: number;
    discharging: number;
    chargingDeltaPct: number;
    dischargingDeltaPct: number;
    comparisonLabel: string;
  };
};

function buildSeries(
  period: Period,
  livChargingKwh: number,
  liveDischargingKwh: number,
): EnergySeries {
  switch (period) {
    case 'today':
      return buildHourlySeries({
        seed: 1,
        totalCharging: clampAtLeast(902, livChargingKwh),
        totalDischarging: clampAtLeast(898, liveDischargingKwh),
        prevCharging: 802,
        prevDischarging: 979,
        comparisonLabel: 'vs yesterday',
      });
    case 'yesterday':
      return buildHourlySeries({
        seed: 2,
        totalCharging: 802,
        totalDischarging: 979,
        prevCharging: 870,
        prevDischarging: 941,
        comparisonLabel: 'vs previous day',
      });
    case 'month':
      return buildDailySeries({
        seed: 3,
        totalCharging: 27_540,
        totalDischarging: 27_120,
        prevCharging: 26_180,
        prevDischarging: 26_790,
        comparisonLabel: 'vs previous month',
      });
    case 'year':
      return buildMonthlySeries({
        seed: 4,
        totalCharging: 329_800,
        totalDischarging: 324_100,
        prevCharging: 312_550,
        prevDischarging: 327_050,
        comparisonLabel: 'vs previous year',
      });
    case 'total':
    default:
      return buildYearlySeries({
        seed: 5,
        totalCharging: 1_240_000,
        totalDischarging: 1_228_500,
        prevCharging: 1_050_000,
        prevDischarging: 1_089_300,
        comparisonLabel: 'vs lifetime avg',
      });
  }
}

type SeriesConfig = {
  seed: number;
  totalCharging: number;
  totalDischarging: number;
  prevCharging: number;
  prevDischarging: number;
  comparisonLabel: string;
};

function buildHourlySeries(c: SeriesConfig): EnergySeries {
  // 24 hourly buckets. Charging peaks 9–11 AM with a smaller bump around 8 PM.
  // Discharging broader with midday dip and evening peak.
  const hours = 24;
  const xTicks = ['12 AM', '3 AM', '6 AM', '9 AM', '12 PM', '3 PM', '6 PM', '9 PM', '12 AM'];
  const rand = mulberry32(c.seed * 97);

  const chargingShape = (i: number) =>
    gaussian(i, 10, 3) * 1.7 + gaussian(i, 20, 2) * 0.4;
  const dischargingShape = (i: number) =>
    gaussian(i, 11, 3.5) * 1.2 + gaussian(i, 19.5, 2.4) * 1.0 + gaussian(i, 3, 4) * 0.45;

  return finishSeries(
    range(hours).map((i) => ({
      t: `${i}h`,
      chargingWeight: chargingShape(i) + rand() * 0.04,
      dischargingWeight: dischargingShape(i) + rand() * 0.04,
    })),
    xTicks,
    c,
  );
}

function buildDailySeries(c: SeriesConfig): EnergySeries {
  const days = 30;
  const rand = mulberry32(c.seed * 131);
  const xTicks = ['Day 1', 'Day 6', 'Day 12', 'Day 18', 'Day 24', 'Day 30'];
  const wave = (i: number) => 1 + 0.4 * Math.sin(i / 2.2) + 0.15 * Math.cos(i / 5);
  return finishSeries(
    range(days).map((i) => ({
      t: `D${i + 1}`,
      chargingWeight: Math.max(0, wave(i) + (rand() - 0.5) * 0.25),
      dischargingWeight: Math.max(0, wave(i + 1.3) + (rand() - 0.5) * 0.25),
    })),
    xTicks,
    c,
  );
}

function buildMonthlySeries(c: SeriesConfig): EnergySeries {
  const xTicks = ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'];
  const months = 12;
  const rand = mulberry32(c.seed * 239);
  return finishSeries(
    range(months).map((i) => ({
      t: `M${i + 1}`,
      chargingWeight:
        Math.max(0, 1 + 0.5 * Math.sin((i + 2) / 2) + (rand() - 0.5) * 0.2),
      dischargingWeight:
        Math.max(0, 1 + 0.55 * Math.sin((i + 0.5) / 2) + (rand() - 0.5) * 0.2),
    })),
    xTicks,
    c,
  );
}

function buildYearlySeries(c: SeriesConfig): EnergySeries {
  const years = 8;
  const xTicks = ['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7', 'Y8'];
  const rand = mulberry32(c.seed * 521);
  // Slight upward trend for both
  return finishSeries(
    range(years).map((i) => ({
      t: `Y${i + 1}`,
      chargingWeight: Math.max(
        0,
        0.6 + i * 0.12 + (rand() - 0.5) * 0.15,
      ),
      dischargingWeight: Math.max(
        0,
        0.55 + i * 0.11 + (rand() - 0.5) * 0.15,
      ),
    })),
    xTicks,
    c,
  );
}

function finishSeries(
  raw: { t: string; chargingWeight: number; dischargingWeight: number }[],
  xTicks: string[],
  c: SeriesConfig,
): EnergySeries {
  const chargingWeightSum = raw.reduce((a, b) => a + b.chargingWeight, 0) || 1;
  const dischargingWeightSum = raw.reduce((a, b) => a + b.dischargingWeight, 0) || 1;

  const points: EnergyPoint[] = raw.map((r) => ({
    t: r.t,
    charging: (r.chargingWeight / chargingWeightSum) * c.totalCharging,
    discharging: (r.dischargingWeight / dischargingWeightSum) * c.totalDischarging,
  }));

  const peak = Math.max(
    ...points.map((p) => Math.max(p.charging, p.discharging)),
    1,
  );
  const yMax = Math.ceil(peak / 20) * 20;

  const chargingDeltaPct = pctDelta(c.totalCharging, c.prevCharging);
  const dischargingDeltaPct = pctDelta(c.totalDischarging, c.prevDischarging);

  return {
    points,
    xTicks,
    yMax,
    totals: {
      charging: c.totalCharging,
      discharging: c.totalDischarging,
      chargingDeltaPct,
      dischargingDeltaPct,
      comparisonLabel: c.comparisonLabel,
    },
  };
}

// ---------- Geometry + math helpers ----------

type Pt = { x: number; y: number };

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

function gaussian(x: number, mean: number, std: number): number {
  return Math.exp(-0.5 * Math.pow((x - mean) / std, 2));
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pctDelta(current: number, prev: number): number {
  if (prev === 0) return 0;
  return ((current - prev) / prev) * 100;
}

function clampAtLeast(fallback: number, live: number): number {
  // Use live value when the telemetry has something meaningful; otherwise
  // fall back to a plausible demo number so the card isn't empty.
  if (!Number.isFinite(live) || live <= 1) return fallback;
  return live;
}

function formatNumber(n: number): string {
  if (n >= 1000) return Math.round(n).toLocaleString('en-US');
  return n.toFixed(n < 10 ? 2 : 0);
}

function softColor(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
  },

  // Selector
  selectorRow: {
    flexDirection: 'row',
  },
  selectorTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  selectorItem: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selectorText: {
    fontSize: 12.5,
    letterSpacing: 0.2,
  },

  // Summary
  summary: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
  },
  summaryTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  summaryValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
    gap: 4,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  summaryUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  summaryDeltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  summaryDelta: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  summaryDeltaHint: {
    fontSize: 11,
    fontWeight: '500',
  },

  // Chart
  chartWrap: {
    gap: 8,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  axisHint: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  legendItems: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  legendDotWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: PAD_LEFT,
    marginTop: -10,
  },
  xTick: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
