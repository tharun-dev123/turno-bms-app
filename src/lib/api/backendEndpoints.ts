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
  fetStatus?: string;
  fetTemperature?: string;
  tempStatus?: string;
  immobilization?: string;
  cellVoltages?: number[];
  cellTemperatures?: number[];
  deviceDate?: string;
  deviceTime?: string;
  serverTime?: string;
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
