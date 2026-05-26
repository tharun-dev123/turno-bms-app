import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Line,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Check,
  ChevronDown,
} from 'lucide-react-native';
import {
  addDays,
  differenceInCalendarDays,
  endOfWeek,
  format,
  startOfWeek,
  subWeeks,
} from 'date-fns';

import { Card } from '@/components/Card';
import { DateRangeCalendar } from '@/components/DateRangeCalendar';
import { useTheme } from '@/theme';
import type { FleetSummary } from '@/hooks/useFleetSummary';
import type { FleetEnergyToday } from '@/hooks/useFleetEnergyToday';

type Props = {
  summary: FleetSummary;
  /**
   * Live "today" data from `/api/v1/me/fleet-energy/today`. When present and
   * the user selects the "Today" period, the card renders these values
   * instead of the mock generator. Other periods always use the mock until
   * those backend endpoints exist.
   */
  liveToday?: FleetEnergyToday | null;
};

type Period = 'today' | 'week' | 'month' | 'year' | 'total' | 'custom';

const CHG_COLOR = '#22C55E';
const DSCHG_COLOR = '#EF4444';

const CHART_H = 220;
const PAD_LEFT = 44;
const PAD_RIGHT = 10;
const PAD_TOP = 14;
const PAD_BOTTOM = 36;

/**
 * Fleet-wide energy overview.
 *
 *   [📅]                                     [  Today  ▾ ]
 *   [↑ Total Charging 1,245,000 Wh] [↓ Total Discharging 980,000 Wh]
 *   Wh           ● Charging   ● Discharging
 *     [ divergent bar chart — bucketed by period ]
 *     12 AM  4 AM  8 AM  12 PM  4 PM  8 PM  11 PM
 *
 * Calendar button (left) opens a date-range picker; dropdown (right) has
 * Today / Last Week / Last Month / Last Year / Total. Period drives the
 * bucket count, X-axis labels, and the period-over-period deltas.
 */
export function FleetEnergyCard({ summary, liveToday }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [period, setPeriod] = useState<Period>('today');
  const [customRange, setCustomRange] = useState<{
    start: Date;
    end: Date;
  } | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const series = useMemo(() => {
    // Underlying generators (mock + live) work in kWh. Display layer wants Wh,
    // so scale once here — keeps the math, chart geometry, and yMax helper
    // identical, only the rendered numbers change magnitude.
    const raw = buildFleetSeries(period, summary, customRange, liveToday);
    return {
      ...raw,
      totalCharging: raw.totalCharging * 1000,
      totalDischarging: raw.totalDischarging * 1000,
      points: raw.points.map((p) => ({
        charging: p.charging * 1000,
        discharging: p.discharging * 1000,
      })),
    };
  }, [period, summary, customRange, liveToday]);

  const geom = useMemo(() => {
    if (width === 0 || series.points.length === 0) return null;
    const innerW = Math.max(1, width - PAD_LEFT - PAD_RIGHT);
    const innerH = Math.max(1, CHART_H - PAD_TOP - PAD_BOTTOM);

    const peak = Math.max(
      ...series.points.map((p) => Math.max(p.charging, p.discharging)),
      1,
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

  const customActive = period === 'custom' && !!customRange;

  const onPickPeriod = (next: Period) => {
    setPeriod(next);
  };

  const onApplyCustom = (r: { start: Date; end: Date }) => {
    setCustomRange(r);
    setPeriod('custom');
  };

  return (
    <Card style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Energy Overview
        </Text>
      </View>

      {/* Actions: [calendar · left]      [dropdown · right] */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => setCalendarOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Select custom date range"
          style={({ pressed }) => [
            styles.calendarBtn,
            {
              backgroundColor: customActive
                ? softColor(CHG_COLOR, 0.14)
                : theme.colors.bg,
              borderColor: customActive ? CHG_COLOR : theme.colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <CalendarRange
            size={16}
            color={customActive ? CHG_COLOR : theme.colors.textPrimary}
            strokeWidth={2.2}
          />
        </Pressable>

        <PeriodDropdown value={period} onChange={onPickPeriod} />
      </View>

      {customActive && customRange ? (
        <View
          style={[
            styles.customChip,
            {
              backgroundColor: theme.colors.bg,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <CalendarRange size={14} color={theme.colors.brand} />
          <Text
            style={[styles.customChipText, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
          >
            {format(customRange.start, 'MMM d, yyyy')} –{' '}
            {format(customRange.end, 'MMM d, yyyy')}
          </Text>
          <Pressable
            onPress={() => setCalendarOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Change date range"
          >
            <Text
              style={[styles.customChipAction, { color: theme.colors.brand }]}
            >
              Change
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Totals */}
      <View style={styles.totalsRow}>
        <TotalTile
          label="Total Charging"
          value={series.totalCharging}
          unit="Wh"
          color={CHG_COLOR}
          Icon={ArrowUp}
        />
        <TotalTile
          label="Total Discharging"
          value={series.totalDischarging}
          unit="Wh"
          color={DSCHG_COLOR}
          Icon={ArrowDown}
        />
      </View>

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
          </Svg>
        ) : null}
      </View>

      {/* X axis labels */}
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

      {/* X axis title — changes per period (Hour of day / range / Day of month / Month / Year). */}
      <Text style={[styles.xAxisTitle, { color: theme.colors.textMuted }]}>
        {series.xAxisLabel}
      </Text>

      {/* Calendar modal */}
      <DateRangeCalendar
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        onApply={onApplyCustom}
        initial={customRange}
      />
    </Card>
  );
}

// ---------- Period dropdown ----------

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Last Week' },
  { key: 'month', label: 'Last Month' },
  { key: 'year', label: 'Last Year' },
  { key: 'total', label: 'Total' },
];

function PeriodDropdown({
  value,
  onChange,
}: {
  value: Period;
  onChange: (p: Period) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const activeLabel =
    value === 'custom'
      ? 'Custom'
      : PERIODS.find((p) => p.key === value)?.label ?? 'Today';

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Select period"
        style={({ pressed }) => [
          styles.dropdownTrigger,
          {
            backgroundColor: theme.colors.bg,
            borderColor: theme.colors.border,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.dropdownTriggerText,
            { color: theme.colors.textPrimary },
          ]}
          numberOfLines={1}
        >
          {activeLabel}
        </Text>
        <ChevronDown size={16} color={theme.colors.textSecondary} strokeWidth={2.4} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableWithoutFeedback onPress={() => setOpen(false)}>
          <View style={styles.dropdownBackdrop}>
            <TouchableWithoutFeedback onPress={() => null}>
              <View
                style={[
                  styles.dropdownMenu,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dropdownMenuLabel,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  SELECT PERIOD
                </Text>
                {PERIODS.map((p) => {
                  const selected = p.key === value;
                  return (
                    <Pressable
                      key={p.key}
                      onPress={() => {
                        onChange(p.key);
                        setOpen(false);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.dropdownItem,
                        pressed && { backgroundColor: theme.colors.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          {
                            color: selected
                              ? CHG_COLOR
                              : theme.colors.textPrimary,
                            fontWeight: selected ? '800' : '500',
                          },
                        ]}
                      >
                        {p.label}
                      </Text>
                      {selected ? (
                        <Check size={16} color={CHG_COLOR} strokeWidth={2.6} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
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
    <View style={styles.totalTile}>
      <View style={[styles.totalIcon, { backgroundColor: softColor(color, 0.14) }]}>
        <Icon size={16} color={color} strokeWidth={2.6} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={[styles.totalLabel, { color: theme.colors.textMuted }]}
          numberOfLines={1}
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

function buildFleetSeries(
  period: Period,
  summary: FleetSummary,
  customRange: { start: Date; end: Date } | null,
  liveToday?: FleetEnergyToday | null,
): FleetSeries {
  const deviceCount = Math.max(1, summary.totalDevices);

  switch (period) {
    case 'today':
      if (liveToday) return buildLiveToday(liveToday);
      return buildHourly(deviceCount, 1, summary);
    case 'week': {
      const today = new Date();
      const weekStart = startOfWeek(subWeeks(today, 1), { weekStartsOn: 0 });
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 0 });
      return buildDaily({
        seed: 2,
        days: 7,
        xTicks: [
          'Sun',
          'Mon',
          'Tue',
          'Wed',
          'Thu',
          'Fri',
          'Sat',
          `${format(weekStart, 'MMM d')}–${format(weekEnd, 'MMM d')}`,
        ].slice(0, 7),
        xAxisLabel: `${format(weekStart, 'MMM d')} – ${format(weekEnd, 'MMM d')}`,
        perDayCharging: summary.energy.chargingKwh / 1.2,
        perDayDischarging: summary.energy.dischargingKwh / 1.2,
      });
    }
    case 'month':
      return buildDaily({
        seed: 3,
        days: 30,
        xTicks: pickEven(30, 6, (i) => `D${i + 1}`),
        xAxisLabel: 'Day of month',
        perDayCharging: summary.energy.chargingKwh,
        perDayDischarging: summary.energy.dischargingKwh,
      });
    case 'year':
      return buildDaily({
        seed: 4,
        days: 12,
        xTicks: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'],
        xAxisLabel: 'Month',
        perDayCharging: summary.energy.chargingKwh * 28,
        perDayDischarging: summary.energy.dischargingKwh * 28,
      });
    case 'total':
      return buildDaily({
        seed: 7,
        days: 8,
        xTicks: ['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7', 'Y8'],
        xAxisLabel: 'Year',
        perDayCharging: summary.energy.chargingKwh * 340,
        perDayDischarging: summary.energy.dischargingKwh * 340,
      });
    case 'custom':
    default: {
      if (!customRange) return buildHourly(deviceCount, 5, summary);
      const days =
        Math.max(1, differenceInCalendarDays(customRange.end, customRange.start)) +
        1;
      const ticks = pickEven(days, 6, (i) =>
        format(addDays(customRange.start, i), 'M/d'),
      );
      return buildDaily({
        seed: 6,
        days,
        xTicks: ticks,
        xAxisLabel: `${format(customRange.start, 'MMM d')} – ${format(
          customRange.end,
          'MMM d',
        )}`,
        perDayCharging: summary.energy.chargingKwh,
        perDayDischarging: summary.energy.dischargingKwh,
      });
    }
  }
}

/**
 * Build a 24-hour series straight from the live `/me/fleet-energy/today`
 * payload — no mock smoothing, no scaling. Totals come from the backend
 * (counter-delta math) and the bars are the per-hour kWh deltas.
 */
function buildLiveToday(live: FleetEnergyToday): FleetSeries {
  const byHour = new Map<number, { chargingKwh: number; dischargingKwh: number }>();
  for (const p of live.hourlyPoints) {
    byHour.set(p.hour, { chargingKwh: p.chargingKwh, dischargingKwh: p.dischargingKwh });
  }
  const points = range(24).map((h) => {
    const row = byHour.get(h);
    return {
      charging: row ? row.chargingKwh : 0,
      discharging: row ? row.dischargingKwh : 0,
    };
  });
  return {
    points,
    xTicks: ['12 AM', '4 AM', '8 AM', '12 PM', '4 PM', '8 PM', '11 PM'],
    xAxisLabel: 'Hour of day',
    totalCharging: live.totalChargingKwh,
    totalDischarging: live.totalDischargingKwh,
  };
}

function buildHourly(
  deviceCount: number,
  seed: number,
  summary: FleetSummary,
): FleetSeries {
  const rand = mulberry32(seed * 97);
  const points = range(24).map((i) => {
    const chargingShape =
      gaussian(i, 10, 3) * 1.7 + gaussian(i, 20, 2) * 0.4;
    const dischargingShape =
      gaussian(i, 11, 3.5) * 1.1 +
      gaussian(i, 19.5, 2.4) * 1.0 +
      gaussian(i, 3, 4) * 0.45;
    const scale = deviceCount * 40;
    return {
      charging: Math.round((chargingShape + rand() * 0.04) * scale),
      discharging: Math.round((dischargingShape + rand() * 0.04) * scale),
    };
  });
  const totalCharging = summary.energy.chargingKwh;
  const totalDischarging = summary.energy.dischargingKwh;
  return {
    points,
    xTicks: ['12 AM', '4 AM', '8 AM', '12 PM', '4 PM', '8 PM', '11 PM'],
    xAxisLabel: 'Hour of day',
    totalCharging,
    totalDischarging,
  };
}

function buildDaily({
  seed,
  days,
  xTicks,
  xAxisLabel,
  perDayCharging,
  perDayDischarging,
}: {
  seed: number;
  days: number;
  xTicks: string[];
  xAxisLabel: string;
  perDayCharging: number;
  perDayDischarging: number;
}): FleetSeries {
  const rand = mulberry32(seed * 131);
  const wave = (i: number) =>
    1 + 0.4 * Math.sin(i / 2.2) + 0.15 * Math.cos(i / 5);
  const raw = range(days).map((i) => ({
    cw: Math.max(0, wave(i) + (rand() - 0.5) * 0.25),
    dw: Math.max(0, wave(i + 1.3) + (rand() - 0.5) * 0.25),
  }));
  const cSum = raw.reduce((a, b) => a + b.cw, 0) || 1;
  const dSum = raw.reduce((a, b) => a + b.dw, 0) || 1;
  const totalCharging = Math.round(perDayCharging);
  const totalDischarging = Math.round(perDayDischarging);
  const points = raw.map((r) => ({
    charging: Math.round((r.cw / cSum) * totalCharging),
    discharging: Math.round((r.dw / dSum) * totalDischarging),
  }));
  return { points, xTicks, xAxisLabel, totalCharging, totalDischarging };
}

function pickEven(
  total: number,
  labelCount: number,
  formatter: (i: number) => string,
): string[] {
  if (total <= labelCount) return range(total).map(formatter);
  const step = (total - 1) / (labelCount - 1);
  return range(labelCount).map((i) => formatter(Math.round(i * step)));
}

// ---------- Helpers ----------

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

/**
 * Total-tile label: show fractional digits when the kWh number is small
 * (live "today" values can be 0.005), full int formatting when large
 * (mock numbers like 1245).
 */
function formatTotalValue(v: number): string {
  if (v === 0) return '0';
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

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  calendarBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },

  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: 140,
    justifyContent: 'space-between',
  },
  dropdownTriggerText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  dropdownMenu: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 8,
  },
  dropdownMenuLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.2,
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
  },
  dropdownItemText: {
    fontSize: 14,
    letterSpacing: 0.1,
  },

  customChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  customChipText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  customChipAction: {
    fontSize: 12,
    fontWeight: '800',
  },

  totalsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  totalTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  totalIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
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

  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: PAD_LEFT,
    marginTop: -6,
  },
  xTick: {
    fontSize: 10,
    fontWeight: '700',
  },
  xAxisTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
    marginTop: 6,
  },
});
