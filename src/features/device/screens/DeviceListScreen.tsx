import { useEffect, useRef } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Battery, ChevronRight } from 'lucide-react-native';

import { AppHeader } from '@/components/AppHeader';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { useDevices } from '@/hooks/useBackendDevices';
import { useResetScrollOnTab } from '@/hooks/useResetScrollOnTab';
import { usePlantStore } from '@/store/plantStore';
import { useTheme } from '@/theme';
import type { DeviceStackParamList } from '@/navigation/types';
import type { Plant } from '@/types/domain';

type Nav = NativeStackNavigationProp<DeviceStackParamList, 'DeviceList'>;

/**
 * Landing screen for the Device tab.
 *
 * Shows every plant linked to the customer as a tap-able row. Selecting a
 * row sets `plantStore.currentPlantId` and pushes `DeviceDetails`, where the
 * existing `DeviceScreen` renders the full telemetry UI. The detail screen
 * is untouched — this file is purely additive.
 */
export function DeviceListScreen() {
  const theme = useTheme();
  const nav = useNavigation<Nav>();
  const { plants, isLoading } = useDevices();
  const setCurrent = usePlantStore((s) => s.setCurrentPlantId);
  const listRef = useRef<FlatList<Plant>>(null);
  useResetScrollOnTab(listRef);

  const onSelect = async (plant: Plant) => {
    await setCurrent(plant.id);
    nav.navigate('DeviceDetails');
  };

  // Single-device shortcut: skip the picker and land on the details screen.
  // `replace` so back-press doesn't surface a useless one-row list.
  const soloPlantId =
    !isLoading && plants?.length === 1 ? (plants[0]?.id ?? null) : null;
  useEffect(() => {
    if (!soloPlantId) return;
    void (async () => {
      await setCurrent(soloPlantId);
      nav.replace('DeviceDetails');
    })();
  }, [soloPlantId, setCurrent, nav]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <AppHeader />

      <FlatList
        ref={listRef}
        data={soloPlantId ? [] : plants ?? []}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={RowGap}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
              My Devices
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
              Select a device to view its live data and telemetry.
            </Text>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            loading={isLoading || Boolean(soloPlantId)}
            theme={theme}
          />
        }
        renderItem={({ item }) => (
          <DeviceRow plant={item} onPress={() => void onSelect(item)} />
        )}
      />
    </View>
  );
}

// ---------- Pieces ----------

function DeviceRow({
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
      accessibilityLabel={`Open ${plant.name}`}
      style={({ pressed }) => (pressed ? { opacity: 0.85 } : null)}
    >
      <Card style={styles.card}>
        <View style={styles.row}>
          <View
            style={[
              styles.icon,
              {
                backgroundColor: theme.colors.brandSoft,
                borderRadius: theme.radii.md,
              },
            ]}
          >
            <Battery size={22} color={theme.colors.brand} strokeWidth={2} />
          </View>

          <View style={styles.text}>
            <Text
              style={[styles.name, { color: theme.colors.textPrimary }]}
              numberOfLines={1}
            >
              {plant.name}
            </Text>
            {plant.cellCount > 0 ? (
              <View style={styles.badges}>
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

function EmptyState({
  loading,
  theme,
}: {
  loading: boolean;
  theme: ReturnType<typeof useTheme>;
}) {
  return (
    <Card style={styles.emptyCard}>
      <Text style={[styles.emptyText, { color: theme.colors.textMuted }]}>
        {loading
          ? 'Loading your devices…'
          : 'No devices linked to your account yet.'}
      </Text>
    </Card>
  );
}

function RowGap() {
  return <View style={{ height: 12 }} />;
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  root: { flex: 1 },

  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },

  header: {
    paddingHorizontal: 4,
    paddingBottom: 14,
    gap: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
  },

  card: {
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  icon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  name: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  serial: {
    marginTop: 2,
    fontSize: 12.5,
    fontWeight: '500',
  },
  badges: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },

  emptyCard: {
    padding: 22,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
});
