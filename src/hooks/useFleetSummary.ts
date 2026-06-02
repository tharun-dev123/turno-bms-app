import { useMemo } from 'react';

import { usePlants } from './useCurrentPlant';

export type DeviceStatus = 'CHG' | 'DSCHG' | 'IDLE' | 'OFFLINE';
export type OverallHealth = 'healthy' | 'attention' | 'critical';

export type FleetSummary = {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  onlinePct: number;
  offlinePct: number;
  overall: OverallHealth;

  statusBreakdown: {
    charging: number;
    discharging: number;
    idle: number;
    offline: number;
  };

  energy: {
    chargingKwh: number;
    dischargingKwh: number;
    hourlyPoints: Array<{ hour: number; charging: number; discharging: number }>;
  };

  soc: {
    average: number;
    highest: number;
    lowest: number;
    totalCapacityKwh: number;
    distribution: {
      above80: number;
      between5080: number;
      between2050: number;
      below20: number;
    };
  };

  temperature: { average: number; highest: number; lowest: number };
  health: { averageSoh: number; healthy: number; needsAttention: number };
  alerts: { total: number; critical: number; warning: number };
};

/**
 * Fleet-wide aggregate for the Dashboard tab.
 *
 * Derives everything the Dashboard needs from the plants list. Each plant's
 * mock status / SoC / SoH / temperature is produced deterministically from
 * its id so the values are stable across renders. When the backend exposes
 * a `/me/fleet-summary` endpoint, this hook becomes the one place to swap
 * in a live `useQuery` call — everything downstream stays unchanged.
 */
export function useFleetSummary(): {
  summary: FleetSummary | null;
  isLoading: boolean;
} {
  const { plants, isLoading } = usePlants();

  const summary = useMemo<FleetSummary | null>(() => {
    if (!plants || plants.length === 0) return null;

    // -- Per-plant mock roll-ups (deterministic via plant.id hash) --
    const statuses = plants.map<DeviceStatus>((p, i) => {
      const bucket = Math.abs(hash(p.id) + i) % 100;
      if (bucket < 38) return 'CHG';
      if (bucket < 63) return 'DSCHG';
      if (bucket < 88) return 'IDLE';
      return 'OFFLINE';
    });

    const statusBreakdown = {
      charging: statuses.filter((s) => s === 'CHG').length,
      discharging: statuses.filter((s) => s === 'DSCHG').length,
      idle: statuses.filter((s) => s === 'IDLE').length,
      offline: statuses.filter((s) => s === 'OFFLINE').length,
    };

    const total = plants.length;
    const online =
      statusBreakdown.charging +
      statusBreakdown.discharging +
      statusBreakdown.idle;
    const offline = statusBreakdown.offline;

    // -- SoC per plant --
    const socValues = plants.map((p) => 18 + (Math.abs(hash(p.id)) % 75));
    const avgSoc = socValues.reduce((a, b) => a + b, 0) / socValues.length;
    const highest = Math.max(...socValues);
    const lowest = Math.min(...socValues);

    const distribution = {
      above80: socValues.filter((s) => s > 80).length,
      between5080: socValues.filter((s) => s > 50 && s <= 80).length,
      between2050: socValues.filter((s) => s > 20 && s <= 50).length,
      below20: socValues.filter((s) => s <= 20).length,
    };

    // Nominal pack capacity. Adjust if backend exposes per-plant nameplate kWh.
    const capacityPerPackKwh = 7.1;
    const totalCapacityKwh = total * capacityPerPackKwh;

    // -- SoH per plant --
    const sohValues = plants.map((p) => 88 + (Math.abs(hash(p.id)) % 12));
    const avgSoh = sohValues.reduce((a, b) => a + b, 0) / sohValues.length;
    const healthy = sohValues.filter((s) => s >= 90).length;
    const needsAttention = sohValues.filter((s) => s < 90).length;

    // -- Temperature --
    const temps = plants.map((p) => 22 + (Math.abs(hash(p.id)) % 16));
    const avgTemp = temps.reduce((a, b) => a + b, 0) / temps.length;

    // -- Energy over 24h (aggregated across the fleet) --
    const hourlyPoints = range(24).map((i) => {
      const chargingShape =
        gaussian(i, 10, 3) * 1.7 + gaussian(i, 20, 2) * 0.4;
      const dischargingShape =
        gaussian(i, 11, 3.5) * 1.1 +
        gaussian(i, 19.5, 2.4) * 1.0 +
        gaussian(i, 3, 4) * 0.45;
      const scale = Math.max(1, total) * 40;
      return {
        hour: i,
        charging: Math.round(chargingShape * scale),
        discharging: Math.round(dischargingShape * scale),
      };
    });
    const chargingKwh = Math.round(
      hourlyPoints.reduce((a, b) => a + b.charging, 0) / 10,
    );
    const dischargingKwh = Math.round(
      hourlyPoints.reduce((a, b) => a + b.discharging, 0) / 10,
    );

    // -- Alerts -- no live alerts source yet, so report none.
    const alerts = {
      total: 0,
      critical: 0,
      warning: 0,
    };

    // -- Overall status --
    let overall: OverallHealth = 'healthy';
    if (alerts.critical > 0 || offline / total > 0.3) {
      overall = 'critical';
    } else if (alerts.warning > 0 || needsAttention > 0 || offline > 0) {
      overall = 'attention';
    }

    return {
      totalDevices: total,
      onlineDevices: online,
      offlineDevices: offline,
      onlinePct: (online / total) * 100,
      offlinePct: (offline / total) * 100,
      overall,

      statusBreakdown,
      energy: { chargingKwh, dischargingKwh, hourlyPoints },
      soc: {
        average: Math.round(avgSoc),
        highest: Math.round(highest),
        lowest: Math.round(lowest),
        totalCapacityKwh: Number(totalCapacityKwh.toFixed(1)),
        distribution,
      },
      temperature: {
        average: Math.round(avgTemp),
        highest: Math.max(...temps),
        lowest: Math.min(...temps),
      },
      health: { averageSoh: Math.round(avgSoh), healthy, needsAttention },
      alerts,
    };
  }, [plants]);

  return { summary, isLoading };
}

// ---------- Helpers ----------

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h >>> 0;
}

function gaussian(x: number, mean: number, std: number): number {
  return Math.exp(-0.5 * Math.pow((x - mean) / std, 2));
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}
