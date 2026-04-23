/**
 * In-process mock handlers. Route an ApiRequest to seeded data + the live
 * telemetry generator. Lightweight alternative to MSW — no fetch interception,
 * just a dispatch table.
 */

import type { ApiRequest } from '@/lib/api/apiClient';
import { parseTelemetry } from '@/lib/telemetry/parse';
import type { Alert, CustomerTelemetry, Plant, User } from '@/types/domain';

import { MOCK_PLANTS } from './seed-plants';
import { generateRawTelemetry } from './seed-telemetry';

const MOCK_USER: User = {
  id: 'u-001',
  phone: '+919999999999',
  // intentionally blank so ProfileSetup shows up on first sign-in
};

// very small in-memory "db"
const db = {
  otpRequests: new Map<string, { phone: string; code: string }>(),
  alerts: new Map<string, Alert[]>(),
};

function ok<T>(v: T): T {
  return v;
}

function pathMatches(pattern: string, actual: string): Record<string, string> | null {
  const patParts = pattern.split('/');
  const actParts = (actual.split('?')[0] ?? actual).split('/');
  if (patParts.length !== actParts.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < patParts.length; i += 1) {
    const p = patParts[i] ?? '';
    const a = actParts[i] ?? '';
    if (p.startsWith(':')) out[p.slice(1)] = a;
    else if (p !== a) return null;
  }
  return out;
}

function plantById(id: string): Plant | undefined {
  return MOCK_PLANTS.find((p) => p.id === id);
}

function buildTelemetry(plant: Plant): CustomerTelemetry {
  const raw = generateRawTelemetry({ plant });
  return parseTelemetry(raw, {
    plantId: plant.id,
    timezone: plant.timezone,
    expectedCellCount: plant.cellCount,
  });
}

function buildAlerts(plant: Plant): Alert[] {
  const existing = db.alerts.get(plant.id);
  if (existing) return existing;
  const seeded: Alert[] = [
    {
      id: `a-${plant.id}-1`,
      plantId: plant.id,
      code: 'HIGH_DEV',
      severity: 'warning',
      title: 'High Voltage Detected',
      message: 'Some cells drifting from the pack average. Service recommended.',
      at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: `a-${plant.id}-2`,
      plantId: plant.id,
      code: 'SOH_MILESTONE',
      severity: 'info',
      title: 'Pack SoH update',
      message: 'State of Health passed the 95% milestone.',
      at: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
      read: true,
    },
  ];
  db.alerts.set(plant.id, seeded);
  return seeded;
}

export function handleMocked(req: ApiRequest): unknown {
  // auth
  if (req.method === 'POST' && req.path === '/auth/otp/request') {
    const body = (req.body ?? {}) as { phone?: string };
    const phone = body.phone ?? '';
    const id = `otp-${Date.now()}`;
    db.otpRequests.set(id, { phone, code: '111111' });
    return ok({ requestId: id });
  }
  if (req.method === 'POST' && req.path === '/auth/otp/verify') {
    const body = (req.body ?? {}) as { requestId?: string; code?: string };
    const stored = body.requestId ? db.otpRequests.get(body.requestId) : undefined;
    const codeOk = body.code === (stored?.code ?? '123456');
    if (!codeOk) throw Object.assign(new Error('Invalid OTP'), { status: 401 });
    return ok({ token: 'mock-token', user: { ...MOCK_USER, phone: stored?.phone ?? MOCK_USER.phone } });
  }
  if (req.method === 'GET' && req.path === '/me') {
    return ok(MOCK_USER);
  }

  // plants
  if (req.method === 'GET' && req.path === '/plants') {
    return ok(MOCK_PLANTS);
  }
  const plantByIdMatch = pathMatches('/plants/:id', req.path);
  if (req.method === 'GET' && plantByIdMatch) {
    return ok(plantById(plantByIdMatch.id as string));
  }

  // telemetry (polled)
  const telemetryMatch = pathMatches('/plants/:id/telemetry', req.path);
  if (req.method === 'GET' && telemetryMatch) {
    const plant = plantById(telemetryMatch.id as string);
    if (!plant) return ok(null);
    return ok(buildTelemetry(plant));
  }

  // alerts
  const alertsMatch = pathMatches('/plants/:id/alerts', req.path);
  if (req.method === 'GET' && alertsMatch) {
    const plant = plantById(alertsMatch.id as string);
    if (!plant) return ok([]);
    return ok(buildAlerts(plant));
  }
  const alertPatchMatch = pathMatches('/alerts/:id', req.path);
  if (req.method === 'PATCH' && alertPatchMatch) {
    const id = alertPatchMatch.id as string;
    for (const [plantId, arr] of db.alerts.entries()) {
      const idx = arr.findIndex((a) => a.id === id);
      if (idx >= 0) {
        const next = [...arr];
        const existing = next[idx];
        if (existing) next[idx] = { ...existing, read: true };
        db.alerts.set(plantId, next);
        return ok(next[idx]);
      }
    }
    return ok(null);
  }

  return undefined;
}
