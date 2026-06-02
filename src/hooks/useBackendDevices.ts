import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getDeviceLatest,
  listDevices,
  type BackendDevice,
} from '@/lib/api/backendEndpoints';
import { subscribeToDeviceLatest } from '@/lib/api/wsClient';
import { parseBackendData } from '@/lib/telemetry/parse';
import { useAuthStore } from '@/store/authStore';
import type { CustomerTelemetry, Plant } from '@/types/domain';

export const DEVICES_QUERY_KEY = ['backend', 'devices'] as const;

export function deviceToPlant(d: BackendDevice): Plant {
  return {
    id: d.uuid,
    serialNumber: d.deviceId,
    name: d.deviceId,
    type: 'stationary',
    address: d.sosaleyAccount ?? undefined,
    timezone: 'Asia/Kolkata',
    installedAt: d.createdAt ?? new Date().toISOString(),
    cellCount: 0,
    tempSensorCount: 0,
  };
}

export function useDevices(): {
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

export function useDeviceLatest(deviceUuid: string | null | undefined): {
  data: CustomerTelemetry | null | undefined;
  isLoading: boolean;
  isError: boolean;
  awaiting: boolean;
  refetch: () => void;
} {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();

  const q = useQuery<{ telemetry: CustomerTelemetry | null }>({
    queryKey: ['backend', 'device-latest', deviceUuid],
    enabled: Boolean(token && deviceUuid),
    queryFn: async () => {
      if (!deviceUuid) return { telemetry: null };
      const raw = await getDeviceLatest(deviceUuid);
      if (!raw) return { telemetry: null };
      return {
        telemetry: parseBackendData(raw, { plantId: deviceUuid }),
      };
    },
  });

  useEffect(() => {
    if (!token || !deviceUuid) return;
    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = subscribeToDeviceLatest(token, deviceUuid, (raw) => {
        qc.setQueryData(['backend', 'device-latest', deviceUuid], {
          telemetry: parseBackendData(raw, { plantId: deviceUuid }),
        });
      });
    } catch (e) {
      console.warn('[useDeviceLatest] WS subscribe failed; falling back to REST', e);
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [token, deviceUuid, qc]);

  return {
    data: q.data?.telemetry ?? null,
    isLoading: q.isLoading,
    isError: q.isError,
    awaiting: !q.isLoading && q.data?.telemetry === null,
    refetch: () => {
      void qc.invalidateQueries({
        queryKey: ['backend', 'device-latest', deviceUuid],
      });
    },
  };
}
