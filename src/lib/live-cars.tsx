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

export function notifyPublicCarsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CARS_UPDATED_EVENT));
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
    window.addEventListener(CARS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(CARS_UPDATED_EVENT, onUpdated);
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
