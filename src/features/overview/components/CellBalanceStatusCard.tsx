import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Stop } from 'react-native-svg';
import {
  BatteryCharging,
  BatteryFull,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';

export type CellBalanceStatusCardProps = {
  cbStatus: string;
  totalCells: number;
  avgVoltage: number; // volts
  soc: number; // 0..100
};

const BALANCING_FG = '#16A34A';
const BALANCED_FG = '#2F6BF5';
const TICK_BLUE = '#2F6BF5';
const TICK_TEAL = '#14B8A6';
const TICK_GREEN = '#22C55E';

/**
 * Cell balance status card. Top half is a tick-ring dial with the BMS
 * `cb_status` decoded into a label ("BALANCING" / "NOT BALANCING"); bottom
 * half is a row of three progress-ring stat tiles for total cells, average
 * cell voltage, and pack SoC.
 */
export function CellBalanceStatusCard({
  cbStatus,
  totalCells,
  avgVoltage,
  soc,
}: CellBalanceStatusCardProps) {
  const theme = useTheme();
  const balancing = useMemo(() => isBalancing(cbStatus), [cbStatus]);

  return (
    <Card style={styles.card}>
      <View style={styles.headerBlock}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Cell Balance Status
        </Text>
      </View>

      <View style={styles.dialWrap}>
        <TickRing size={240} ticks={56} />
        <View style={styles.dialCenter} pointerEvents="none">
          <Text
            style={[
              styles.dialValue,
              { color: balancing ? BALANCING_FG : BALANCED_FG },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {balancing ? 'BALANCING' : 'BALANCED'}
          </Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatRing
          accent={TICK_BLUE}
          fillPct={1}
          icon={BatteryFull}
          value={`${totalCells}`}
          label="TOTAL CELLS"
        />
        <StatRing
          accent={theme.colors.warning}
          fillPct={voltageToFillPct(avgVoltage)}
          icon={Zap}
          value={`${formatVoltage(avgVoltage)} V`}
          label="AVG VOLTAGE"
        />
        <StatRing
          accent="#7C3AED"
          fillPct={clampPct(soc) / 100}
          icon={BatteryCharging}
          value={`${Math.round(soc)}%`}
          label="SOC"
        />
      </View>
    </Card>
  );
}

// ---------- decode helpers ----------

/**
 * The BMS sends a multi-line `cb_status` like:
 *   "Balancing: 1,4,7\nBalancing: \nBalancing: ,,,"
 * Any line that lists at least one cell after "Balancing:" means at least
 * one cell is actively being balanced. Empty lists ("Balancing: ,,,," or
 * "Balancing: ") count as no active balancing.
 */
function isBalancing(raw: string): boolean {
  if (!raw) return false;
  const lines = raw.split(/[\r\n]+/);
  for (const line of lines) {
    const idx = line.toLowerCase().indexOf('balancing:');
    if (idx < 0) continue;
    const payload = line
      .slice(idx + 'balancing:'.length)
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (payload.length > 0) return true;
  }
  return false;
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function formatVoltage(v: number): string {
  if (!Number.isFinite(v) || v <= 0) return '0.000';
  return v.toFixed(3);
}

// Map a per-cell voltage roughly across the LFP working window 2.5–3.65 V
// so the ring fill reads as "where in the band this cell sits".
function voltageToFillPct(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  const min = 2.5;
  const max = 3.65;
  const t = (v - min) / (max - min);
  return Math.max(0.08, Math.min(1, t));
}

// ---------- pieces ----------

/**
 * Multicolour tick ring — small radial bars around a central disk. The bars
 * sweep through blue → teal → green to echo the gradient in the design.
 */
function TickRing({ size, ticks }: { size: number; ticks: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 6;
  const innerR = outerR - 18;

  const items = useMemo(() => {
    const arr: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
    for (let i = 0; i < ticks; i++) {
      const angle = (i / ticks) * Math.PI * 2 - Math.PI / 2;
      const x1 = cx + Math.cos(angle) * innerR;
      const y1 = cy + Math.sin(angle) * innerR;
      const x2 = cx + Math.cos(angle) * outerR;
      const y2 = cy + Math.sin(angle) * outerR;

      // Position-based hue: left half = blue, top = teal, right half = green.
      const t = i / ticks;
      let color = TICK_BLUE;
      if (t > 0.66) color = TICK_GREEN;
      else if (t > 0.33) color = TICK_TEAL;
      arr.push({ x1, y1, x2, y2, color });
    }
    return arr;
  }, [ticks, cx, cy, innerR, outerR]);

  return (
    <Svg width={size} height={size}>
      {items.map((it, i) => (
        <Line
          key={i}
          x1={it.x1}
          y1={it.y1}
          x2={it.x2}
          y2={it.y2}
          stroke={it.color}
          strokeWidth={3}
          strokeLinecap="round"
        />
      ))}
    </Svg>
  );
}

// ---------- stat ring ----------

function StatRing({
  accent,
  fillPct,
  icon: Icon,
  value,
  label,
}: {
  accent: string;
  fillPct: number; // 0..1
  icon: LucideIcon;
  value: string;
  label: string;
}) {
  const theme = useTheme();
  const size = 86;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, fillPct)));
  const gradId = `g-${accent.replace(/[^a-zA-Z0-9]/g, '')}`;
  const softFill = hexToRgba(accent, 0.12);

  return (
    <View style={styles.statCol}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={accent} stopOpacity={0.4} />
              <Stop offset="1" stopColor={accent} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={softFill}
            strokeWidth={stroke}
            fill="transparent"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={`url(#${gradId})`}
            strokeWidth={stroke}
            fill="transparent"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.statCenter} pointerEvents="none">
          <Icon size={18} color={accent} strokeWidth={2.4} />
          <Text
            style={[styles.statValue, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {value}
          </Text>
        </View>
      </View>
      <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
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

// ---------- styles ----------

const styles = StyleSheet.create({
  card: {
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  headerBlock: {
    width: '100%',
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  dialWrap: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  dialValue: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  statsRow: {
    marginTop: 18,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  statCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 6,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
});
