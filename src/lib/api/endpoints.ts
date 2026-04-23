import { apiFetch } from './apiClient';
import type { Alert, CustomerTelemetry, Plant, User } from '@/types/domain';

export function requestOtp(phone: string): Promise<{ requestId: string }> {
  return apiFetch({ method: 'POST', path: '/auth/otp/request', body: { phone } });
}

export function verifyOtp(
  requestId: string,
  code: string,
): Promise<{ token: string; user: User }> {
  return apiFetch({ method: 'POST', path: '/auth/otp/verify', body: { requestId, code } });
}

export function getMe(token: string): Promise<User> {
  return apiFetch({ method: 'GET', path: '/me', token });
}

export function listPlants(token: string | null): Promise<Plant[]> {
  return apiFetch({ method: 'GET', path: '/plants', token });
}

export function getPlant(id: string, token: string | null): Promise<Plant | null> {
  return apiFetch({ method: 'GET', path: `/plants/${id}`, token });
}

export function getTelemetry(
  plantId: string,
  token: string | null,
): Promise<CustomerTelemetry | null> {
  return apiFetch({ method: 'GET', path: `/plants/${plantId}/telemetry`, token });
}

export function listAlerts(plantId: string, token: string | null): Promise<Alert[]> {
  return apiFetch({ method: 'GET', path: `/plants/${plantId}/alerts`, token });
}

export function markAlertRead(id: string, token: string | null): Promise<Alert | null> {
  return apiFetch({ method: 'PATCH', path: `/alerts/${id}`, body: { read: true }, token });
}
