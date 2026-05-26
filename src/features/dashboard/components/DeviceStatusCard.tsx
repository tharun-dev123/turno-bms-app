import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  ArrowDown,
  ArrowUp,
  Pause,
  PowerOff,
  type LucideIcon,
} from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';

export type DeviceStatusBreakdown = {
  charging: number;
  discharging: number;
  idle: number;
  offline: number;
};

type Props = {
  totalDevices: number;
  statusBreakdown: DeviceStatusBreakdown;
  onViewAll?: () => void;
};

const CHG = '#22C55E';
const DSCHG = '#F59E0B';
const IDLE = '#3B82F6';
const OFFLINE = '#9CA3AF';

// Flat circular donut. Single ring, stroke-based segments.
const SIZE = 168;
const STROKE = 22;
const CX = SIZE / 2;
const CY = SIZE / 2;
const RADIUS = SIZE / 2 - STROKE / 2 - 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Device Status card — flat circular donut chart.
 *
 * All four statuses (Charging / Discharging / Idle / Offline) are listed in
 * the legend; only non-zero values render as ring segments. Center shows the
 * total device count.
 */
export function DeviceStatusCard({
  totalDevices,
  statusBreakdown,
  onViewAll,
}: Props) {
  const theme = useTheme();
  const sb = statusBreakdown;
  const total = totalDevices;

  const entries = useMemo(() => {
    return (
      [
        { key: 'charging', label: 'Charging', value: sb.charging, color: CHG, Icon: ArrowUp },
        { key: 'discharging', label: 'Discharging', value: sb.discharging, color: DSCHG, Icon: ArrowDown },
        { key: 'idle', label: 'Idle', value: sb.idle, color: IDLE, Icon: Pause },
        { key: 'offline', label: 'Offline', value: sb.offline, color: OFFLINE, Icon: PowerOff },
      ] as const
    );
  }, [sb]);

  const segments = useMemo(() => {
    const nonZero = entries.filter((e) => e.value > 0);
    if (nonZero.length === 0) return [];

    const sum = nonZero.reduce((a, b) => a + b.value, 0);
    // Start at the top (−90°) and move clockwise.
    let startAngle = -Math.PI / 2;
    return nonZero.map((e) => {
      const angleSpan = (e.value / sum) * Math.PI * 2;
      const endAngle = startAngle + angleSpan;
      const seg = {
        key: e.key,
        color: e.color,
        startAngle,
        endAngle,
        angleSpan,
      };
      startAngle = endAngle;
      return seg;
    });
  }, [entries]);

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Device Status
        </Text>
        {onViewAll ? (
          <Pressable onPress={onViewAll} hitSlop={8}>
            <Text style={[styles.viewAll, { color: theme.colors.info }]}>
              View all
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.donutWrap}>
          <DonutSvg segments={segments} trackColor={theme.colors.border} />
          <View style={styles.donutCenter} pointerEvents="none">
            <Text
              style={[styles.centerValue, { color: theme.colors.textPrimary }]}
            >
              {total}
            </Text>
            <Text
              style={[styles.centerLabel, { color: theme.colors.textMuted }]}
              numberOfLines={1}
            >
              Total Devices
            </Text>
          </View>
        </View>

        <View style={styles.legend}>
          {entries.map((e) => (
            <LegendRow
              key={e.key}
              label={e.label}
              value={e.value}
              total={total}
              color={e.color}
              Icon={e.Icon}
            />
          ))}
        </View>
      </View>
    </Card>
  );
}

// ---------- Donut SVG ----------

type Segment = {
  key: string;
  color: string;
  startAngle: number;
  endAngle: number;
  angleSpan: number;
};

function DonutSvg({
  segments,
  trackColor,
}: {
  segments: Segment[];
  trackColor: string;
}) {
  return (
    <Svg width={SIZE} height={SIZE}>
      {/* Background track — visible behind segments and for the empty state. */}
      <Circle
        cx={CX}
        cy={CY}
        r={RADIUS}
        stroke={trackColor}
        strokeWidth={STROKE}
        fill="none"
      />

      {segments.map((s) => {
        const length = (s.angleSpan / (2 * Math.PI)) * CIRCUMFERENCE;
        // SVG's Circle stroke dash starts at 3 o'clock (angle 0).
        // Rotate so the dash begins at the segment's startAngle.
        const rotateDeg = (s.startAngle * 180) / Math.PI;
        return (
          <Circle
            key={s.key}
            cx={CX}
            cy={CY}
            r={RADIUS}
            stroke={s.color}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${length} ${CIRCUMFERENCE}`}
            strokeLinecap="butt"
            transform={`rotate(${rotateDeg} ${CX} ${CY})`}
          />
        );
      })}
    </Svg>
  );
}

function softColor(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ---------- Legend row ----------

function LegendRow({
  label,
  value,
  total,
  color,
  Icon,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  Icon: LucideIcon;
}) {
  const theme = useTheme();
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <View style={styles.legendRow}>
      <View style={[styles.legendIcon, { backgroundColor: softColor(color, 0.14) }]}>
        <Icon size={14} color={color} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={[styles.legendLabel, { color: theme.colors.textSecondary }]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text
          style={[styles.legendValue, { color }]}
          numberOfLines={1}
        >
          {value} <Text style={styles.legendPct}>({pct.toFixed(1)}%)</Text>
        </Text>
      </View>
    </View>
  );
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
  viewAll: {
    fontSize: 13,
    fontWeight: '700',
  },

  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  donutWrap: {
    width: SIZE,
    height: SIZE,
    position: 'relative',
  },
  donutCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerValue: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  centerLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 2,
  },

  legend: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  legendValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  legendPct: {
    fontSize: 11,
    fontWeight: '600',
  },
});
