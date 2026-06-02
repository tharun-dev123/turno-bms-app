import { useEffect, useState } from 'react';

import { sohHistoryKey, storage } from '@/lib/storage';
import type { SohCyclesPoint } from '@/types/domain';

const MAX_POINTS = 90;

/**
 * Builds a real SoH-vs-cycles history for a device by accumulating live
 * readings on-device.
 *
 * Each latest reading (REST poll + WebSocket push) yields one real
 * (cycles, soh) datapoint. We persist a de-duplicated, capped series per
 * device so the chart shows a genuine trend that grows over time — no
 * fabricated/mock trail. A new point is only appended when the reading
 * actually differs from the last recorded one (cycles tick up very slowly, so
 * identical consecutive readings are collapsed).
 *
 * Returns the points in chronological order. Empty until the first valid
 * reading is recorded.
 */
export function useSohCyclesHistory(
  deviceUuid: string | null | undefined,
  soh: number | undefined,
  cycles: number | undefined,
  at?: string,
): SohCyclesPoint[] {
  const [points, setPoints] = useState<SohCyclesPoint[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Load the persisted history whenever the active device changes.
  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    setPoints([]);
    if (!deviceUuid) {
      setHydrated(true);
      return;
    }
    void storage.get<SohCyclesPoint[]>(sohHistoryKey(deviceUuid)).then((stored) => {
      if (cancelled) return;
      setPoints(Array.isArray(stored) ? stored : []);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [deviceUuid]);

  // Append the latest real reading once the stored history has loaded (so we
  // never clobber persisted points with a pre-hydration write).
  useEffect(() => {
    if (!hydrated || !deviceUuid) return;
    if (soh === undefined || cycles === undefined) return;
    if (!Number.isFinite(soh) || !Number.isFinite(cycles)) return;
    // A reading of all-zero is the "no data" sentinel from the parser; skip it.
    if (soh <= 0 && cycles <= 0) return;

    setPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.cycles === cycles && last.soh === soh) return prev;
      const point: SohCyclesPoint = {
        at: at ?? new Date().toISOString(),
        cycles,
        soh,
      };
      const next = [...prev, point];
      const trimmed =
        next.length > MAX_POINTS ? next.slice(next.length - MAX_POINTS) : next;
      void storage.set(sohHistoryKey(deviceUuid), trimmed);
      return trimmed;
    });
    // `at` is intentionally excluded from deps: a new timestamp alone (same
    // cycles + soh) should not create a duplicate point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, deviceUuid, soh, cycles]);

  return points;
}
