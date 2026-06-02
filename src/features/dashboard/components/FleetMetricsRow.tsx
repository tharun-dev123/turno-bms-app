import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, ChevronRight } from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';

export type FleetAlertCounts = {
  total: number;
  critical: number;
  warning: number;
};

type Props = {
  /**
   * Fleet alert counts. The backend does not yet expose a fleet-alerts
   * aggregate, so this defaults to zeros — never mock numbers.
   */
  alerts?: FleetAlertCounts;
  onViewAlerts?: () => void;
};

const NO_ALERTS: FleetAlertCounts = { total: 0, critical: 0, warning: 0 };

/**
 * Active Alerts summary card. Temperature Overview was removed — it had no
 * real telemetry source. Alert counts default to 0 until a fleet-alerts
 * endpoint exists.
 */
export function FleetMetricsRow({ alerts = NO_ALERTS, onViewAlerts }: Props) {
  return (
    <View style={styles.wrap}>
      <AlertsCard alerts={alerts} onViewAlerts={onViewAlerts} />
    </View>
  );
}

function AlertsCard({
  alerts,
  onViewAlerts,
}: {
  alerts: FleetAlertCounts;
  onViewAlerts?: () => void;
}) {
  const theme = useTheme();
  return (
    <Card style={styles.card}>
      <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
        Active Alerts
      </Text>
      <View style={styles.row}>
        <IconBadge
          icon={
            <AlertTriangle
              size={20}
              color={theme.colors.danger}
              strokeWidth={2.2}
            />
          }
          bg={theme.colors.dangerSoft}
        />
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowLabel, { color: theme.colors.textMuted }]}>
            Total Alerts
          </Text>
          <Text
            style={[styles.rowValue, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
          >
            {alerts.total}
          </Text>
        </View>
      </View>
      <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
      <View style={styles.minMaxRow}>
        <View style={styles.minMaxTile}>
          <Text style={[styles.miniLabel, { color: theme.colors.textMuted }]}>
            Critical
          </Text>
          <Text style={[styles.miniValue, { color: theme.colors.danger }]}>
            {alerts.critical}
          </Text>
        </View>
        <View style={styles.minMaxTile}>
          <Text style={[styles.miniLabel, { color: theme.colors.textMuted }]}>
            Warnings
          </Text>
          <Text style={[styles.miniValue, { color: theme.colors.warning }]}>
            {alerts.warning}
          </Text>
        </View>
      </View>
      {onViewAlerts ? (
        <Pressable
          onPress={onViewAlerts}
          hitSlop={6}
          accessibilityRole="button"
          style={({ pressed }) => [styles.viewRow, pressed && { opacity: 0.7 }]}
        >
          <Text style={[styles.viewText, { color: theme.colors.info }]}>
            View all alerts
          </Text>
          <ChevronRight size={14} color={theme.colors.info} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </Card>
  );
}

function IconBadge({ icon, bg }: { icon: ReactNode; bg: string }) {
  return <View style={[styles.iconBadge, { backgroundColor: bg }]}>{icon}</View>;
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  card: {
    gap: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  rowValue: {
    marginTop: 2,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  minMaxRow: {
    flexDirection: 'row',
    gap: 12,
  },
  minMaxTile: {
    flex: 1,
    gap: 2,
  },
  miniLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  miniValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  viewText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
