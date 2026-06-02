import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { ArrowDown, MinusCircle, Zap, type LucideIcon } from 'lucide-react-native';

import { useTheme } from '@/theme';
import type { BatteryStatus, SohCyclesPoint } from '@/types/domain';

import { SohVsCyclesChart } from './SohVsCyclesChart';

export type BatteryStatusHeroProps = {
  soc: number; // 0..100
  soh: number; // 0..100
  cycles: number;
  status: BatteryStatus;
  lastUpdatedLocal?: string; // "HH:mm:ss" or similar
  /** Real accumulated SoH-vs-cycles history for the trend chart. */
  sohHistory?: SohCyclesPoint[];
};

const BATTERY_WIDTH = 260;
const BATTERY_HEIGHT = 110;
const TERMINAL_WIDTH = 10;
const FILL_PADDING = 6;
const FILL_INNER_WIDTH = BATTERY_WIDTH - FILL_PADDING * 2;
const FILL_INNER_HEIGHT = BATTERY_HEIGHT - FILL_PADDING * 2;

/**
 * Big battery icon with animated SoC fill. Color shifts red <20 / amber <40 / green >=40.
 * Below: SoC %, status chip (IDLE/CHARGING/DISCHARGING), SoH %, Cycles.
 * This is the app's hero widget on the Overview tab — replaces the solar power-flow
 * diagram because the BMS telemetry is battery-centric (no Production/Grid/Load).
 */
export function BatteryStatusHero({
  soc,
  soh,
  cycles,
  status,
  lastUpdatedLocal,
  sohHistory,
}: BatteryStatusHeroProps) {
  const theme = useTheme();
  const fill = useSharedValue(0);

  useEffect(() => {
    fill.value = withTiming(Math.max(0, Math.min(100, soc)), { duration: 700 });
  }, [soc, fill]);

  const fillColor = useMemo(() => {
    if (soc < 20) return theme.colors.socLow;
    if (soc < 40) return theme.colors.socMid;
    return theme.colors.socGood;
  }, [soc, theme]);

  const fillStyle = useAnimatedStyle(() => ({
    width: (fill.value / 100) * FILL_INNER_WIDTH,
  }));

  const statusVisual = statusVisualFor(status, theme.colors);

  return (
    <View style={styles.root}>
      <View style={styles.batteryRow}>
        <View style={styles.batteryShell}>
          <Svg width={BATTERY_WIDTH} height={BATTERY_HEIGHT}>
            <Rect
              x={1}
              y={1}
              width={BATTERY_WIDTH - 2}
              height={BATTERY_HEIGHT - 2}
              rx={18}
              ry={18}
              fill={theme.colors.surface}
              stroke={theme.colors.border}
              strokeWidth={2}
            />
          </Svg>
          <View style={styles.fillContainer} pointerEvents="none">
            <Animated.View
              style={[
                { backgroundColor: fillColor, borderRadius: 12, height: FILL_INNER_HEIGHT },
                fillStyle,
              ]}
            />
          </View>
          <View style={styles.socTextOverlay} pointerEvents="none">
            <Text
              style={[
                styles.socText,
                { color: theme.colors.textPrimary, ...theme.typography.displayLg },
              ]}
            >
              {Math.round(soc)}
              <Text style={{ ...theme.typography.h2 }}>%</Text>
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.terminal,
            {
              backgroundColor: theme.colors.border,
              height: BATTERY_HEIGHT * 0.5,
              width: TERMINAL_WIDTH,
              borderTopRightRadius: 4,
              borderBottomRightRadius: 4,
            },
          ]}
        />
      </View>

      <View style={styles.statusRow}>
        <StatusPill visual={statusVisual} />
        {lastUpdatedLocal ? (
          <Text style={[styles.updated, { color: theme.colors.textMuted, ...theme.typography.caption }]}>
            Updated {lastUpdatedLocal}
          </Text>
        ) : null}
      </View>

      <View style={styles.chartWrap}>
        <SohVsCyclesChart soh={soh} cycles={cycles} data={sohHistory} />
      </View>
    </View>
  );
}

type StatusVisual = {
  label: string;
  fg: string;
  bg: string;
  Icon: LucideIcon;
};

/**
 * Maps the BMS `BatteryStatus` to a visually-distinct pill:
 *   CHG   → brand green   · Zap icon         · "CHARGING"
 *   DSCHG → warning amber · ArrowDown icon   · "DISCHARGING"
 *   IDLE  → muted grey    · MinusCircle icon · "IDLE"
 */
function statusVisualFor(
  status: BatteryStatus,
  c: ReturnType<typeof useTheme>['colors'],
): StatusVisual {
  switch (status) {
    case 'CHG':
      return { label: 'CHARGING', fg: c.brand, bg: c.brandSoft, Icon: Zap };
    case 'DSCHG':
      return {
        label: 'DISCHARGING',
        fg: c.warning,
        bg: c.warningSoft,
        Icon: ArrowDown,
      };
    case 'IDLE':
    default:
      return {
        label: 'IDLE',
        fg: c.textSecondary,
        bg: c.border,
        Icon: MinusCircle,
      };
  }
}

function StatusPill({ visual }: { visual: StatusVisual }) {
  const { Icon, label, fg, bg } = visual;
  return (
    <View style={[styles.statusPill, { backgroundColor: bg }]}>
      <Icon
        size={14}
        color={fg}
        strokeWidth={2.6}
        fill={Icon === Zap ? fg : undefined}
      />
      <Text style={[styles.statusPillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingVertical: 12 },
  batteryRow: {
    width: BATTERY_WIDTH + TERMINAL_WIDTH + 4,
    height: BATTERY_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },
  batteryShell: {
    width: BATTERY_WIDTH,
    height: BATTERY_HEIGHT,
    justifyContent: 'center',
    position: 'relative',
  },
  fillContainer: {
    position: 'absolute',
    left: FILL_PADDING,
    right: FILL_PADDING,
    top: FILL_PADDING,
    bottom: FILL_PADDING,
    justifyContent: 'center',
  },
  terminal: { marginLeft: 2 },
  socTextOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  socText: { letterSpacing: -1 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  updated: {},
  chartWrap: {
    width: '100%',
    marginTop: 18,
  },
});
