import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { PlantListEmpty } from '../components/PlantListEmpty';
import { PlantListHeader } from '../components/PlantListHeader';
import { PlantListItem } from '../components/PlantListItem';
import { PlantListSkeleton } from '../components/PlantListSkeleton';
import { usePlantListController } from '../hooks/usePlantListController';

/**
 * Plant List screen — picks which plant the customer wants to view.
 *
 * Purely declarative: all imperative bits (fetching, auto-selection,
 * restoration, sign-out) live in `usePlantListController`. Each visual
 * piece (header, row, empty, skeleton) is its own component for
 * testability and clean diffs.
 */
export function PlantListScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { plants, isLoading, isRefetching, pick, onSignOut, onRefresh } =
    usePlantListController();

  const showEmpty = !isLoading && (!plants || plants.length === 0);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg, paddingTop: insets.top }]}>
      <PlantListHeader onSignOut={onSignOut} />

      {isLoading ? (
        <PlantListSkeleton />
      ) : showEmpty ? (
        <PlantListEmpty />
      ) : (
        <FlatList
          data={plants}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={RowGap}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={onRefresh}
              tintColor={theme.colors.brand}
              colors={[theme.colors.brand]}
            />
          }
          renderItem={({ item }) => (
            <PlantListItem plant={item} onPress={() => void pick(item)} />
          )}
        />
      )}
    </View>
  );
}

function RowGap() {
  return <View style={{ height: 12 }} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
});
