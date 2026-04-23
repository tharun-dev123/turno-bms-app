import { useQuery } from '@tanstack/react-query';

import { listPlants } from '@/lib/api/endpoints';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import type { Plant } from '@/types/domain';

export function usePlants(): {
  plants: Plant[] | undefined;
  isLoading: boolean;
  isRefetching: boolean;
  refetch: () => Promise<unknown>;
} {
  const token = useAuthStore((s) => s.token);
  const q = useQuery<Plant[]>({
    queryKey: ['plants'],
    queryFn: () => listPlants(token),
    enabled: Boolean(token),
  });
  return {
    plants: q.data,
    isLoading: q.isLoading,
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
