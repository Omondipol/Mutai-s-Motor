import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { SEED_CARS, type SeedCar } from '../db/seed-data';

export interface LiveCarsContextValue {
  cars: SeedCar[];
  loadedFromServer: boolean;
  refreshCars: () => Promise<void>;
}

const LiveCarsContext = createContext<LiveCarsContextValue>({
  cars: SEED_CARS,
  loadedFromServer: false,
  refreshCars: async () => {},
});

const CARS_UPDATED_EVENT = 'mutai:cars-updated';
const SYNC_CHANNEL_NAME = 'mutai-motors-sync';
const CARS_STORAGE_KEY = 'mutai:cars-updated-at';

export function notifyPublicCarsChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CARS_UPDATED_EVENT));
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.postMessage({ type: 'cars', at: Date.now() });
      channel.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
  try {
    window.localStorage.setItem(CARS_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function LiveCarsProvider({ children }: { children: React.ReactNode }) {
  const [cars, setCars] = useState<SeedCar[]>(SEED_CARS);
  const [loadedFromServer, setLoadedFromServer] = useState(false);

  const refreshCars = useCallback(async () => {
    try {
      const response = await fetch('/api/cars', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json()) as { ok?: boolean; cars?: SeedCar[] };
      if (data.ok && Array.isArray(data.cars)) {
        setCars(data.cars);
        setLoadedFromServer(true);
      }
    } catch {
      // Keep current list on transient network failure
    }
  }, []);

  useEffect(() => {
    void refreshCars();
  }, [refreshCars]);

  useEffect(() => {
    const onUpdated = () => {
      void refreshCars();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === CARS_STORAGE_KEY) {
        void refreshCars();
      }
    };
    const onFocus = () => {
      void refreshCars();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshCars();
      }
    };

    window.addEventListener(CARS_UPDATED_EVENT, onUpdated);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data?.type === 'cars') {
            void refreshCars();
          }
        };
      }
    } catch {
      channel = null;
    }

    return () => {
      window.removeEventListener(CARS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (channel) channel.close();
    };
  }, [refreshCars]);

  return (
    <LiveCarsContext.Provider value={{ cars, loadedFromServer, refreshCars }}>
      {children}
    </LiveCarsContext.Provider>
  );
}

export function useLiveCars(): LiveCarsContextValue {
  return useContext(LiveCarsContext);
}
