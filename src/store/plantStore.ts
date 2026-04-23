import { create } from 'zustand';

import { STORAGE_KEYS, storage } from '@/lib/storage';

export type PlantState = {
  currentPlantId: string | null;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setCurrentPlantId: (id: string | null) => Promise<void>;
};

export const usePlantStore = create<PlantState>((set) => ({
  currentPlantId: null,
  hydrated: false,

  async hydrate() {
    const id = await storage.get<string>(STORAGE_KEYS.currentPlantId);
    set({ currentPlantId: id ?? null, hydrated: true });
  },

  async setCurrentPlantId(id) {
    if (id === null) await storage.remove(STORAGE_KEYS.currentPlantId);
    else await storage.set(STORAGE_KEYS.currentPlantId, id);
    set({ currentPlantId: id });
  },
}));
