import { useMemo } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Battery,
  BatteryCharging,
  Check,
  ChevronRight,
} from 'lucide-react-native';

import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { AppHeader } from '@/components/AppHeader';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { usePlants } from '@/hooks/useCurrentPlant';
import { usePlantStore } from '@/store/plantStore';
import { useTheme } from '@/theme';
import type { MainTabParamList } from '@/navigation/types';
import type { Plant } from '@/types/domain';

type Nav = BottomTabNavigationProp<MainTabParamList, 'Device'>;

/**
 * Device tab — shared `AppHeader` at the top, then:
 *   - the currently selected plant as a highlighted "Active device" card
 *   - a scrollable list of the customer's other devices (tap to switch)
 *
 * Tapping an "Other device" row updates `plantStore.currentPlantId`, which
 * re-renders every screen that reads through `useCurrentPlant()`.
 */
export function DeviceScreen() {
  const theme = useTheme();
  const nav = useNavigation<Nav>();
  const { plants, isLoading, isRefetching, refetch } = usePlants();
  const currentId = usePlantStore((s) => s.currentPlantId);
  const setCurrent = usePlantStore((s) => s.setCurrentPlantId);

  const { active, others } = useMemo(() => {
    const list = plants ?? [];
    const activePlant = list.find((p) => p.id === currentId) ?? list[0] ?? null;
    const rest = activePlant
      ? list.filter((p) => p.id !== activePlant.id)
      : list;
    return { active: activePlant, others: rest };
  }, [plants, currentId]);

  const onSelect = async (id: string) => {
    await setCurrent(id);
    // Jump to Dashboard so the customer immediately sees the new device's data.
    nav.navigate('Dashboard');
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <AppHeader />
      <FlatList
        data={others}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={RowGap}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={theme.colors.brand}
            colors={[theme.colors.brand]}
          />
        }
        ListHeaderComponent={
          <View>
            <SectionLabel text="Active device" />
            <ActiveDeviceCard plant={active} loading={isLoading && !active} />
            <View style={styles.othersHeader}>
              <SectionLabel text="Other devices" />
              {others.length > 0 ? (
                <Text style={[styles.count, { color: theme.colors.textMuted }]}>
                  {others.length}
                </Text>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          !isLoading && others.length === 0 ? <EmptyOthers /> : null
        }
        renderItem={({ item }) => (
          <OtherDeviceRow plant={item} onPress={() => void onSelect(item.id)} />
        )}
      />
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

function ActiveDeviceCard({
  plant,
  loading,
}: {
  plant: Plant | null;
  loading: boolean;
}) {
  const theme = useTheme();

  if (!plant) {
    return (
      <Card style={[styles.activeCard, styles.activeCardEmpty]}>
        <Text
          style={[
            { color: theme.colors.textMuted, ...theme.typography.body },
          ]}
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
      <Text
        style={[styles.activeSerial, { color: theme.colors.textSecondary }]}
        numberOfLines={1}
      >
        {plant.serialNumber}
      </Text>

      <View style={styles.activeBadges}>
        <Badge
          label={plant.type === 'ev' ? 'EV' : 'ESS'}
          tone={plant.type === 'ev' ? 'info' : 'positive'}
        />
        <Badge label={`${plant.cellCount} cells`} tone="neutral" />
      </View>
    </View>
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
            <Text
              style={[styles.otherSerial, { color: theme.colors.textMuted }]}
              numberOfLines={1}
            >
              {plant.serialNumber}
            </Text>
            <View style={styles.otherBadges}>
              <Badge
                label={plant.type === 'ev' ? 'EV' : 'ESS'}
                tone={plant.type === 'ev' ? 'info' : 'positive'}
              />
              <Badge label={`${plant.cellCount} cells`} tone="neutral" />
            </View>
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

function RowGap() {
  return <View style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 4,
  },
  othersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  count: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    marginRight: 4,
  },

  // Active card
  activeCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
  },
  activeCardEmpty: {
    backgroundColor: '#FFFFFF',
    borderColor: 'transparent',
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
});
