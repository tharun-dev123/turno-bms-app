import { useCallback, useEffect, useRef, useState } from 'react';
import {
  InteractionManager,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { BatteryWarning, WifiOff } from 'lucide-react-native';

import { AppHeader } from '@/components/AppHeader';
import { EmptyState } from '@/components/EmptyState';
import { Skeleton } from '@/components/Skeleton';
import { AlertsSheet } from '@/features/alerts/components/AlertsSheet';
import { useFleetEnergyToday } from '@/hooks/useFleetEnergyToday';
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
 * Every block is driven by live backend data and handles four states
 * explicitly: loading (skeleton), error (with retry), empty (EmptyState), and
 * has-data. There are no mock fallbacks.
 *   - Totals / Device-status: `GET /api/v1/me/fleet-summary`
 *   - Energy: `GET /api/v1/me/fleet-energy/today`
 *   - Alerts: no backend source yet → reported as 0.
 */
export function DashboardScreen() {
  const theme = useTheme();
  const {
    totals,
    isLoading: totalsLoading,
    isError: totalsError,
    refetch: refetchTotals,
  } = useFleetTotals();
  const {
    energy,
    isLoading: energyLoading,
    isError: energyError,
    refetch: refetchEnergy,
  } = useFleetEnergyToday();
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
  }, [totals, energy, scrollToTop]);

  const showingTotalsSkeleton = totalsLoading && !totals;
  const hasDevices = !!totals && totals.totalDevices > 0;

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

        {/* Totals (loading / error / empty / has-data) */}
        {showingTotalsSkeleton ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={112} radius={14} />
            <Skeleton height={112} radius={14} />
          </View>
        ) : totalsError && !totals ? (
          <EmptyState
            tone="danger"
            icon={WifiOff}
            title="Couldn’t load fleet summary"
            description="Check your connection and try again."
            cta={{ label: 'Try again', onPress: () => refetchTotals() }}
          />
        ) : hasDevices && totals ? (
          <FleetTotalsKpis totals={totals} />
        ) : (
          <EmptyState
            icon={BatteryWarning}
            title="No devices yet"
            description="Once a battery pack is linked to your account, a fleet-wide overview will appear here."
          />
        )}

        {/* Device Status donut (backend statusBreakdown) */}
        {hasDevices && totals?.statusBreakdown ? (
          <>
            <View style={styles.spacer} />
            <DeviceStatusCard
              totalDevices={totals.totalDevices}
              statusBreakdown={totals.statusBreakdown}
            />
          </>
        ) : null}

        {/* Energy + alerts — only when the fleet has devices */}
        {hasDevices ? (
          <>
            <View style={styles.spacer} />
            {energyLoading && !energy ? (
              <Skeleton height={320} radius={14} />
            ) : energyError && !energy ? (
              <EmptyState
                tone="danger"
                icon={WifiOff}
                title="Couldn’t load energy data"
                description="Check your connection and try again."
                cta={{ label: 'Try again', onPress: () => refetchEnergy() }}
              />
            ) : (
              <FleetEnergyCard liveToday={energy} />
            )}

            <View style={styles.spacer} />
            <FleetMetricsRow onViewAlerts={() => setAlertsOpen(true)} />
          </>
        ) : null}
      </ScrollView>

      <AlertsSheet visible={alertsOpen} onClose={() => setAlertsOpen(false)} />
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
});
