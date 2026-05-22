import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/AppHeader';
import { useResetScrollOnTab } from '@/hooks/useResetScrollOnTab';
import { Skeleton } from '@/components/Skeleton';
import { AlertsSheet } from '@/features/alerts/components/AlertsSheet';
import { useFleetSummary } from '@/hooks/useFleetSummary';
import { useTheme } from '@/theme';

import { DeviceStatusCard } from '../components/DeviceStatusCard';
import { FleetEnergyCard } from '../components/FleetEnergyCard';
import { FleetKpis } from '../components/FleetKpis';
import { FleetMetricsRow } from '../components/FleetMetricsRow';

/**
 * Dashboard tab — fleet-wide overview.
 *
 * Shows aggregated data across every battery pack the customer owns: total
 * device count, status mix, energy flow, temperature, and active alerts.
 * Per-device details live on the Device tab — the Dashboard is strictly a
 * portfolio summary.
 */
export function DashboardScreen() {
  const theme = useTheme();
  const { summary, isLoading } = useFleetSummary();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  useResetScrollOnTab(scrollRef);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <AppHeader />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
            Overview of all your devices
          </Text>

        </View>

        {isLoading && !summary ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={88} radius={14} />
            <Skeleton height={88} radius={14} />
            <Skeleton height={160} radius={14} />
            <Skeleton height={260} radius={14} />
          </View>
        ) : !summary ? (
          <EmptyState />
        ) : (
          <>
            <FleetKpis summary={summary} />

            <View style={styles.spacer} />
            <DeviceStatusCard summary={summary} />

            <View style={styles.spacer} />
            <FleetEnergyCard summary={summary} />

            <View style={styles.spacer} />
            <FleetMetricsRow
              summary={summary}
              onViewAlerts={() => setAlertsOpen(true)}
            />
          </>
        )}
      </ScrollView>

      <AlertsSheet
        visible={alertsOpen}
        onClose={() => setAlertsOpen(false)}
      />
    </View>
  );
}

function EmptyState() {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <Text
        style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}
      >
        No devices yet
      </Text>
      <Text style={[styles.emptyBody, { color: theme.colors.textMuted }]}>
        Once you link a battery pack to your account, a fleet-wide overview
        will appear here.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
  },
  headerBlock: {
    marginBottom: 14,
    gap: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  spacer: {
    height: 12,
  },
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyBody: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
