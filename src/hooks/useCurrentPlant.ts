import { useQuery } from '@tanstack/react-query';

import { listDevices } from '@/lib/api/backendEndpoints';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import type { Plant } from '@/types/domain';

import { DEVICES_QUERY_KEY, deviceToPlant } from './useBackendDevices';

/**
 * The user's devices, shaped as `Plant[]`. Backed by the real
 * `GET /api/v1/devices` endpoint and sharing its React Query cache key with
 * `useDevices()` so the list is fetched once.
 */
export function usePlants(): {
  plants: Plant[] | undefined;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  refetch: () => Promise<unknown>;
} {
  const token = useAuthStore((s) => s.token);
  const q = useQuery<Plant[]>({
    queryKey: DEVICES_QUERY_KEY,
    enabled: Boolean(token),
    queryFn: async () => {
      const list = (await listDevices()) ?? [];
      return list.map(deviceToPlant);
    },
  });
  return {
    plants: q.data,
    isLoading: q.isLoading,
    isError: q.isError,
    isRefetching: q.isRefetching,
    refetch: q.refetch,
  };
}

export function useCurrentPlant(): Plant | null {
  const currentId = usePlantStore((s) => s.currentPlantId);
  const { plants } = usePlants();
  if (!currentId || !plants) return null;
  return plants.find((p) => p.id === currentId) ?? null;
}
