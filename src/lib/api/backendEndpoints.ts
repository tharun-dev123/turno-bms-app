import { backendFetch } from './backendClient';

export type LoginResponse = {
  token: string;
  type: 'Bearer';
  role: 'ADMIN' | 'VENDOR';
  uuid: string;
  expiresIn: number;
};

export type BackendDevice = {
  uuid: string;
  deviceId: string;
  sosaleyAccount?: string | null;
  active: boolean;
  lastSeen?: string | null;
  createdAt?: string | null;
};

export type BackendBatteryData = {
  time: string;
  bmsId?: string;
  soc: number;
  soh: number;
  cycles: number;
  packVoltage: number;
  packCurrent: string;
  chargingAh: number;
  dischargingAh: number;
  ratedCapacity?: number;
  residualCapacity?: number;
  voltageDeviation?: number;
  alertStatus?: string;
  cellStatus?: string;
  cbStatus?: string;
  cellBalanceStatus?: string;
  fetStatus?: string;
  fetTemperature?: string;
  tempStatus?: string;
  immobilization?: string;
  cellVoltages?: number[];
  cellTemperatures?: number[];
  cellVoltage?: string;
  cellTemperature?: string;
  deviceDate?: string;
  deviceTime?: string;
  serverTime?: string;
};

export type MeResponse = {
  uuid: string;
  username: string;
  role: 'ADMIN' | 'VENDOR';
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  avatarUrl?: string | null;
};

export type FleetStatusBreakdown = {
  charging: number;
  discharging: number;
  idle: number;
  offline: number;
};

export type FleetSummaryResponse = {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  onlinePct: number;
  offlinePct: number;
  statusBreakdown?: FleetStatusBreakdown;
};

export async function loginWithPassword(
  username: string,
  password: string,
): Promise<LoginResponse> {
  const res = await backendFetch<LoginResponse>({
    method: 'POST',
    path: '/api/auth/login',
    body: { username, password },
    token: null,
  });
  if (!res) throw new Error('Empty login response');
  return res;
}

/**
 * Exchanges an OTP-verified mobile number for a battery-backend session JWT.
 * Called after the Turno /otp/v2/verify step succeeds.
 */
export async function otpLogin(mobile: string): Promise<LoginResponse> {
  const res = await backendFetch<LoginResponse>({
    method: 'POST',
    path: '/api/auth/otp-login',
    body: { mobile },
    token: null,
  });
  if (!res) throw new Error('Empty OTP login response');
  return res;
}

export function listDevices(): Promise<BackendDevice[] | null> {
  return backendFetch<BackendDevice[]>({
    method: 'GET',
    path: '/api/v1/devices',
  });
}

export function getDeviceLatest(uuid: string): Promise<BackendBatteryData | null> {
  return backendFetch<BackendBatteryData>({
    method: 'GET',
    path: `/api/v1/devices/${uuid}/latest`,
  });
}

export function getMe(token?: string): Promise<MeResponse | null> {
  return backendFetch<MeResponse>({
    method: 'GET',
    path: '/api/v1/me',
    token,
  });
}

export function getFleetSummary(): Promise<FleetSummaryResponse | null> {
  return backendFetch<FleetSummaryResponse>({
    method: 'GET',
    path: '/api/v1/me/fleet-summary',
  });
}

export type FleetEnergyHourlyPoint = {
  hour: number;
  chargingKwh: number;
  dischargingKwh: number;
};

export type FleetEnergyTodayResponse = {
  totalChargingKwh: number;
  totalDischargingKwh: number;
  hourlyPoints: FleetEnergyHourlyPoint[];
};

export function getFleetEnergyToday(): Promise<FleetEnergyTodayResponse | null> {
  return backendFetch<FleetEnergyTodayResponse>({
    method: 'GET',
    path: '/api/v1/me/fleet-energy/today',
  });
}

export type AppMetaDataResponse = {
  appVersion?: string | number;
  appLink?: string;
  isForceUpdate?: boolean;
};

/**
 * Public endpoint (no auth) — returns the latest released version + download
 * link + force-update flag for the given platform. Called on app launch.
 */
export function getAppMetaData(platform: string): Promise<AppMetaDataResponse | null> {
  return backendFetch<AppMetaDataResponse>({
    method: 'GET',
    path: `/api/app-config/meta-data?platform=${encodeURIComponent(platform)}`,
    token: null,
  });
}
