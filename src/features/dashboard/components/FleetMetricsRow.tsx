import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlertTriangle,
  ChevronRight,
  Thermometer,
} from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';
import type { FleetSummary } from '@/hooks/useFleetSummary';

type Props = {
  summary: FleetSummary;
  onViewAlerts?: () => void;
};

/**
 * Compact summary cards rendered as a stacked row on mobile:
 *   Temperature Overview · Active Alerts.
 */
export function FleetMetricsRow({ summary, onViewAlerts }: Props) {
  return (
    <View style={styles.wrap}>
      {/* Temperature Overview card hidden: values are mock data (hashed from
          plant id), not real telemetry. Re-enable once a live source exists. */}
      {/* <TempCard summary={summary} /> */}
      <AlertsCard summary={summary} onViewAlerts={onViewAlerts} />
    </View>
  );
}

function TempCard({ summary }: { summary: FleetSummary }) {
  const theme = useTheme();
  const { temperature } = summary;
  return (
    <Card style={styles.card}>
      <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
        Temperature Overview
      </Text>
      <View style={styles.row}>
        <IconBadge
          icon={<Thermometer size={20} color={theme.colors.info} strokeWidth={2.2} />}
          bg={theme.colors.infoSoft}
        />
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowLabel, { color: theme.colors.textMuted }]}>
            Average
          </Text>
          <Text
            style={[styles.rowValue, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
          >
            {temperature.average}°C
          </Text>
        </View>
      </View>
      <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
      <View style={styles.minMaxRow}>
        <View style={styles.minMaxTile}>
          <Text style={[styles.miniLabel, { color: theme.colors.textMuted }]}>
            Highest
          </Text>
          <Text style={[styles.miniValue, { color: theme.colors.danger }]}>
            {temperature.highest}°C
          </Text>
        </View>
        <View style={styles.minMaxTile}>
          <Text style={[styles.miniLabel, { color: theme.colors.textMuted }]}>
            Lowest
          </Text>
          <Text style={[styles.miniValue, { color: theme.colors.info }]}>
            {temperature.lowest}°C
          </Text>
        </View>
      </View>
    </Card>
  );
}

function AlertsCard({
  summary,
  onViewAlerts,
}: {
  summary: FleetSummary;
  onViewAlerts?: () => void;
}) {
  const theme = useTheme();
  const { alerts } = summary;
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
          style={({ pressed }) => [
            styles.viewRow,
            pressed && { opacity: 0.7 },
          ]}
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
