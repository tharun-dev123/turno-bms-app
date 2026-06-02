import { create } from 'zustand';

import { configureBackendAuth } from '@/lib/api/backendClient';
import { getMe, type MeResponse } from '@/lib/api/backendEndpoints';
import { queryClient } from '@/lib/api/queryClient';
import { connectWebSocket, disconnectWebSocket } from '@/lib/api/wsClient';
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

function meToUser(fallbackUuid: string, me: MeResponse | null): User {
  return {
    id: me?.uuid ?? fallbackUuid,
    phone: me?.phone ?? '',
    name: me?.name ?? undefined,
    email: me?.email ?? undefined,
    address: me?.address ?? undefined,
    avatarUrl: me?.avatarUrl ?? undefined,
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
    await Promise.all([
      storage.set(STORAGE_KEYS.authToken, token),
      storage.set(STORAGE_KEYS.currentUser, user),
    ]);
    set({ token, user });
  },

  async setBackendSession({ token, role, uuid }) {
    let me: MeResponse | null = null;
    try {
      me = await getMe(token);
    } catch (err) {
      console.warn('[auth] /me fetch after login failed', err);
    }
    const user: User = meToUser(uuid, me);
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
      const user = meToUser(authUuid ?? me.uuid, me);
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
