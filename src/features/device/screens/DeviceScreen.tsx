import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Battery,
  BatteryCharging,
  BatteryWarning,
  Check,
  ChevronRight,
  Repeat,
  WifiOff,
} from 'lucide-react-native';

import { AppHeader } from '@/components/AppHeader';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Skeleton } from '@/components/Skeleton';
import { useDeviceLatest, useDevices } from '@/hooks/useBackendDevices';
import { useFleetEnergyToday } from '@/hooks/useFleetEnergyToday';
import { useResetScrollOnTab } from '@/hooks/useResetScrollOnTab';
import { useSohCyclesHistory } from '@/hooks/useSohCyclesHistory';
import { usePlantStore } from '@/store/plantStore';
import { useTheme } from '@/theme';
import type { Plant } from '@/types/domain';

import { BatteryStatusHero } from '@/features/overview/components/BatteryStatusHero';
import { CellBalanceStatusCard } from '@/features/overview/components/CellBalanceStatusCard';
import { EnergyFlowCard } from '@/features/overview/components/EnergyFlowCard';
// import { FlowGraphCard } from '@/features/overview/components/FlowGraphCard';
import { TemperatureDualCard } from '@/features/overview/components/TemperatureDualCard';

/**
 * Device tab — the single home for per-device data.
 *
 * Top: an "Active device" header card with a **Switch** button that toggles
 * an inline list of the user's other linked devices. Selecting one updates
 * `plantStore.currentPlantId` — no cross-tab navigation — and the telemetry
 * cards below re-render with the new device's data.
 *
 * Below: all the per-device cards (battery hero, flow graph, temperature,
 * load, energy flow). These previously lived on the Dashboard; the Dashboard
 * is now reserved for fleet-wide aggregates.
 */
export function DeviceScreen() {
  const theme = useTheme();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const {
    plants,
    isLoading,
    isError: devicesError,
    refetch: refetchDevices,
  } = useDevices();
  const currentId = usePlantStore((s) => s.currentPlantId);
  const setCurrent = usePlantStore((s) => s.setCurrentPlantId);

  const { active, others } = useMemo(() => {
    const list = plants ?? [];
    const activePlant =
      list.find((p) => p.id === currentId) ?? list[0] ?? null;
    const rest = activePlant
      ? list.filter((p) => p.id !== activePlant.id)
      : list;
    return { active: activePlant, others: rest };
  }, [plants, currentId]);

  const {
    data: telemetry,
    isLoading: telemetryLoading,
    isError: telemetryError,
    awaiting: awaitingFirstReading,
    refetch: refetchTelemetry,
  } = useDeviceLatest(active?.id);

  const { energy: fleetEnergyToday } = useFleetEnergyToday();

  // Real SoH-vs-cycles trend, accumulated on-device from each live reading.
  const sohHistory = useSohCyclesHistory(
    active?.id,
    telemetry?.soh,
    telemetry?.cycles,
    telemetry?.at,
  );

  const onSwitchDevice = async (id: string) => {
    await setCurrent(id);
    setSwitcherOpen(false);
  };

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
        {active ? (
          <>
            <ActiveDeviceHeader
              plant={active}
              loading={false}
              canSwitch={others.length > 0}
              switcherOpen={switcherOpen}
              onToggleSwitcher={() => setSwitcherOpen((v) => !v)}
            />

            {switcherOpen ? (
              <View style={styles.switcherWrap}>
                <SectionLabel text={`Other devices · ${others.length}`} />
                {others.length === 0 ? (
                  <EmptyOthers />
                ) : (
                  others.map((p) => (
                    <OtherDeviceRow
                      key={p.id}
                      plant={p}
                      onPress={() => void onSwitchDevice(p.id)}
                    />
                  ))
                )}
              </View>
            ) : null}

            {/* Telemetry body — awaiting / error / loading / has-data */}
            {awaitingFirstReading ? (
              <Card style={styles.awaitingCard}>
                <Text
                  style={[styles.awaitingText, { color: theme.colors.textMuted }]}
                >
                  Waiting for first reading…
                </Text>
              </Card>
            ) : telemetryError && !telemetry ? (
              <EmptyState
                tone="danger"
                icon={WifiOff}
                title="Couldn’t load this device"
                description="We couldn’t fetch the latest reading. Check your connection and try again."
                cta={{ label: 'Try again', onPress: () => refetchTelemetry() }}
              />
            ) : !telemetry || telemetryLoading ? (
              <View style={styles.skeletonBlock}>
                <Skeleton height={220} radius={16} />
                <Skeleton height={180} radius={16} />
                <Skeleton height={100} radius={16} />
                <Skeleton height={120} radius={16} />
                <Skeleton height={260} radius={16} />
              </View>
            ) : (
              <>
                <View style={styles.sectionSpacer} />
            <Card style={{ paddingVertical: 20 }}>
              <BatteryStatusHero
                soc={telemetry.soc}
                soh={telemetry.soh}
                cycles={telemetry.cycles}
                status={telemetry.status}
                lastUpdatedLocal={telemetry.localTime}
                sohHistory={sohHistory}
              />
            </Card>

            <View style={styles.sectionSpacer} />
            <TemperatureDualCard
              maxTempC={telemetry.maxTempC}
              minTempC={telemetry.minTempC}
            />

            <View style={styles.sectionSpacerLarge} />
            <EnergyFlowCard
              chargingWhToday={telemetry.chargingWhToday}
              dischargingWhToday={telemetry.dischargingWhToday}
              liveTodayHourly={fleetEnergyToday}
            />

            <View style={styles.sectionSpacerLarge} />
            <CellBalanceStatusCard
              cbStatus={telemetry.cbStatus}
              totalCells={telemetry.totalCells}
              avgVoltage={telemetry.avgVoltage}
              soc={telemetry.soc}
            />

            {/* Flow graph hidden for now.
            <View style={styles.sectionSpacerLarge} />
            <FlowGraphCard soc={telemetry.soc} status={telemetry.status} />
            */}
              </>
            )}
          </>
        ) : isLoading ? (
          <ActiveDeviceHeader
            plant={null}
            loading
            canSwitch={false}
            switcherOpen={false}
            onToggleSwitcher={() => {}}
          />
        ) : devicesError ? (
          <EmptyState
            tone="danger"
            icon={WifiOff}
            title="Couldn’t load your devices"
            description="Check your connection and try again."
            cta={{ label: 'Try again', onPress: () => void refetchDevices() }}
          />
        ) : (
          <EmptyState
            icon={BatteryWarning}
            title="No device linked yet"
            description="Once a battery pack is linked to your account, its live data will show up here."
          />
        )}
      </ScrollView>
    </View>
  );
}

// ------- Active device header (with Switch toggle) -------

function ActiveDeviceHeader({
  plant,
  loading,
  canSwitch,
  switcherOpen,
  onToggleSwitcher,
}: {
  plant: Plant | null;
  loading: boolean;
  canSwitch: boolean;
  switcherOpen: boolean;
  onToggleSwitcher: () => void;
}) {
  const theme = useTheme();

  if (!plant) {
    return (
      <Card style={styles.emptyHeader}>
        <Text
          style={[{ color: theme.colors.textMuted, ...theme.typography.body }]}
        >
          {loading ? 'Loading your device…' : 'No device linked yet.'}
        </Text>
      </Card>
    );
  }

  return (
    <View
      style={[
        styles.activeCard,
        {
          backgroundColor: theme.colors.brandSoft,
          borderColor: theme.colors.brand,
        },
      ]}
    >
      <View style={styles.activeTopRow}>
        <View
          style={[styles.activeIcon, { backgroundColor: theme.colors.brand }]}
        >
          <BatteryCharging size={24} color="#FFFFFF" strokeWidth={2.2} />
        </View>
        <View style={styles.activeChip}>
          <Check size={12} color="#FFFFFF" strokeWidth={3} />
          <Text style={styles.activeChipText}>ACTIVE</Text>
        </View>
      </View>

      <Text
        style={[styles.activeName, { color: theme.colors.textPrimary }]}
        numberOfLines={1}
      >
        {plant.name}
      </Text>

      {plant.cellCount > 0 ? (
        <View style={styles.activeBadges}>
          <Badge
            label={plant.type === 'ev' ? 'EV' : 'ESS'}
            tone={plant.type === 'ev' ? 'info' : 'positive'}
          />
          <Badge label={`${plant.cellCount} cells`} tone="neutral" />
        </View>
      ) : null}

      {canSwitch ? (
        <Pressable
          onPress={onToggleSwitcher}
          accessibilityRole="button"
          accessibilityLabel={
            switcherOpen ? 'Hide other devices' : 'Switch device'
          }
          style={({ pressed }) => [
            styles.switchBtn,
            { backgroundColor: theme.colors.surface },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Repeat size={14} color={theme.colors.brand} strokeWidth={2.4} />
          <Text style={[styles.switchBtnText, { color: theme.colors.brand }]}>
            {switcherOpen ? 'Hide devices' : 'Switch device'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ------- Pieces -------

function SectionLabel({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
      {text}
    </Text>
  );
}

function OtherDeviceRow({
  plant,
  onPress,
}: {
  plant: Plant;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${plant.name}`}
      style={({ pressed }) => (pressed ? { opacity: 0.85 } : null)}
    >
      <Card style={styles.otherCard}>
        <View style={styles.otherRow}>
          <View
            style={[
              styles.otherIcon,
              {
                backgroundColor: theme.colors.brandSoft,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <Battery size={20} color={theme.colors.brand} strokeWidth={2} />
          </View>
          <View style={styles.otherText}>
            <Text
              style={[styles.otherName, { color: theme.colors.textPrimary }]}
              numberOfLines={1}
            >
              {plant.name}
            </Text>
            {plant.cellCount > 0 ? (
              <View style={styles.otherBadges}>
                <Badge
                  label={plant.type === 'ev' ? 'EV' : 'ESS'}
                  tone={plant.type === 'ev' ? 'info' : 'positive'}
                />
                <Badge label={`${plant.cellCount} cells`} tone="neutral" />
              </View>
            ) : null}
          </View>
          <ChevronRight size={20} color={theme.colors.textMuted} />
        </View>
      </Card>
    </Pressable>
  );
}

function EmptyOthers() {
  const theme = useTheme();
  return (
    <Card style={styles.emptyCard}>
      <Text style={[styles.emptyText, { color: theme.colors.textMuted }]}>
        No other devices linked to your account yet.
      </Text>
    </Card>
  );
}

// ------- Styles -------

const styles = StyleSheet.create({
  root: { flex: 1 },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },

  // Active card
  activeCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
  },
  emptyHeader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  activeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  activeIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0FA874',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  activeChipText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  activeName: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  activeSerial: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '500',
  },
  activeBadges: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  switchBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  switchBtnText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },

  // Switcher
  switcherWrap: {
    marginTop: 14,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginLeft: 4,
  },

  // Other rows
  otherCard: {
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  otherIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherText: { flex: 1 },
  otherName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  otherSerial: {
    marginTop: 2,
    fontSize: 12.5,
    fontWeight: '500',
  },
  otherBadges: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },

  // Empty
  emptyCard: {
    padding: 18,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },

  // Telemetry spacers
  skeletonBlock: {
    marginTop: 16,
    gap: 12,
  },
  awaitingCard: {
    marginTop: 16,
    paddingVertical: 32,
    alignItems: 'center',
  },
  awaitingText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionSpacer: {
    height: 12,
  },
  sectionSpacerLarge: {
    height: 16,
  },
});
