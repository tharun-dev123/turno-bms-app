import { BACKEND_BASE_URL } from '@/config/api';

export class BackendError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'BackendError';
    this.status = status;
  }
}

type BackendRequest = {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  token?: string | null;
};

let tokenProvider: () => string | null = () => null;
let onUnauthorized: () => void = () => {};

export function configureBackendAuth(opts: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}) {
  tokenProvider = opts.getToken;
  onUnauthorized = opts.onUnauthorized;
}

export async function backendFetch<T>(req: BackendRequest): Promise<T | null> {
  const token = req.token ?? tokenProvider();
  const url = `${BACKEND_BASE_URL}${req.path}`;
  console.log(`[API] → ${req.method} ${url}`, req.body ?? '');

  const res = await fetch(url, {
    method: req.method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: req.body === undefined ? undefined : JSON.stringify(req.body),
  });

  if (res.status === 401) {
    console.log(`[API] ← ${req.method} ${url} ${res.status}`);
    onUnauthorized();
    throw new BackendError('Session expired', 401);
  }
  if (res.status === 204) {
    console.log(`[API] ← ${req.method} ${url} 204 (no content)`);
    return null;
  }
  if (!res.ok) {
    let text = '';
    try {
      text = await res.text();
    } catch {
      // ignore
    }
    console.log(`[API] ← ${req.method} ${url} ${res.status}`, text);
    throw new BackendError(text || res.statusText, res.status);
  }
  const data = (await res.json()) as T;
  console.log(`[API] ← ${req.method} ${url} ${res.status}`, data);
  return data;
}
