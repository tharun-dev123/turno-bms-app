/**
 * App version / force-update check.
 *
 * Mirrors the Turno agent-app flow: on launch we ask the backend for the latest
 * released version + download link + force flag, compare against the installed
 * build, and decide whether to show nothing, a soft prompt, or a blocking
 * "update required" screen.
 *
 * The installed version comes from `Constants.expoConfig.version` (i.e. the
 * `expo.version` in app.json) — the same value the backend compares against.
 */

import { Platform } from 'react-native';
import Constants from 'expo-constants';

import { getAppMetaData } from '@/lib/api/backendEndpoints';

export type VersionCheckResult =
  | { kind: 'none' }
  | { kind: 'soft'; appLink: string }
  | { kind: 'force'; appLink: string };

export async function checkAppVersion(): Promise<VersionCheckResult> {
  try {
    const data = await getAppMetaData(Platform.OS);
    if (!data?.appVersion || !data?.appLink) return { kind: 'none' };

    const current = Constants.expoConfig?.version ?? '0.0.0';
    if (!isUpdateNeeded(current, String(data.appVersion))) return { kind: 'none' };

    return data.isForceUpdate
      ? { kind: 'force', appLink: data.appLink }
      : { kind: 'soft', appLink: data.appLink };
  } catch {
    // Fail open: a backend hiccup or no network should never lock the user out.
    return { kind: 'none' };
  }
}

/**
 * Returns true when `latest` is strictly greater than `current` using a
 * dot-separated numeric compare (e.g. "0.10.0" > "0.9.0"). Non-numeric segments
 * are treated as 0 so malformed values degrade gracefully.
 */
export function isUpdateNeeded(current: string, latest: string): boolean {
  const c = String(current).split('.').map((n) => Number(n) || 0);
  const l = String(latest).split('.').map((n) => Number(n) || 0);
  const len = Math.max(c.length, l.length);
  for (let i = 0; i < len; i++) {
    const ci = c[i] ?? 0;
    const li = l[i] ?? 0;
    if (li > ci) return true;
    if (li < ci) return false;
  }
  return false;
}
