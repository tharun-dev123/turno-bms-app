import { useEffect } from 'react';

import { usePlantStore } from '@/store/plantStore';

import { useDevices } from './useBackendDevices';

/**
 * Guarantees a selected plant for the authenticated flow.
 *
 * Fetches the user's plants and, if none is currently selected (or the
 * selected id no longer exists), auto-selects the first plant.
 * Call this once at the root of the authenticated tree so every main-tab
 * screen can assume `useCurrentPlant()` returns a real plant.
 */
export function useEnsureCurrentPlant(): void {
  const { plants } = useDevices();
  const currentId = usePlantStore((s) => s.currentPlantId);
  const setCurrent = usePlantStore((s) => s.setCurrentPlantId);

  useEffect(() => {
    if (!plants || plants.length === 0) return;
    const stillExists = currentId && plants.some((p) => p.id === currentId);
    if (stillExists) return;
    const first = plants[0];
    if (!first) return;
    void setCurrent(first.id);
  }, [plants, currentId, setCurrent]);
}
