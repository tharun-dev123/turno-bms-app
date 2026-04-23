import { useQuery } from '@tanstack/react-query';

import { getTelemetry } from '@/lib/api/endpoints';
import { useAuthStore } from '@/store/authStore';
import type { CustomerTelemetry } from '@/types/domain';

/**
 * Live-polling telemetry for a plant. 10-second cadence, pauses when the
 * query goes stale (e.g. screen unmounts). Returns typed CustomerTelemetry.
 */
export function useTelemetry(plantId: string | null | undefined): {
  data: CustomerTelemetry | null | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const token = useAuthStore((s) => s.token);

  const q = useQuery<CustomerTelemetry | null>({
    queryKey: ['telemetry', plantId],
    enabled: Boolean(plantId),
    queryFn: async () => {
      if (!plantId) return null;
      return await getTelemetry(plantId, token);
    },
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  });

  return {
    data: q.data,
    isLoading: q.isLoading,
    isError: q.isError,
    refetch: () => {
      void q.refetch();
    },
  };
}
