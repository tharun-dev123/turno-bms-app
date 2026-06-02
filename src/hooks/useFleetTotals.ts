import { useQuery } from '@tanstack/react-query';

import { getFleetSummary, type FleetSummaryResponse } from '@/lib/api/backendEndpoints';
import { useAuthStore } from '@/store/authStore';

export type FleetTotals = FleetSummaryResponse;

/**
 * v0 fleet totals — only totalDevices / online / offline counts.
 *
 * Backed by `GET /api/v1/me/fleet-summary`. Richer aggregates (SoC
 * distribution, fleet alerts, historical energy) will be added once those
 * backend endpoints exist — until then the dependent cards show empty states
 * rather than fabricated values.
 */
export function useFleetTotals(): {
  totals: FleetTotals | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const token = useAuthStore((s) => s.token);

  const q = useQuery<FleetTotals | null>({
    queryKey: ['backend', 'fleet-summary'],
    enabled: Boolean(token),
    queryFn: () => getFleetSummary(),
    refetchInterval: 30_000,
  });

  return {
    totals: q.data ?? null,
    isLoading: q.isLoading,
    isError: q.isError,
    refetch: () => void q.refetch(),
  };
}
