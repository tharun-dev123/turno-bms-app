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

import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/theme';
import type { FleetEnergyToday } from '@/hooks/useFleetEnergyToday';

type Props = {
  /**
   * Live "today" data from `/api/v1/me/fleet-energy/today`. The only energy
   * source — there is no mock generator and no other period. When null or
   * all-zero, an empty state is rendered.
   */
  liveToday: FleetEnergyToday | null;
};

const CHG_COLOR = '#22C55E';
const DSCHG_COLOR = '#EF4444';

const CHART_H = 236;
const PAD_LEFT = 44;
const PAD_RIGHT = 10;
const PAD_TOP = 14;
const PAD_BOTTOM = 52;

/**
 * Fleet-wide energy overview — today's charging/discharging.
 *
 *   [↑ Total Charging  Wh] [↓ Total Discharging  Wh]
 *   Wh           ● Charging   ● Discharging
 *     [ divergent hourly bar chart — green up, red down ]
 *
 * Values come straight from the backend's counter-delta math (kWh, rescaled to
 * Wh for display). No fabricated history.
 */
export function FleetEnergyCard({ liveToday }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);

  const series = useMemo(
    () => (liveToday ? buildTodaySeries(liveToday) : null),
    [liveToday],
  );

  const geom = useMemo(() => {
    if (!series || width === 0 || series.points.length === 0) return null;
    const innerW = Math.max(1, width - PAD_LEFT - PAD_RIGHT);
    const innerH = Math.max(1, CHART_H - PAD_TOP - PAD_BOTTOM);

    // Don't force a minimum of 1 — an all-zero day should yield a clean
    // default axis (niceCeil(0)) rather than a 0–1 axis.
    const peak = Math.max(
      ...series.points.map((p) => Math.max(p.charging, p.discharging)),
      0,
    );
    const yMax = niceCeil(peak);
    const yMin = -yMax;
    const xCount = series.points.length;
    const bandW = innerW / Math.max(1, xCount);
    const gap = Math.max(1.5, bandW * 0.18);
    const barW = Math.max(2.5, bandW - gap);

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

    const yTickValues = [yMax, yMax / 2, 0, -yMax / 2, -yMax];

    return { bars, barW, x, y, yTickValues, zeroY };
  }, [series, width]);

  return (
    <Card style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Energy Overview
        </Text>
      </View>

      {/* Totals */}
      <View style={styles.totalsRow}>
        <TotalTile
          label="Total Charging"
          value={series ? series.totalCharging : 0}
          unit="Wh"
          color={CHG_COLOR}
          Icon={ArrowUp}
        />
        <TotalTile
          label="Total Discharging"
          value={series ? series.totalDischarging : 0}
          unit="Wh"
          color={DSCHG_COLOR}
          Icon={ArrowDown}
        />
      </View>

      {series ? (
        <>
          {/* Legend */}
          <View style={styles.legendRow}>
            <Text style={[styles.axisHint, { color: theme.colors.textMuted }]}>
              Wh
            </Text>
            <View style={styles.legendItems}>
              <LegendDot color={CHG_COLOR} label="Charging (Wh)" />
              <LegendDot color={DSCHG_COLOR} label="Discharging (Wh)" />
            </View>
          </View>

          {/* Chart */}
          <View
            style={{ width: '100%', height: CHART_H }}
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          >
            {geom && width > 0 ? (
              <Svg width={width} height={CHART_H}>
                <Defs>
                  <LinearGradient id="fleetChgBar" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={CHG_COLOR} stopOpacity={1} />
                    <Stop offset="1" stopColor={CHG_COLOR} stopOpacity={0.72} />
                  </LinearGradient>
                  <LinearGradient id="fleetDschgBar" x1="0" y1="1" x2="0" y2="0">
                    <Stop offset="0" stopColor={DSCHG_COLOR} stopOpacity={1} />
                    <Stop offset="1" stopColor={DSCHG_COLOR} stopOpacity={0.72} />
                  </LinearGradient>
                </Defs>

                {geom.yTickValues.map((v, idx) => {
                  const yy = geom.y(v);
                  const isZero = v === 0;
                  return (
                    <GridLine
                      key={idx}
                      value={v}
                      yy={yy}
                      widthRight={width - PAD_RIGHT}
                      color={isZero ? theme.colors.textMuted : theme.colors.border}
                      opacity={isZero ? 0.7 : 0.35}
                      dash={isZero ? undefined : [3, 4]}
                      labelColor={theme.colors.textMuted}
                    />
                  );
                })}

                {geom.bars.flatMap((b) => {
                  const items = [];
                  if (b.chargingH > 0.5) {
                    items.push(
                      <Rect
                        key={`c-${b.i}`}
                        x={b.cx - geom.barW / 2}
                        y={b.chargingY}
                        width={geom.barW}
                        height={b.chargingH}
                        rx={2}
                        ry={2}
                        fill="url(#fleetChgBar)"
                      />,
                    );
                  }
                  if (b.dischargingH > 0.5) {
                    items.push(
                      <Rect
                        key={`d-${b.i}`}
                        x={b.cx - geom.barW / 2}
                        y={b.dischargingY}
                        width={geom.barW}
                        height={b.dischargingH}
                        rx={2}
                        ry={2}
                        fill="url(#fleetDschgBar)"
                      />,
                    );
                  }
                  return items;
                })}

                {/* X axis labels */}
                {series.xTicks.map((t, i) => {
                  const xCount = series.points.length;
                  const idx = Math.round((i / Math.max(1, series.xTicks.length - 1)) * (xCount - 1));
                  return (
                    <SvgText
                      key={`${i}-${t}`}
                      x={geom.x(idx)}
                      y={CHART_H - 30}
                      fontSize={11}
                      fontWeight="700"
                      fill={theme.colors.textMuted}
                      textAnchor="middle"
                    >
                      {t}
                    </SvgText>
                  );
                })}

                {/* X axis title */}
                <SvgText
                  x={PAD_LEFT + (width - PAD_LEFT - PAD_RIGHT) / 2}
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
        </>
      ) : (
        <EmptyState
          compact
          icon={BarChart3}
          title="No energy data yet"
          description="Today's fleet charging and discharging will appear here once readings come in."
        />
      )}
    </Card>
  );
}

// ---------- Pieces ----------

function TotalTile({
  label,
  value,
  unit,
  color,
  Icon,
}: {
  label: string;
  value: number;
  unit: string;
  color: string;
  Icon: typeof ArrowUp;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.totalTile,
        { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
      ]}
    >
      <View style={[styles.totalIcon, { backgroundColor: softColor(color, 0.14) }]}>
        <Icon size={18} color={color} strokeWidth={2.6} />
      </View>
      <View style={styles.totalTextCol}>
        <Text
          style={[styles.totalLabel, { color: theme.colors.textMuted }]}
          numberOfLines={2}
        >
          {label}
        </Text>
        <View style={styles.totalValueRow}>
          <Text
            style={[styles.totalValue, { color }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatTotalValue(value)}
          </Text>
          <Text style={[styles.totalUnit, { color: theme.colors.textSecondary }]}>
            {unit}
          </Text>
        </View>
      </View>
    </View>
  );
}

function GridLine({
  value,
  yy,
  widthRight,
  color,
  opacity,
  dash,
  labelColor,
}: {
  value: number;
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
        {formatAxisLabel(value)}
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

type FleetSeries = {
  points: Array<{ charging: number; discharging: number }>;
  xTicks: string[];
  xAxisLabel: string;
  totalCharging: number;
  totalDischarging: number;
};

/**
 * Build a 24-hour series straight from the live `/me/fleet-energy/today`
 * payload — no mock smoothing, no scaling. Totals come from the backend
 * (counter-delta math) and the bars are the per-hour kWh deltas, rescaled to
 * Wh for display.
 */
function buildTodaySeries(live: FleetEnergyToday): FleetSeries {
  const byHour = new Map<number, { chargingKwh: number; dischargingKwh: number }>();
  for (const p of live.hourlyPoints) {
    byHour.set(p.hour, { chargingKwh: p.chargingKwh, dischargingKwh: p.dischargingKwh });
  }
  const points = range(24).map((h) => {
    const row = byHour.get(h);
    return {
      charging: row ? row.chargingKwh * 1000 : 0,
      discharging: row ? row.dischargingKwh * 1000 : 0,
    };
  });
  return {
    points,
    xTicks: ['12 AM', '4 AM', '8 AM', '12 PM', '4 PM', '8 PM', '11 PM'],
    xAxisLabel: 'Hour of day',
    totalCharging: live.totalChargingKwh * 1000,
    totalDischarging: live.totalDischargingKwh * 1000,
  };
}

// ---------- Helpers ----------

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

/**
 * Total-tile label: show fractional digits when the Wh number is small
 * (live "today" values can be 0.005), full int formatting when large.
 */
function formatTotalValue(v: number): string {
  if (!Number.isFinite(v) || v === 0) return '0';
  const abs = Math.abs(v);
  if (abs < 0.01) return v.toFixed(3);
  if (abs < 1) return v.toFixed(2);
  if (abs < 10) return v.toFixed(2);
  return Math.round(v).toLocaleString('en-US');
}

function formatAxisLabel(v: number): string {
  if (v === 0) return '0';
  const abs = Math.abs(v);
  if (abs < 0.01) return v.toFixed(3);
  if (abs < 1) return v.toFixed(2);
  if (abs < 10) return v.toFixed(1);
  return String(Math.round(v));
}

function niceCeil(peak: number): number {
  if (peak <= 0) return 100;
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
  },

  totalsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  totalTile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
  },
  totalTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  totalIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  totalValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 2,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  totalUnit: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  legendRow: {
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
