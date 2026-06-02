/**
 * API client with a `USE_MOCKS` switch.
 * When mocks are on (default in dev), every request is intercepted by `handleMocked()`
 * and returned synchronously via a mocked adapter. When off, requests go to fetch.
 *
 * Keeping the switch at this layer means hooks + React Query don't know or care
 * whether data is mocked or real.
 */

import Constants from 'expo-constants';

import { handleMocked } from '@/mocks/handlers';

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const USE_MOCKS = (extra.USE_MOCKS ?? '1') === '1';
const API_BASE_URL = extra.API_BASE_URL ?? '';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export type ApiRequest = {
  method: HttpMethod;
  path: string; // e.g. '/plants/:id/telemetry'
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  token?: string | null;
};

export async function apiFetch<T = unknown>(req: ApiRequest): Promise<T> {
  if (USE_MOCKS) {
    const mockUrl = buildUrl(API_BASE_URL, req.path, req.params);
    console.log(`[API] → ${req.method} ${mockUrl} (mock)`, req.body ?? '');
    // Small synthetic latency so UI shows skeletons realistically.
    await sleep(150 + Math.random() * 300);
    const mocked = handleMocked(req);
    if (mocked === undefined) {
      console.log(`[API] ← ${req.method} ${mockUrl} 501 (no mock handler)`);
      throw new ApiError(`No mock handler for ${req.method} ${req.path}`, 501);
    }
    console.log(`[API] ← ${req.method} ${mockUrl} (mock)`, mocked);
    return mocked as T;
  }

  const url = buildUrl(API_BASE_URL, req.path, req.params);
  console.log(`[API] → ${req.method} ${url}`, req.body ?? '');
  const res = await fetch(url, {
    method: req.method,
    headers: {
      'Content-Type': 'application/json',
      ...(req.token ? { Authorization: `Bearer ${req.token}` } : {}),
    },
    body: req.body === undefined ? undefined : JSON.stringify(req.body),
  });
  if (!res.ok) {
    let text = '';
    try {
      text = await res.text();
    } catch {
      // ignore
    }
    console.log(`[API] ← ${req.method} ${url} ${res.status}`, text);
    throw new ApiError(text || res.statusText, res.status);
  }
  const data = (await res.json()) as T;
  console.log(`[API] ← ${req.method} ${url} ${res.status}`, data);
  return data;
}

function buildUrl(
  base: string,
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
): string {
  const url = `${base}${path}`;
  if (!params) return url;
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return qs ? `${url}?${qs}` : url;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const isMocksEnabled = USE_MOCKS;
