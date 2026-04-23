import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { listAlerts, markAlertRead } from '@/lib/api/endpoints';
import { useAuthStore } from '@/store/authStore';
import type { Alert } from '@/types/domain';

function alertsQueryKey(plantId: string | undefined): readonly unknown[] {
  return ['alerts', plantId ?? 'none'] as const;
}

/**
 * Alerts for the given plant. Returns an empty array while loading.
 */
export function useAlerts(plantId: string | undefined): {
  alerts: Alert[];
  isLoading: boolean;
  isRefetching: boolean;
  refetch: () => Promise<unknown>;
} {
  const token = useAuthStore((s) => s.token);
  const q = useQuery<Alert[]>({
    queryKey: alertsQueryKey(plantId),
    queryFn: () => (plantId ? listAlerts(plantId, token) : Promise.resolve([])),
    enabled: Boolean(token) && Boolean(plantId),
  });
  return {
    alerts: q.data ?? [],
    isLoading: q.isLoading,
    isRefetching: q.isRefetching,
    refetch: q.refetch,
  };
}

/**
 * Mark an alert as read (optimistic).
 */
export function useMarkAlertRead(plantId: string | undefined) {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => markAlertRead(id, token),
    onMutate: async (id: string) => {
      const key = alertsQueryKey(plantId);
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Alert[]>(key);
      if (prev) {
        qc.setQueryData<Alert[]>(
          key,
          prev.map((a) => (a.id === id ? { ...a, read: true } : a)),
        );
      }
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(alertsQueryKey(plantId), ctx.prev);
    },
  });
}
