/**
 * Parse raw BMS telemetry JSON (flat strings with underscore-delimited arrays)
 * into the typed CustomerTelemetry shape used by the app.
 *
 * Example raw JSON keys:
 *   alert_status: "Alert: HighDev"
 *   fet_status:   "CF: On DF: On"
 *   soc / soh:    pack-level strings like "027.67"
 *   cycles:       "03305"
 *   charging_ah / discharging_ah: "0000002829" etc. (Ah counters)
 *
 * We ignore fields that the Dashboard PDF marks as backend-only
 * (Pack_V, Pack_C, raw cell voltages, per-sensor temperatures, FET_Temp,
 * Residual/Rated_Capacity). If a future build needs them, they move into a
 * separate BackendTelemetry type — not this one.
 *
 * Cell-level data (per-cell SoC / SoH / balance state / δSoH) has been
 * deliberately dropped — it is not surfaced to customers.
 */

import type {
  AlertCode,
  BatteryStatus,
  CustomerTelemetry,
  LoadDetectionCode,
} from '@/types/domain';

// ----- Raw shape (permissive — all fields are strings or null) -----

export type RawBmsTelemetry = {
  bms_id?: string;
  alert_status?: string;
  cell_status?: string;
  cell_temperature?: string;
  charging_ah?: string;
  discharging_ah?: string;
  cycles?: string;
  date?: string;
  fet_status?: string;
  input_energy?: number | null;
  latitude?: string;
  longitude?: string;
  output_energy?: number | null;
  pack_current?: string;
  pack_voltage?: string;
  rated_capacity?: string;
  residual_capacity?: string;
  server_time?: string;
  soc?: string;
  soh?: string;
  speed?: string;
  temp_status?: string;
  time?: string;
  voltage_deviation?: string;
  // anything else the backend adds (including cell-level fields that we
  // intentionally don't consume)
  [k: string]: unknown;
};

// ----- Low-level helpers -----

const PLACEHOLDER_VALUES = new Set(['', '-', '—', 'null', 'NaN', null, undefined]);

function isPlaceholder(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return PLACEHOLDER_VALUES.has(v.trim());
  return false;
}

function toNum(v: unknown, fallback: number = 0): number {
  if (isPlaceholder(v)) return fallback;
  const n = Number(String(v).trim());
  return Number.isFinite(n) ? n : fallback;
}

function splitUnderscoreNumbers(s: string | undefined | null): number[] {
  if (!s || typeof s !== 'string') return [];
  return s
    .split('_')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => toNum(part, 0));
}

function toIsoFromHttpDate(httpDate: string | undefined): string {
  // "Wed, 15 Apr 2026 17:50:11 GMT" -> ISO
  if (!httpDate) return new Date().toISOString();
  const d = new Date(httpDate);
  return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString();
}

// ----- Decoders for status strings -----

/**
 * Decode Battery_Status. Raw telemetry doesn't always carry a clean field, so we
 * derive from pack_current when absent: negative = charging, positive = discharging,
 * ~zero = idle. The Dashboard PDF lists Battery_Status as IDLE / CHG / DSCHG.
 */
export function decodeBatteryStatus(
  explicit: string | undefined,
  packCurrentA: number,
): BatteryStatus {
  const s = (explicit ?? '').trim().toUpperCase();
  if (s === 'IDLE' || s === 'CHG' || s === 'DSCHG') return s;
  if (s === 'CHARGE' || s === 'CHARGING') return 'CHG';
  if (s === 'DISCHARGE' || s === 'DISCHARGING') return 'DSCHG';
  const IDLE_THRESHOLD_A = 0.1;
  if (Math.abs(packCurrentA) < IDLE_THRESHOLD_A) return 'IDLE';
  return packCurrentA < 0 ? 'CHG' : 'DSCHG';
}

/**
 * Decode "CF: On DF: On" / "CF: Off DF: On" etc.
 */
export function decodeFetStatus(raw: string | undefined): {
  charge: boolean;
  discharge: boolean;
} {
  const s = (raw ?? '').toUpperCase();
  const cfMatch = /CF:\s*(ON|OFF)/.exec(s);
  const dfMatch = /DF:\s*(ON|OFF)/.exec(s);
  return {
    charge: cfMatch ? cfMatch[1] === 'ON' : true,
    discharge: dfMatch ? dfMatch[1] === 'ON' : true,
  };
}

/**
 * Decode `alert_status` into an AlertCode.
 * Known raw values include "Alert: HighDev", "Normal", "" (none).
 */
export function decodeAlertCode(raw: string | undefined): AlertCode {
  if (!raw) return 'NONE';
  const s = raw.toLowerCase();
  if (s.includes('highdev') || s.includes('high_dev') || s.includes('deviation')) {
    return 'HIGH_DEV';
  }
  if (s.includes('fet')) return 'FET_TRIP';
  if (s.includes('over_temp') || s.includes('over temp') || s.includes('hightemp')) {
    return 'OVER_TEMP';
  }
  if (s.includes('under_temp') || s.includes('lowtemp')) return 'UNDER_TEMP';
  if (s.includes('over_volt')) return 'OVER_VOLT';
  if (s.includes('under_volt')) return 'UNDER_VOLT';
  if (s.includes('over_current')) return 'OVER_CURRENT';
  if (s.includes('open wires') && s.toLowerCase().includes('temp')) return 'OPEN_WIRE_T';
  if (s.includes('open wires')) return 'OPEN_WIRE_V';
  return 'NONE';
}

/**
 * Derive LoadDetectionCode from pack current sign + presence.
 * We don't have a raw "load_detection" field in the sample, so we infer:
 *   large positive current = LOAD connected (discharging into load)
 *   large negative current = CHARGER connected
 *   ~zero = NONE
 */
export function deriveLoadDetection(packCurrentA: number): LoadDetectionCode {
  const THRESH = 0.5;
  if (packCurrentA > THRESH) return 'LOAD';
  if (packCurrentA < -THRESH) return 'CHARGER';
  return 'NONE';
}

// ----- Main parser -----

export type ParseOptions = {
  plantId: string;
  timezone?: string; // IANA, used only if formatting local dates separately
  /** Retained for backwards compatibility; currently unused. */
  expectedCellCount?: number;
};

export function parseTelemetry(raw: RawBmsTelemetry, opts: ParseOptions): CustomerTelemetry {
  const packCurrent = toNum(raw.pack_current, 0);
  const status: BatteryStatus = decodeBatteryStatus(
    typeof (raw as { battery_status?: unknown }).battery_status === 'string'
      ? (raw as { battery_status?: string }).battery_status
      : undefined,
    packCurrent,
  );

  const iso = toIsoFromHttpDate(raw.server_time);
  const localDate = (raw.date ?? '').trim() || iso.slice(0, 10);
  const localTime = (raw.time ?? '').trim() || iso.slice(11, 19);

  // Ah -> Wh is pack-voltage dependent; for a customer-visible approximation we multiply
  // cumulative Ah counters by nominal pack voltage (safer than exposing raw values).
  const nominalPackV = toNum(raw.pack_voltage, 0); // backend-only, used only for derivation
  const chargingAh = toNum(raw.charging_ah, 0);
  const dischargingAh = toNum(raw.discharging_ah, 0);
  // Lifetime Wh approximations — for "today" series we rely on backend energy endpoints.
  // Here we surface current Wh counters as a coarse today-so-far figure if BE hasn't split.
  const chargingWhToday = Math.round(chargingAh * nominalPackV);
  const dischargingWhToday = Math.round(dischargingAh * nominalPackV);

  return {
    plantId: opts.plantId,
    at: iso,
    localDate,
    localTime,

    status,
    soc: round2(toNum(raw.soc, 0)),
    soh: round2(toNum(raw.soh, 100)),
    cycles: toNum(raw.cycles, 0),

    chargingWhToday,
    dischargingWhToday,

    maxTempC: maxOrFallback(splitUnderscoreNumbers(raw.cell_temperature), 0),
    minTempC: minOrFallback(splitUnderscoreNumbers(raw.cell_temperature), 0),

    alert: decodeAlertCode(raw.alert_status),
    fet: decodeFetStatus(raw.fet_status),
    loadDetection: deriveLoadDetection(packCurrent),
  };
}

// ----- small utils -----

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function maxOrFallback(arr: number[], fallback: number): number {
  return arr.length > 0 ? Math.max(...arr) : fallback;
}

function minOrFallback(arr: number[], fallback: number): number {
  return arr.length > 0 ? Math.min(...arr) : fallback;
}
