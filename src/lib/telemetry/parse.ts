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
} from '@/types/domain';

// ----- Raw shape (permissive — all fields are strings or null) -----

export type RawBmsTelemetry = {
  bms_id?: string;
  alert_status?: string;
  cb_status?: string;
  cell_status?: string;
  cell_temperature?: string;
  cell_voltage?: string;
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

  const cellVoltages = splitUnderscoreNumbers(raw.cell_voltage);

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

    totalCells: cellVoltages.length,
    avgVoltage: avgOrFallback(cellVoltages, 0),
    cbStatus: (raw.cb_status ?? '').toString(),

    alert: decodeAlertCode(raw.alert_status),
    fet: decodeFetStatus(raw.fet_status),
  };
}

// ----- Backend-shaped parser (BatteryPackDataResponse from Spring) -----

export type BackendBatteryRaw = {
  time?: string;
  soc?: number;
  soh?: number;
  cycles?: number;
  packVoltage?: number;
  packCurrent?: string;
  chargingAh?: number;
  dischargingAh?: number;
  alertStatus?: string;
  fetStatus?: string;
  cellVoltages?: number[];
  cellTemperatures?: number[];
  // Underscore-packed fallback. The REST DashboardLiveDto and the WS push from
  // the SQL NOTIFY trigger both forward the raw TEXT column on
  // battery_pack_data; the customer app parses it client-side.
  cellTemperature?: string;
  cellVoltage?: string;
  // The REST DashboardLiveDto names this `cellBalanceStatus`; older WS payloads
  // (and the raw entity DTO) call it `cbStatus`. Accept both.
  cellBalanceStatus?: string;
  cbStatus?: string;
  // Pre-computed min/max sent by the REST DashboardLiveDto. BigDecimals
  // arrive as numbers or numeric strings depending on Jackson config.
  maxTemp?: number | string | null;
  minTemp?: number | string | null;
};

export function parseBackendData(
  raw: BackendBatteryRaw,
  opts: ParseOptions,
): CustomerTelemetry {
  const packCurrent = toNum(raw.packCurrent, 0);
  const status: BatteryStatus = decodeBatteryStatus(undefined, packCurrent);

  const iso =
    raw.time && Number.isFinite(new Date(raw.time).getTime())
      ? new Date(raw.time).toISOString()
      : new Date().toISOString();
  const tz = opts.timezone ?? 'Asia/Kolkata';
  const local = formatLocal(iso, tz);

  const nominalPackV = toNum(raw.packVoltage, 0);
  const chargingAh = toNum(raw.chargingAh, 0);
  const dischargingAh = toNum(raw.dischargingAh, 0);

  // REST DashboardLiveDto sends pre-computed `maxTemp`/`minTemp`. The WS push
  // from the SQL NOTIFY trigger only has the raw TEXT column, so it sends
  // `cellTemperature` (underscore-packed) or `cellTemperatures` (parsed array).
  // Prefer the pre-computed values; fall back to deriving from the array.
  const cellTemps =
    raw.cellTemperatures && raw.cellTemperatures.length > 0
      ? raw.cellTemperatures
      : splitUnderscoreNumbers(raw.cellTemperature);

  const maxTempC = !isPlaceholder(raw.maxTemp)
    ? toNum(raw.maxTemp, 0)
    : maxOrFallback(cellTemps, 0);
  const minTempC = !isPlaceholder(raw.minTemp)
    ? toNum(raw.minTemp, 0)
    : minOrFallback(cellTemps, 0);

  // REST DashboardLiveDto sends `cellVoltages` as a parsed array; the WS
  // payload from SQL NOTIFY only has access to the raw TEXT column and falls
  // back to underscore-packed `cellVoltage`.
  const cellVoltages =
    raw.cellVoltages && raw.cellVoltages.length > 0
      ? raw.cellVoltages
      : splitUnderscoreNumbers(raw.cellVoltage);

  return {
    plantId: opts.plantId,
    at: iso,
    localDate: local.date,
    localTime: local.time,

    status,
    soc: round2(toNum(raw.soc, 0)),
    soh: round2(toNum(raw.soh, 100)),
    cycles: toNum(raw.cycles, 0),

    chargingWhToday: Math.round(chargingAh * nominalPackV),
    dischargingWhToday: Math.round(dischargingAh * nominalPackV),

    maxTempC,
    minTempC,

    totalCells: cellVoltages.length,
    avgVoltage: avgOrFallback(cellVoltages, 0),
    cbStatus: (raw.cellBalanceStatus ?? raw.cbStatus ?? '').toString(),

    alert: decodeAlertCode(raw.alertStatus),
    fet: decodeFetStatus(raw.fetStatus),
  };
}

function formatLocal(iso: string, tz: string): { date: string; time: string } {
  try {
    const d = new Date(iso);
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);
    return { date, time };
  } catch {
    return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
  }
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

function avgOrFallback(arr: number[], fallback: number): number {
  if (arr.length === 0) return fallback;
  const sum = arr.reduce((a, b) => a + b, 0);
  return Math.round((sum / arr.length) * 1000) / 1000;
}
