import { create } from 'zustand';

import { STORAGE_KEYS, storage } from '@/lib/storage';
import type { User } from '@/types/domain';

export type AuthState = {
  token: string | null;
  user: User | null;
  hydrated: boolean;
  onboardingDone: boolean;

  hydrate: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,
  onboardingDone: false,

  async hydrate() {
    const [token, user, onboardingDone] = await Promise.all([
      storage.get<string>(STORAGE_KEYS.authToken),
      storage.get<User>(STORAGE_KEYS.currentUser),
      storage.get<boolean>(STORAGE_KEYS.onboardingDone),
    ]);
    set({
      token: token ?? null,
      user: user ?? null,
      onboardingDone: Boolean(onboardingDone),
      hydrated: true,
    });
  },

  async setSession(token, user) {
    await Promise.all([
      storage.set(STORAGE_KEYS.authToken, token),
      storage.set(STORAGE_KEYS.currentUser, user),
    ]);
    set({ token, user });
  },

  async completeOnboarding() {
    await storage.set(STORAGE_KEYS.onboardingDone, true);
    set({ onboardingDone: true });
  },

  async signOut() {
    await Promise.all([
      storage.remove(STORAGE_KEYS.authToken),
      storage.remove(STORAGE_KEYS.currentUser),
      storage.remove(STORAGE_KEYS.currentPlantId),
    ]);
    set({ token: null, user: null });
  },
}));
