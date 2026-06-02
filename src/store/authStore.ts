import { create } from 'zustand';

import { configureBackendAuth } from '@/lib/api/backendClient';
import { getMe, type MeResponse } from '@/lib/api/backendEndpoints';
import { queryClient } from '@/lib/api/queryClient';
import { connectWebSocket, disconnectWebSocket } from '@/lib/api/wsClient';
import { decodeJwt, isJwtExpired, type JwtClaims } from '@/lib/auth/jwt';
import { STORAGE_KEYS, storage } from '@/lib/storage';
import type { User } from '@/types/domain';

export type AuthRole = 'ADMIN' | 'VENDOR';

export type AuthState = {
  token: string | null;
  user: User | null;
  role: AuthRole | null;
  authUuid: string | null;
  hydrated: boolean;
  onboardingDone: boolean;

  hydrate: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  setBackendSession: (params: {
    token: string;
    role: AuthRole;
    uuid: string;
  }) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
};

function trimOrUndefined(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t.length > 0 ? t : undefined;
}

function roleFromClaims(claims: JwtClaims | null): AuthRole | null {
  const raw = trimOrUndefined(claims?.role)?.toUpperCase();
  return raw === 'ADMIN' || raw === 'VENDOR' ? raw : null;
}

/**
 * Build the session `User` from the real JWT claims as the identity base,
 * enriched by the `/me` response (which wins for the richer profile fields it
 * owns: name / email / address / avatar). No placeholder/mock values — fields
 * the backend doesn't provide are left `undefined` so the UI can render "—".
 */
function buildUser(
  token: string | null,
  fallbackUuid: string,
  me: MeResponse | null,
  overrides?: Partial<User>,
): User {
  const claims = decodeJwt(token);
  const claimUuid = trimOrUndefined(claims?.uuid) ?? trimOrUndefined(claims?.sub);
  const claimPhone = trimOrUndefined(claims?.phone) ?? trimOrUndefined(claims?.mobile);
  const claimName = trimOrUndefined(claims?.name) ?? trimOrUndefined(claims?.username);

  return {
    id: trimOrUndefined(me?.uuid) ?? claimUuid ?? fallbackUuid,
    phone: trimOrUndefined(me?.phone) ?? claimPhone ?? overrides?.phone ?? '',
    name: trimOrUndefined(me?.name) ?? overrides?.name ?? claimName,
    email: trimOrUndefined(me?.email) ?? overrides?.email ?? trimOrUndefined(claims?.email),
    address:
      trimOrUndefined(me?.address) ?? overrides?.address ?? trimOrUndefined(claims?.address),
    avatarUrl: trimOrUndefined(me?.avatarUrl),
    notificationsEnabled: overrides?.notificationsEnabled,
  };
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  role: null,
  authUuid: null,
  hydrated: false,
  onboardingDone: false,

  async hydrate() {
    const [token, user, role, authUuid, onboardingDone] = await Promise.all([
      storage.get<string>(STORAGE_KEYS.authToken),
      storage.get<User>(STORAGE_KEYS.currentUser),
      storage.get<AuthRole>(STORAGE_KEYS.authRole),
      storage.get<string>(STORAGE_KEYS.authUuid),
      storage.get<boolean>(STORAGE_KEYS.onboardingDone),
    ]);
    // A persisted-but-expired JWT must not resurrect a dead session.
    if (token && isJwtExpired(token)) {
      await Promise.all([
        storage.remove(STORAGE_KEYS.authToken),
        storage.remove(STORAGE_KEYS.currentUser),
        storage.remove(STORAGE_KEYS.authRole),
        storage.remove(STORAGE_KEYS.authUuid),
      ]);
      set({
        token: null,
        user: null,
        role: null,
        authUuid: null,
        onboardingDone: Boolean(onboardingDone),
        hydrated: true,
      });
      return;
    }
    set({
      token: token ?? null,
      user: user ?? null,
      role: role ?? null,
      authUuid: authUuid ?? null,
      onboardingDone: Boolean(onboardingDone),
      hydrated: true,
    });
    if (token) {
      connectWebSocket(token).catch((err) => console.warn('[ws] connect on hydrate failed', err));
      void useAuthStore.getState().refreshMe();
    }
  },

  async setSession(token, user) {
    // Identity is taken from the decoded JWT; the caller-supplied `user`
    // (e.g. profile-setup fields) only fills the richer profile fields.
    const claims = decodeJwt(token);
    const claimUuid =
      trimOrUndefined(claims?.uuid) ?? trimOrUndefined(claims?.sub) ?? user.id;
    const role = roleFromClaims(claims);
    const merged: User = buildUser(token, claimUuid, null, user);
    await Promise.all([
      storage.set(STORAGE_KEYS.authToken, token),
      storage.set(STORAGE_KEYS.currentUser, merged),
      storage.set(STORAGE_KEYS.authUuid, claimUuid),
      ...(role ? [storage.set(STORAGE_KEYS.authRole, role)] : []),
    ]);
    set({ token, user: merged, authUuid: claimUuid, ...(role ? { role } : {}) });
  },

  async setBackendSession({ token, role, uuid }) {
    let me: MeResponse | null = null;
    try {
      me = await getMe(token);
    } catch (err) {
      console.warn('[auth] /me fetch after login failed', err);
    }
    const user: User = buildUser(token, uuid, me);
    await Promise.all([
      storage.set(STORAGE_KEYS.authToken, token),
      storage.set(STORAGE_KEYS.currentUser, user),
      storage.set(STORAGE_KEYS.authRole, role),
      storage.set(STORAGE_KEYS.authUuid, uuid),
    ]);
    set({ token, user, role, authUuid: uuid });
  },

  async completeOnboarding() {
    await storage.set(STORAGE_KEYS.onboardingDone, true);
    set({ onboardingDone: true });
  },

  async refreshMe() {
    const { token, authUuid } = useAuthStore.getState();
    if (!token) return;
    try {
      const me = await getMe(token);
      if (!me) return;
      const user = buildUser(token, authUuid ?? me.uuid, me);
      await storage.set(STORAGE_KEYS.currentUser, user);
      set({ user });
    } catch (err) {
      console.warn('[auth] refreshMe failed', err);
    }
  },

  async signOut() {
    disconnectWebSocket();
    await Promise.all([
      storage.remove(STORAGE_KEYS.authToken),
      storage.remove(STORAGE_KEYS.currentUser),
      storage.remove(STORAGE_KEYS.authRole),
      storage.remove(STORAGE_KEYS.authUuid),
      storage.remove(STORAGE_KEYS.currentPlantId),
    ]);
    queryClient.clear();
    set({ token: null, user: null, role: null, authUuid: null });
  },
}));

configureBackendAuth({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => {
    void useAuthStore.getState().signOut();
  },
});
