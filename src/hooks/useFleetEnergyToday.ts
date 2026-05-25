import { useQuery } from '@tanstack/react-query';

import {
  getFleetEnergyToday,
  type FleetEnergyTodayResponse,
} from '@/lib/api/backendEndpoints';
import { useAuthStore } from '@/store/authStore';

export type FleetEnergyToday = FleetEnergyTodayResponse;

/**
 * Fleet-wide energy for today (Asia/Kolkata day).
 *
 * Backed by `GET /api/v1/me/fleet-energy/today`. Returns totals plus 24
 * hourly buckets (hour = 0..23). Other periods (week / month / year) are
 * deferred until backend coverage and time-bucket logic are extended.
 */
export function useFleetEnergyToday(): {
  energy: FleetEnergyToday | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const token = useAuthStore((s) => s.token);

  const q = useQuery<FleetEnergyToday | null>({
    queryKey: ['backend', 'fleet-energy', 'today'],
    enabled: Boolean(token),
    queryFn: () => getFleetEnergyToday(),
    refetchInterval: 60_000,
  });

  return {
    energy: q.data ?? null,
    isLoading: q.isLoading,
    isError: q.isError,
    refetch: () => void q.refetch(),
  };
}
