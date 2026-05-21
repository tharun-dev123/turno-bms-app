import { create } from 'zustand';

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
  signOut: () => Promise<void>;
};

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
    const user: User = { id: uuid, phone: '' };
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

  async signOut() {
    disconnectWebSocket();
    await Promise.all([
      storage.remove(STORAGE_KEYS.authToken),
      storage.remove(STORAGE_KEYS.currentUser),
      storage.remove(STORAGE_KEYS.authRole),
      storage.remove(STORAGE_KEYS.authUuid),
      storage.remove(STORAGE_KEYS.currentPlantId),
    ]);
    set({ token: null, user: null, role: null, authUuid: null });
  },
}));
