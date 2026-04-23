import { useCallback, useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { usePlants } from '@/hooks/useCurrentPlant';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import type { Plant } from '@/types/domain';
import type { RootStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Main'>;

/**
 * Owns every bit of imperative logic for the Plant List screen:
 *  - fetches the user's plants
 *  - auto-selects and jumps to Main when there's exactly one plant
 *  - restores the last-selected plant if it still exists
 *  - exposes `pick` (user tapped a plant) and `onSignOut` handlers
 *
 * The screen component stays purely declarative.
 */
export function usePlantListController() {
  const nav = useNavigation<Nav>();
  const { plants, isLoading, isRefetching, refetch } = usePlants();
  const currentId = usePlantStore((s) => s.currentPlantId);
  const setCurrent = usePlantStore((s) => s.setCurrentPlantId);
  const signOut = useAuthStore((s) => s.signOut);

  useEffect(() => {
    if (!plants || plants.length === 0) return;

    if (plants.length === 1) {
      const only = plants[0];
      if (!only) return;
      if (currentId !== only.id) void setCurrent(only.id);
      nav.replace('Main');
      return;
    }

    if (currentId && plants.some((p) => p.id === currentId)) {
      nav.replace('Main');
    }
  }, [plants, currentId, setCurrent, nav]);

  const pick = useCallback(
    async (plant: Plant) => {
      await setCurrent(plant.id);
      nav.replace('Main');
    },
    [setCurrent, nav],
  );

  const onSignOut = useCallback(() => {
    void signOut();
  }, [signOut]);

  const onRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  return {
    plants,
    isLoading,
    isRefetching,
    pick,
    onSignOut,
    onRefresh,
  };
}
