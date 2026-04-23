/**
 * Generates fluctuating BMS telemetry that mimics the real payload shape.
 * Seeded by plantId so different plants have different cadences/values.
 */

import type { Plant } from '@/types/domain';
import type { RawBmsTelemetry } from '@/lib/telemetry/parse';

import { SAMPLE_RAW_TELEMETRY } from './sample-telemetry';

// Simple deterministic PRNG so we can have stable "noise".
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h >>> 0;
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function fmtNum(v: number, integerDigits: number, decimalDigits: number): string {
  const sign = v < 0 ? '-' : ' ';
  const abs = Math.abs(v);
  const [i = '0', d = ''] = abs.toFixed(decimalDigits).split('.');
  return `${sign}${pad(Number(i), integerDigits)}.${d.padEnd(decimalDigits, '0')}`;
}

function httpDate(now: Date): string {
  return now.toUTCString();
}

function localDateTimeParts(now: Date): { date: string; time: string } {
  // Simple local formatting; for production this should respect plant tz.
  const pad2 = (n: number) => pad(n, 2);
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const time = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  return { date, time };
}

export type MockTelemetryOptions = {
  plant: Plant;
  /** Seconds since the mock was instantiated — used to animate values over time. */
  tickSec?: number;
};

export function generateRawTelemetry(opts: MockTelemetryOptions): RawBmsTelemetry {
  const { plant } = opts;
  const tickSec = opts.tickSec ?? Math.floor(Date.now() / 1000);
  const rand = mulberry32(hashString(plant.id) + Math.floor(tickSec / 10));

  const baseSoc = plant.type === 'ev' ? 42 : 68;
  const socNoise = (rand() - 0.5) * 4;
  const socSlow = Math.sin(tickSec / 120) * 10;
  const soc = Math.max(5, Math.min(99, baseSoc + socNoise + socSlow));

  // pack current — cycles through discharge / idle / charge over time so the
  // dashboard can exercise all three status states instead of being stuck on
  // a single one. EV packs skew discharging; stationary packs skew charging.
  const phase = Math.sin(tickSec / 45); // -1..1, full cycle ≈ 4.7 min
  const bias = plant.type === 'ev' ? 1.5 : -1.5;
  const baseCurrent = bias + phase * 3.2; // swings through ~±3 A around bias
  const packCurrent = baseCurrent + (rand() - 0.5) * 0.4;

  const soh = Math.max(90, 100 - Math.floor(hashString(plant.id) % 8));
  const cycles = 3000 + (hashString(plant.id) % 900);

  const cellTArr: number[] = [];
  for (let i = 0; i < plant.tempSensorCount; i += 1) {
    cellTArr.push(Number((28 + (rand() - 0.5) * 2).toFixed(2)));
  }

  const now = new Date();
  const { date, time } = localDateTimeParts(now);

  const packVoltageV = 3.315 * plant.cellCount;

  return {
    alert_status: rand() > 0.6 ? 'Alert: HighDev' : 'Normal',
    bms_id: plant.serialNumber,
    cell_status: 'Open wires: ,,,,,',
    cell_temperature: cellTArr.map((v) => v.toFixed(2)).join('_'),
    charging_ah: pad(Math.floor(2800 + rand() * 200), 10),
    discharging_ah: pad(Math.floor(2700 + rand() * 200), 10),
    cycles: pad(cycles, 5),
    date,
    fet_status: 'CF: On DF: On',
    fet_temperature: '-',
    immobilization: '-',
    input_energy: null,
    latitude: '-',
    longitude: '-',
    output_energy: null,
    pack_current: fmtNum(packCurrent, 3, 2),
    pack_voltage: fmtNum(packVoltageV, 3, 3),
    rated_capacity: pad(210, 5),
    residual_capacity: pad(Math.floor((soc / 100) * 210), 5),
    server_time: httpDate(now),
    sno: 1,
    soc: fmtNum(soc, 3, 2).trim(),
    soh: fmtNum(soh, 3, 2).trim(),
    speed: '-',
    temp_status: 'Open wires: ,,,,,',
    time,
  };
}

export { SAMPLE_RAW_TELEMETRY };
