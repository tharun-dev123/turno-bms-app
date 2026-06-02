import type { Alert } from '@/types/domain';

/**
 * Alerts for a plant.
 *
 * The battery backend does not yet expose a per-device alerts endpoint, so
 * there is no real data source — this hook reports an explicit empty result
 * (never mock alerts). The UI renders its empty state. When the backend ships
 * `GET /api/v1/devices/:uuid/alerts`, swap the body for a `useQuery` call and
 * everything downstream keeps working.
 */
export function useAlerts(_plantId: string | undefined): {
  alerts: Alert[];
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  refetch: () => Promise<unknown>;
} {
  return {
    alerts: [],
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: () => Promise.resolve(),
  };
}

/**
 * Mark an alert as read. No-op until the backend exposes alerts; kept so the
 * call site (AlertsSheet) has a stable API.
 */
export function useMarkAlertRead(_plantId: string | undefined): {
  mutate: (id: string) => void;
} {
  return { mutate: () => {} };
}
