import { useCallback, useEffect, useRef, useState } from 'react';
import {
  InteractionManager,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { AppHeader } from '@/components/AppHeader';
import { Skeleton } from '@/components/Skeleton';
import { AlertsSheet } from '@/features/alerts/components/AlertsSheet';
import { useFleetEnergyToday } from '@/hooks/useFleetEnergyToday';
import { useFleetSummary } from '@/hooks/useFleetSummary';
import { useFleetTotals } from '@/hooks/useFleetTotals';
import { useResetScrollOnTab } from '@/hooks/useResetScrollOnTab';
import { useTheme } from '@/theme';

import { DeviceStatusCard } from '../components/DeviceStatusCard';
import { FleetEnergyCard } from '../components/FleetEnergyCard';
import { FleetMetricsRow } from '../components/FleetMetricsRow';
import { FleetTotalsKpis } from '../components/FleetTotalsKpis';

/**
 * Dashboard tab — fleet-wide overview.
 *
 * Top KPI block (Total / Online / Offline) is live, sourced from
 * `GET /api/v1/me/fleet-summary`. The remaining cards below
 * (Device Status, Fleet Energy, SoC / Temperature / Health / Alerts)
 * run on mock data for demo purposes until the corresponding backend
 * aggregates are implemented and verified.
 */
export function DashboardScreen() {
  const theme = useTheme();
  const { totals, isLoading: totalsLoading, isError: totalsError } = useFleetTotals();
  const { summary, isLoading: summaryLoading } = useFleetSummary();
  const { energy, isLoading: energyLoading } = useFleetEnergyToday();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  useResetScrollOnTab(scrollRef);

  const userScrolledRef = useRef(false);
  const scrollToTop = useCallback(() => {
    if (userScrolledRef.current) return;
    scrollRef.current?.scrollTo({ x: 0, y: 0, animated: false });
    requestAnimationFrame(() => {
      if (!userScrolledRef.current) {
        scrollRef.current?.scrollTo({ x: 0, y: 0, animated: false });
      }
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      userScrolledRef.current = false;
      scrollToTop();
      const interaction = InteractionManager.runAfterInteractions(scrollToTop);
      return () => interaction.cancel();
    }, [scrollToTop]),
  );
  useEffect(() => {
    scrollToTop();
  }, [totals, summary, energy, scrollToTop]);

  const showingTotalsSkeleton = totalsLoading && !totals;
  const showingSummarySkeleton = summaryLoading && !summary;
  const showingEnergySkeleton = energyLoading && !energy;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <AppHeader />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={scrollToTop}
        onScrollBeginDrag={() => {
          userScrolledRef.current = true;
        }}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
            Overview of all your devices
          </Text>
        </View>

        {/* Live totals (backend) */}
        {showingTotalsSkeleton ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={112} radius={14} />
            <Skeleton height={112} radius={14} />
          </View>
        ) : totalsError && !totals ? (
          <ErrorState />
        ) : totals ? (
          <FleetTotalsKpis totals={totals} />
        ) : (
          <EmptyState />
        )}

        {/* Live: Device Status donut (backend statusBreakdown) */}
        {totals?.statusBreakdown ? (
          <>
            <View style={styles.spacer} />
            <DeviceStatusCard
              totalDevices={totals.totalDevices}
              statusBreakdown={totals.statusBreakdown}
            />
          </>
        ) : null}

        {/* Energy Overview — "Today" pulls live data; other periods stay on mock */}
        {showingSummarySkeleton ? (
          <>
            <View style={styles.spacer} />
            <Skeleton height={360} radius={14} />
            <View style={styles.spacer} />
            <Skeleton height={200} radius={14} />
          </>
        ) : summary ? (
          <>
            <View style={styles.spacer} />
            <FleetEnergyCard
              summary={summary}
              liveToday={showingEnergySkeleton ? null : energy}
            />

            <View style={styles.spacer} />
            <FleetMetricsRow
              summary={summary}
              onViewAlerts={() => setAlertsOpen(true)}
            />
          </>
        ) : null}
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
    <View style={styles.message}>
      <Text style={[styles.messageTitle, { color: theme.colors.textPrimary }]}>
        No devices yet
      </Text>
      <Text style={[styles.messageBody, { color: theme.colors.textMuted }]}>
        Once a battery pack is linked to your account, a fleet-wide overview
        will appear here.
      </Text>
    </View>
  );
}

function ErrorState() {
  const theme = useTheme();
  return (
    <View style={styles.message}>
      <Text style={[styles.messageTitle, { color: theme.colors.textPrimary }]}>
        Couldn’t load fleet summary
      </Text>
      <Text style={[styles.messageBody, { color: theme.colors.textMuted }]}>
        Check your connection and try again.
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
  spacer: {
    height: 12,
  },
  message: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  messageTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  messageBody: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
