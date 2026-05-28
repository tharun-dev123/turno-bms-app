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
import type { FleetEnergyTodayResponse } from '@/lib/api/backendEndpoints';
import { useTheme } from '@/theme';

type Props = {
  chargingWhToday: number;
  dischargingWhToday: number;
  /**
   * Live hourly energy from `/api/v1/me/fleet-energy/today` (kWh in payload,
   * rescaled to Wh in the card to match the display unit). When provided,
   * the "Today" period renders these real bars instead of the mock shape.
   */
  liveTodayHourly?: FleetEnergyTodayResponse | null;
};

type Period = 'today' | 'week' | 'month' | 'year' | 'total' | 'custom';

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
 * Energy Flow card — bar chart view.
 *
 *   Period selector: Today · Yesterday · Last Month · Last Year · [Custom]
 *   Summary tiles:   Total Charging / Total Discharging + period-over-period delta
 *   Chart:           Divergent bars — green above zero (charging),
 *                                    red below zero (discharging)
 *                    Labeled Y axis (kWh) and X axis (period-dependent).
 *
 * The Custom period opens a calendar range picker (`DateRangeCalendar`).
 * Selected range is shown inline and its bars are bucketed by day.
 */
export function EnergyFlowCard({
  chargingWhToday,
  dischargingWhToday,
  liveTodayHourly,
}: Props) {
  const theme = useTheme();
  const { chg: CHG_COLOR, dschg: DSCHG_COLOR } = useChartColors();
  const [period, setPeriod] = useState<Period>('today');
  const [customRange, setCustomRange] = useState<{
    start: Date;
    end: Date;
  } | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const series = useMemo(
    () =>
      buildSeries(
        period,
        Math.max(1, chargingWhToday),
        Math.max(1, dischargingWhToday),
        customRange,
        liveTodayHourly ?? null,
      ),
    [period, chargingWhToday, dischargingWhToday, customRange, liveTodayHourly],
  );

  const onPickPeriod = (next: Period) => {
    if (next === 'custom') {
      setCalendarOpen(true);
      return;
    }
    setPeriod(next);
  };

  const onApplyCustom = (r: { start: Date; end: Date }) => {
    setCustomRange(r);
    setPeriod('custom');
  };

  const customActive = period === 'custom' && !!customRange;

  return (
    <Card style={styles.card}>
      {/* Header: title + subtitle on left, actions row below */}
      <View style={styles.headerBlock}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Energy Flow
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
          Charging and discharging overview
        </Text>
      </View>

      {/* Actions: [calendar button · left]   [dropdown · right] */}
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

      {period === 'custom' && customRange ? (
        <View
          style={[
            styles.customChip,
            { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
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
            <Text style={[styles.customChipAction, { color: theme.colors.brand }]}>
              Change
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Summary — live BMS values (pack_voltage × charging_ah / 1000 → kWh) */}
      <View style={[styles.summary, { backgroundColor: theme.colors.bg }]}>
        <SummaryTile
          label="Energy Charged"
          value={chargingWhToday}
          accent={CHG_COLOR}
          Icon={ArrowUp}
        />
        <View
          style={[styles.summaryDivider, { backgroundColor: theme.colors.border }]}
        />
        <SummaryTile
          label="Energy Discharged"
          value={dischargingWhToday}
          accent={DSCHG_COLOR}
          Icon={ArrowDown}
        />
      </View>

      {/* Chart */}
      <EnergyBarChart series={series} />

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

/**
 * Five canonical options. "Custom" is not part of this list — it is driven
 * separately by the calendar button on the left of the actions row. When
 * the user applies a custom range, `period` flips to `'custom'` internally
 * and the dropdown shows "Custom" as its label.
 */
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
  const { chg: CHG_COLOR } = useChartColors();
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
          style={[styles.dropdownTriggerText, { color: theme.colors.textPrimary }]}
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
          <Text style={[styles.summaryUnit, { color: theme.colors.textSecondary }]}>
            Wh
          </Text>
        </View>
      </View>
    </View>
  );
}

// ---------- Bar chart ----------

const CHART_H = 220;
const PAD_LEFT = 40;
const PAD_RIGHT = 10;
const PAD_TOP = 16;
const PAD_BOTTOM = 40;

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

    // Choose Y ticks: ±yMax, ±yMax/2, 0 — tidy and spaced.
    const yTickValues: number[] = [yMax, yMax / 2, 0, -yMax / 2, -yMax].map(
      (v) => Math.round(v),
    );

    // X tick stride — show ~6 labels evenly distributed.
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
                  y={CHART_H - 18}
                  fontSize={10}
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
              y={CHART_H - 4}
              fontSize={10}
              fontWeight="700"
              fill={theme.colors.textMuted}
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
  liveChargingKwh: number,
  liveDischargingKwh: number,
  customRange: { start: Date; end: Date } | null,
  liveTodayHourly: FleetEnergyTodayResponse | null,
): EnergySeries {
  switch (period) {
    case 'today':
      if (liveTodayHourly) return buildLiveTodayHourlySeries(liveTodayHourly);
      return buildHourlySeries({
        seed: 1,
        totalCharging: clampAtLeast(902_000, liveChargingKwh),
        totalDischarging: clampAtLeast(898_000, liveDischargingKwh),
        prevCharging: 802_000,
        prevDischarging: 979_000,
        comparisonLabel: 'vs yesterday',
      });
    case 'week': {
      // Sunday → Saturday of the most recent completed week.
      const today = new Date();
      const weekStart = startOfWeek(subWeeks(today, 1), { weekStartsOn: 0 });
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 0 });
      return buildDailySeries({
        seed: 2,
        days: 7,
        xAxisLabel: `${format(weekStart, 'MMM d')} – ${format(weekEnd, 'MMM d')}`,
        formatTick: (i) => format(addDays(weekStart, i), 'EEEEEE'),
        totalCharging: 5_940_000,
        totalDischarging: 5_810_000,
        prevCharging: 5_620_000,
        prevDischarging: 6_050_000,
        comparisonLabel: 'vs previous week',
      });
    }
    case 'month':
      return buildDailySeries({
        seed: 3,
        days: 30,
        xAxisLabel: 'Day of month',
        formatTick: (i) => `D${i + 1}`,
        totalCharging: 27_540_000,
        totalDischarging: 27_120_000,
        prevCharging: 26_180_000,
        prevDischarging: 26_790_000,
        comparisonLabel: 'vs previous month',
      });
    case 'year':
      return buildDailySeries({
        seed: 4,
        days: 12,
        xAxisLabel: 'Month',
        formatTick: (i) => format(new Date(2025, i, 1), 'MMM'),
        totalCharging: 329_800_000,
        totalDischarging: 324_100_000,
        prevCharging: 312_550_000,
        prevDischarging: 327_050_000,
        comparisonLabel: 'vs previous year',
      });
    case 'total':
      return buildDailySeries({
        seed: 7,
        days: 8,
        xAxisLabel: 'Year',
        formatTick: (i) => `Y${i + 1}`,
        totalCharging: 1_240_000_000,
        totalDischarging: 1_228_500_000,
        prevCharging: 1_050_000_000,
        prevDischarging: 1_089_300_000,
        comparisonLabel: 'lifetime',
      });
    case 'custom':
    default: {
      if (!customRange) {
        // Haven't picked a range yet — mimic "today" so the UI isn't empty.
        return buildHourlySeries({
          seed: 5,
          totalCharging: clampAtLeast(902_000, liveChargingKwh),
          totalDischarging: clampAtLeast(898_000, liveDischargingKwh),
          prevCharging: 802_000,
          prevDischarging: 979_000,
          comparisonLabel: 'vs yesterday',
        });
      }
      const days =
        Math.max(1, differenceInCalendarDays(customRange.end, customRange.start)) +
        1;
      return buildDailySeries({
        seed: 6,
        days,
        xAxisLabel: `${format(customRange.start, 'MMM d')} – ${format(
          customRange.end,
          'MMM d',
        )}`,
        formatTick: (i) => {
          const d = new Date(customRange.start);
          d.setDate(d.getDate() + i);
          return format(d, 'M/d');
        },
        totalCharging: Math.round(65_000 * days),
        totalDischarging: Math.round(62_000 * days),
        prevCharging: Math.round(60_000 * days),
        prevDischarging: Math.round(65_000 * days),
        comparisonLabel: 'vs previous range',
      });
    }
  }
}

type HourlyConfig = {
  seed: number;
  totalCharging: number;
  totalDischarging: number;
  prevCharging: number;
  prevDischarging: number;
  comparisonLabel: string;
};

/**
 * Build the 24-hour series straight from the live `/me/fleet-energy/today`
 * payload — no mock smoothing, no scaling shape. The backend returns kWh;
 * we multiply × 1000 because the rest of this card renders in Wh.
 *
 * Delta vs yesterday is not in the payload, so it's left at 0.
 */
function buildLiveTodayHourlySeries(
  live: FleetEnergyTodayResponse,
): EnergySeries {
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

  const peak = Math.max(
    ...points.map((p) => Math.max(p.charging, p.discharging)),
    1,
  );

  return {
    points,
    xAxisLabel: 'Hour of day',
    yMax: niceCeil(peak),
    totals: {
      charging: live.totalChargingKwh * 1000,
      discharging: live.totalDischargingKwh * 1000,
      chargingDeltaPct: 0,
      dischargingDeltaPct: 0,
      comparisonLabel: 'vs yesterday',
    },
  };
}

function buildHourlySeries(c: HourlyConfig): EnergySeries {
  const hours = 24;
  const rand = mulberry32(c.seed * 97);
  const chargingShape = (i: number) =>
    gaussian(i, 10, 3) * 1.7 + gaussian(i, 20, 2) * 0.4;
  const dischargingShape = (i: number) =>
    gaussian(i, 11, 3.5) * 1.2 +
    gaussian(i, 19.5, 2.4) * 1.0 +
    gaussian(i, 3, 4) * 0.45;

  return finishSeries(
    range(hours).map((i) => ({
      t: format(new Date(2025, 0, 1, i), 'h a'),
      chargingWeight: chargingShape(i) + rand() * 0.04,
      dischargingWeight: dischargingShape(i) + rand() * 0.04,
    })),
    'Hour of day',
    c,
  );
}

type DailyConfig = HourlyConfig & {
  days: number;
  xAxisLabel: string;
  formatTick: (i: number) => string;
};

function buildDailySeries(c: DailyConfig): EnergySeries {
  const rand = mulberry32(c.seed * 131);
  const wave = (i: number) => 1 + 0.4 * Math.sin(i / 2.2) + 0.15 * Math.cos(i / 5);
  return finishSeries(
    range(c.days).map((i) => ({
      t: c.formatTick(i),
      chargingWeight: Math.max(0, wave(i) + (rand() - 0.5) * 0.25),
      dischargingWeight: Math.max(0, wave(i + 1.3) + (rand() - 0.5) * 0.25),
    })),
    c.xAxisLabel,
    c,
  );
}

function finishSeries(
  raw: { t: string; chargingWeight: number; dischargingWeight: number }[],
  xAxisLabel: string,
  c: HourlyConfig,
): EnergySeries {
  const chargingSum = raw.reduce((a, b) => a + b.chargingWeight, 0) || 1;
  const dischargingSum = raw.reduce((a, b) => a + b.dischargingWeight, 0) || 1;

  const points: EnergyPoint[] = raw.map((r) => ({
    t: r.t,
    charging: (r.chargingWeight / chargingSum) * c.totalCharging,
    discharging: (r.dischargingWeight / dischargingSum) * c.totalDischarging,
  }));

  const peak = Math.max(
    ...points.map((p) => Math.max(p.charging, p.discharging)),
    1,
  );
  const yMax = niceCeil(peak);

  return {
    points,
    xAxisLabel,
    yMax,
    totals: {
      charging: c.totalCharging,
      discharging: c.totalDischarging,
      chargingDeltaPct: pctDelta(c.totalCharging, c.prevCharging),
      dischargingDeltaPct: pctDelta(c.totalDischarging, c.prevDischarging),
      comparisonLabel: c.comparisonLabel,
    },
  };
}

// ---------- Math helpers ----------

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
  if (!Number.isFinite(live) || live <= 1) return fallback;
  return live;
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

  // Header actions row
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

  // Dropdown trigger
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

  // Dropdown menu (modal)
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

  // Custom chip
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
