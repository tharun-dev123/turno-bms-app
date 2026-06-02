import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Line,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { ArrowDown, ArrowUp, BarChart3 } from 'lucide-react-native';
import { format } from 'date-fns';

import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import type { FleetEnergyTodayResponse } from '@/lib/api/backendEndpoints';
import { useTheme } from '@/theme';

type Props = {
  chargingWhToday: number;
  dischargingWhToday: number;
  /**
   * Live hourly energy for today from `/api/v1/me/fleet-energy/today` (kWh in
   * payload, rescaled to Wh to match the display unit). The chart renders these
   * real bars; when absent or all-zero, an empty state is shown. There is no
   * mock fallback and no other period — historical periods are deferred until
   * the backend exposes them.
   */
  liveTodayHourly?: FleetEnergyTodayResponse | null;
};

// Light bg: vivid red/green pop. Dark navy bg: softer mint + rose with matched
// luminance so neither bar overpowers the other or clashes with the surface.
const CHG_COLOR_LIGHT = '#22C55E';
const DSCHG_COLOR_LIGHT = '#EF4444';
const CHG_COLOR_DARK = '#34D399';
const DSCHG_COLOR_DARK = '#FB7185';

function useChartColors(): { chg: string; dschg: string } {
  const theme = useTheme();
  return theme.mode === 'dark'
    ? { chg: CHG_COLOR_DARK, dschg: DSCHG_COLOR_DARK }
    : { chg: CHG_COLOR_LIGHT, dschg: DSCHG_COLOR_LIGHT };
}

/**
 * Energy Flow card — today's charging/discharging.
 *
 *   Summary tiles:   Energy Charged / Energy Discharged (live BMS counters)
 *   Chart:           Divergent hourly bars — green above zero (charging),
 *                    red below zero (discharging), for today only.
 */
export function EnergyFlowCard({
  chargingWhToday,
  dischargingWhToday,
  liveTodayHourly,
}: Props) {
  const theme = useTheme();
  const { chg: CHG_COLOR, dschg: DSCHG_COLOR } = useChartColors();

  const series = useMemo(
    () => (liveTodayHourly ? buildTodaySeries(liveTodayHourly) : null),
    [liveTodayHourly],
  );

  return (
    <Card style={styles.card}>
      <View style={styles.headerBlock}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Energy Flow
        </Text>
      </View>

      {/* Summary — two separate cards (live BMS Wh values) */}
      <View style={styles.summary}>
        <SummaryTile
          label="Energy Charged"
          value={chargingWhToday}
          accent={CHG_COLOR}
          Icon={ArrowUp}
        />
        <SummaryTile
          label="Energy Discharged"
          value={dischargingWhToday}
          accent={DSCHG_COLOR}
          Icon={ArrowDown}
        />
      </View>

      {/* Chart when today's data is available (even if all-zero), else empty */}
      {series ? (
        <EnergyBarChart series={series} />
      ) : (
        <EmptyState
          compact
          icon={BarChart3}
          title="No energy data yet"
          description="Hourly charge and discharge will appear here once today's readings come in."
        />
      )}
    </Card>
  );
}

// ---------- Summary tile ----------

function SummaryTile({
  label,
  value,
  accent,
  Icon,
}: {
  label: string;
  value: number;
  accent: string;
  Icon: typeof ArrowUp;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.summaryTile,
        { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
      ]}
    >
      <View
        style={[
          styles.summaryIcon,
          { backgroundColor: softColor(accent, 0.12) },
        ]}
      >
        <Icon size={18} color={accent} strokeWidth={2.6} />
      </View>
      <View style={styles.summaryTextCol}>
        <Text
          style={[styles.summaryLabel, { color: theme.colors.textMuted }]}
          numberOfLines={2}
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
          <Text style={[styles.summaryUnit, { color: theme.colors.textSecondary }]}>
            Wh
          </Text>
        </View>
      </View>
    </View>
  );
}

// ---------- Bar chart ----------

const CHART_H = 236;
const PAD_LEFT = 40;
const PAD_RIGHT = 10;
const PAD_TOP = 16;
const PAD_BOTTOM = 52;

function EnergyBarChart({ series }: { series: EnergySeries }) {
  const theme = useTheme();
  const { chg: CHG_COLOR, dschg: DSCHG_COLOR } = useChartColors();
  const [width, setWidth] = useState(0);

  const geom = useMemo(() => {
    if (width === 0) return null;
    const innerW = Math.max(1, width - PAD_LEFT - PAD_RIGHT);
    const innerH = Math.max(1, CHART_H - PAD_TOP - PAD_BOTTOM);
    const yMax = series.yMax;
    const yMin = -series.yMax;
    const xCount = series.points.length;

    const bandW = innerW / Math.max(1, xCount);
    const gap = Math.min(6, Math.max(2, bandW * 0.2));
    const barW = Math.max(3, bandW - gap);

    const y = (v: number) =>
      PAD_TOP + (1 - (v - yMin) / (yMax - yMin)) * innerH;
    const x = (i: number) => PAD_LEFT + bandW * i + bandW / 2;

    const zeroY = y(0);

    const bars = series.points.map((p, i) => {
      const chargingTop = y(p.charging);
      const dischargingBottom = y(-p.discharging);
      return {
        i,
        cx: x(i),
        chargingY: chargingTop,
        chargingH: Math.max(0, zeroY - chargingTop),
        dischargingY: zeroY,
        dischargingH: Math.max(0, dischargingBottom - zeroY),
      };
    });

    const yTickValues: number[] = [yMax, yMax / 2, 0, -yMax / 2, -yMax].map(
      (v) => Math.round(v),
    );

    const maxLabels = 6;
    const stride = Math.max(1, Math.ceil(xCount / maxLabels));

    return {
      innerW,
      innerH,
      yMax,
      yMin,
      zeroY,
      bars,
      barW,
      x,
      y,
      yTickValues,
      stride,
    };
  }, [series, width]);

  return (
    <View style={styles.chartWrap}>
      {/* Legend */}
      <View style={styles.legend}>
        <Text style={[styles.axisHint, { color: theme.colors.textMuted }]}>
          Energy (Wh)
        </Text>
        <View style={styles.legendItems}>
          <LegendDot color={CHG_COLOR} label="Charging" />
          <LegendDot color={DSCHG_COLOR} label="Discharging" />
        </View>
      </View>

      <View
        style={{ width: '100%', height: CHART_H }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {geom && width > 0 ? (
          <Svg width={width} height={CHART_H}>
            <Defs>
              <LinearGradient id="chgBar" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={CHG_COLOR} stopOpacity={1} />
                <Stop offset="1" stopColor={CHG_COLOR} stopOpacity={0.72} />
              </LinearGradient>
              <LinearGradient id="dschgBar" x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={DSCHG_COLOR} stopOpacity={1} />
                <Stop offset="1" stopColor={DSCHG_COLOR} stopOpacity={0.72} />
              </LinearGradient>
            </Defs>

            {/* Y gridlines + labels */}
            {geom.yTickValues.map((v, i) => {
              const yy = geom.y(v);
              const isZero = v === 0;
              return (
                <GridRow
                  key={`y-${i}`}
                  v={v}
                  yy={yy}
                  widthRight={width - PAD_RIGHT}
                  color={isZero ? theme.colors.textMuted : theme.colors.border}
                  opacity={isZero ? 0.7 : 0.4}
                  dash={isZero ? undefined : [3, 4]}
                  labelColor={theme.colors.textMuted}
                />
              );
            })}

            {/* Bars */}
            {geom.bars.flatMap((b) => {
              const out = [];
              if (b.chargingH > 0.5) {
                out.push(
                  <Rect
                    key={`c-${b.i}`}
                    x={b.cx - geom.barW / 2}
                    y={b.chargingY}
                    width={geom.barW}
                    height={b.chargingH}
                    rx={3}
                    ry={3}
                    fill="url(#chgBar)"
                  />,
                );
              }
              if (b.dischargingH > 0.5) {
                out.push(
                  <Rect
                    key={`d-${b.i}`}
                    x={b.cx - geom.barW / 2}
                    y={b.dischargingY}
                    width={geom.barW}
                    height={b.dischargingH}
                    rx={3}
                    ry={3}
                    fill="url(#dschgBar)"
                  />,
                );
              }
              return out;
            })}

            {/* X axis labels */}
            {series.points.map((p, i) => {
              if (i % geom.stride !== 0 && i !== series.points.length - 1) {
                return null;
              }
              return (
                <SvgText
                  key={`x-${i}`}
                  x={geom.x(i)}
                  y={CHART_H - 30}
                  fontSize={11}
                  fontWeight="700"
                  fill={theme.colors.textMuted}
                  textAnchor="middle"
                >
                  {p.t}
                </SvgText>
              );
            })}

            {/* X axis title */}
            <SvgText
              x={PAD_LEFT + geom.innerW / 2}
              y={CHART_H - 8}
              fontSize={14}
              fontWeight="800"
              fill={theme.colors.textSecondary}
              textAnchor="middle"
            >
              {series.xAxisLabel}
            </SvgText>
          </Svg>
        ) : null}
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

// ---------- Series generation ----------

export type EnergyPoint = {
  t: string;
  charging: number;
  discharging: number;
};

export type EnergySeries = {
  points: EnergyPoint[];
  xAxisLabel: string;
  yMax: number;
};

/**
 * Build the 24-hour series straight from the live `/me/fleet-energy/today`
 * payload — no mock smoothing, no scaling. The backend returns kWh; we
 * multiply × 1000 because the rest of this card renders in Wh.
 */
function buildTodaySeries(live: FleetEnergyTodayResponse): EnergySeries {
  const byHour = new Map<
    number,
    { chargingKwh: number; dischargingKwh: number }
  >();
  for (const p of live.hourlyPoints) {
    byHour.set(p.hour, {
      chargingKwh: p.chargingKwh,
      dischargingKwh: p.dischargingKwh,
    });
  }

  const points: EnergyPoint[] = range(24).map((h) => {
    const row = byHour.get(h);
    return {
      t: format(new Date(2025, 0, 1, h), 'h a'),
      charging: row ? row.chargingKwh * 1000 : 0,
      discharging: row ? row.dischargingKwh * 1000 : 0,
    };
  });

  // Don't force a minimum of 1 — when the day is all-zero we want niceCeil(0)
  // to produce a clean default axis (e.g. 0–20 Wh) rather than a 0–1 axis.
  const peak = Math.max(...points.map((p) => Math.max(p.charging, p.discharging)), 0);

  return {
    points,
    xAxisLabel: 'Hour of day',
    yMax: niceCeil(peak),
  };
}

// ---------- Math helpers ----------

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

/** Rounds up to a "nice" axis max: 20, 40, 60, 100, 200, 1000, 10_000, ... */
function niceCeil(peak: number): number {
  if (peak <= 0) return 20;
  const exp = Math.pow(10, Math.floor(Math.log10(peak)));
  const n = peak / exp;
  let nice: number;
  if (n <= 1) nice = 1;
  else if (n <= 2) nice = 2;
  else if (n <= 4) nice = 4;
  else if (n <= 6) nice = 6;
  else nice = 10;
  return nice * exp;
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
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

  // Summary — two separate cards
  summary: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryTile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 10,
  },
  summaryTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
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
});
