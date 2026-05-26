/**
 * Domain types — single source of truth for both mocks and the real API.
 * Keep this file backend-spec-compatible with `Dashboard - IoT - Dashboard parameters.pdf`.
 * Customer-visible fields only (derived at the API edge from raw BMS telemetry).
 */

export type PlantType = 'ev' | 'stationary';

export type Plant = {
  id: string;
  serialNumber: string; // e.g. "SOS15SHVBMS2404B01-0005"
  name: string;
  type: PlantType;
  address?: string;
  timezone: string;
  installedAt: string; // ISO
  cellCount: number; // 16, 96, ...
  tempSensorCount: number;
};

export type BatteryStatus = 'IDLE' | 'CHG' | 'DSCHG';

export type AlertCode =
  | 'NONE'
  | 'HIGH_DEV'
  | 'OVER_TEMP'
  | 'UNDER_TEMP'
  | 'OVER_VOLT'
  | 'UNDER_VOLT'
  | 'OVER_CURRENT'
  | 'FET_TRIP'
  | 'OPEN_WIRE_V'
  | 'OPEN_WIRE_T'
  | 'LOW_SOC'
  | 'SOH_MILESTONE'
  | 'OFFLINE';

export type AlertSeverity = 'info' | 'warning' | 'error' | 'critical';

/**
 * Customer-facing telemetry snapshot. Populated at the API edge from raw BMS JSON
 * by src/lib/telemetry/parse.ts. Only carries fields permitted by the dashboard spec.
 */
export type CustomerTelemetry = {
  plantId: string;
  at: string; // ISO server time
  localDate: string; // YYYY-MM-DD (plant tz)
  localTime: string; // HH:mm:ss (plant tz)

  status: BatteryStatus;
  soc: number; // 0..100
  soh: number; // 0..100
  cycles: number;

  chargingWhToday: number;
  dischargingWhToday: number;

  maxTempC: number;
  minTempC: number;

  totalCells: number;
  avgVoltage: number; // average cell voltage in Volts
  cbStatus: string; // raw cell-balance status string from the BMS

  alert: AlertCode;
  fet: { charge: boolean; discharge: boolean };
};

export type Period = 'day' | 'month' | 'year' | 'lifetime';

export type EnergySeries = {
  period: Period;
  points: { t: string; chargingWh: number; dischargingWh: number }[];
  totals: { charge: number; discharge: number };
};

export type CyclesSeries = {
  period: Period;
  points: { t: string; charge: number; discharge: number }[];
  totals: { charge: number; discharge: number };
};

export type EfcSeries = {
  period: Period;
  points: { t: string; charge: number; discharge: number }[];
  totals: { charge: number; discharge: number };
};

export type TempSeries = {
  period: Period;
  points: { t: string; maxC: number; minC: number }[];
};

export type SohCyclesPoint = { at: string; cycles: number; soh: number };

export type Alert = {
  id: string;
  plantId: string;
  code: AlertCode;
  severity: AlertSeverity;
  title: string;
  message: string;
  at: string;
  read: boolean;
};

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type Ticket = {
  id: string;
  subject: string;
  category: string;
  status: TicketStatus;
  createdAt: string;
  messages: {
    from: 'user' | 'agent';
    body: string;
    at: string;
    attachments: string[];
  }[];
};

export type Warranty = {
  deviceId: string;
  status: 'active' | 'expiring' | 'expired';
  startsAt: string;
  endsAt: string;
  docs: { label: string; url: string }[];
};

export type Language = 'en' | 'hi' | 'kn';

export type User = {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  avatarUrl?: string;
  address?: string;
  altPhone?: string;
  language?: Language;
  notificationsEnabled?: boolean;
};
