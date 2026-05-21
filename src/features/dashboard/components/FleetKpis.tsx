import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BatteryCharging,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';
import type { FleetSummary } from '@/hooks/useFleetSummary';

type Props = {
  summary: FleetSummary;
};

/**
 * Top-of-dashboard fleet KPIs. Renders as a 2×2 grid on mobile widths.
 *   [ Total Devices ]   [ Online ]
 *   [ Offline       ]   [ Overall Status ]
 */
export function FleetKpis({ summary }: Props) {
  const theme = useTheme();

  const overall = summary.overall;
  const overallColor =
    overall === 'critical'
      ? theme.colors.danger
      : overall === 'attention'
      ? theme.colors.warning
      : theme.colors.positive;
  const overallLabel =
    overall === 'critical'
      ? 'Needs attention'
      : overall === 'attention'
      ? 'Warnings'
      : 'Healthy';
  const overallSub =
    overall === 'critical'
      ? 'Check critical alerts'
      : overall === 'attention'
      ? 'Some alerts pending'
      : 'All systems normal';

  return (
    <View style={styles.grid}>
      <View style={styles.row}>
        <KpiTile
          label="Total Devices"
          value={String(summary.totalDevices)}
          sub="All Devices"
          valueColor={theme.colors.textPrimary}
          icon={
            <BatteryCharging
              size={22}
              color={theme.colors.brand}
              strokeWidth={2.2}
            />
          }
          iconBg={theme.colors.brandSoft}
        />
        <KpiTile
          label="Online"
          value={String(summary.onlineDevices)}
          sub={`${summary.onlinePct.toFixed(1)}%`}
          valueColor={theme.colors.positive}
          subColor={theme.colors.positive}
          icon={<Wifi size={22} color={theme.colors.positive} strokeWidth={2.2} />}
          iconBg={softColor(theme.colors.positive, 0.14)}
        />
      </View>
      <View style={styles.row}>
        <KpiTile
          label="Offline"
          value={String(summary.offlineDevices)}
          sub={`${summary.offlinePct.toFixed(1)}%`}
          valueColor={theme.colors.danger}
          subColor={theme.colors.danger}
          icon={<WifiOff size={22} color={theme.colors.danger} strokeWidth={2.2} />}
          iconBg={softColor(theme.colors.danger, 0.14)}
        />
        <KpiTile
          label="Overall Status"
          value={overallLabel}
          sub={overallSub}
          valueColor={overallColor}
          icon={<ShieldCheck size={22} color={overallColor} strokeWidth={2.2} />}
          iconBg={softColor(overallColor, 0.14)}
          compactValue
        />
      </View>
    </View>
  );
}

function KpiTile({
  label,
  value,
  sub,
  valueColor,
  subColor,
  icon,
  iconBg,
  compactValue,
}: {
  label: string;
  value: string;
  sub: string;
  valueColor: string;
  subColor?: string;
  icon: ReactNode;
  iconBg: string;
  compactValue?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.tileWrap}>
      <Card style={styles.tile}>
        <View style={styles.tileRow}>
          <View style={styles.textCol}>
            <Text
              style={[styles.label, { color: theme.colors.textMuted }]}
              numberOfLines={1}
            >
              {label}
            </Text>
            <Text
              style={[
                compactValue ? styles.valueCompact : styles.value,
                { color: valueColor },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {value}
            </Text>
            <Text
              style={[
                styles.sub,
                { color: subColor ?? theme.colors.textMuted },
              ]}
              numberOfLines={1}
            >
              {sub}
            </Text>
          </View>
          <View style={[styles.iconTile, { backgroundColor: iconBg }]}>
            {icon}
          </View>
        </View>
      </Card>
    </View>
  );
}

function softColor(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const TILE_HEIGHT = 112;

const styles = StyleSheet.create({
  grid: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  tileWrap: {
    flex: 1,
    minWidth: 0,
  },
  tile: {
    flex: 1,
    height: TILE_HEIGHT,
    padding: 12,
    justifyContent: 'center',
  },
  tileRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  valueCompact: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  sub: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
