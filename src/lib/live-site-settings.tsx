import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  type SiteSettings,
} from './site-settings-schema';

export interface LiveSiteSettingsContextValue {
  settings: SiteSettings;
  loadedFromServer: boolean;
  refreshSettings: () => Promise<void>;
}

const LiveSiteSettingsContext = createContext<LiveSiteSettingsContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  loadedFromServer: false,
  refreshSettings: async () => {},
});

const SETTINGS_UPDATED_EVENT = 'mutai:settings-updated';
const SYNC_CHANNEL_NAME = 'mutai-motors-sync';
const SETTINGS_STORAGE_KEY = 'mutai:settings-updated-at';

export function notifyPublicSettingsChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.postMessage({ type: 'settings', at: Date.now() });
      channel.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function LiveSiteSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadedFromServer, setLoadedFromServer] = useState(false);

  const refreshSettings = useCallback(async () => {
    try {
      const response = await fetch('/api/site-settings', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json()) as { ok?: boolean; settings?: unknown };
      if (data.ok && data.settings) {
        setSettings(mergeSiteSettings(data.settings));
        setLoadedFromServer(true);
      }
    } catch {
      // Keep current settings on transient network errors
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const onUpdated = () => {
      void refreshSettings();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_STORAGE_KEY) {
        void refreshSettings();
      }
    };
    const onFocus = () => {
      void refreshSettings();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshSettings();
      }
    };

    window.addEventListener(SETTINGS_UPDATED_EVENT, onUpdated);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data?.type === 'settings') {
            void refreshSettings();
          }
        };
      }
    } catch {
      channel = null;
    }

    return () => {
      window.removeEventListener(SETTINGS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (channel) channel.close();
    };
  }, [refreshSettings]);

  return (
    <LiveSiteSettingsContext.Provider value={{ settings, loadedFromServer, refreshSettings }}>
      {children}
    </LiveSiteSettingsContext.Provider>
  );
}

export function useSiteSettings(): LiveSiteSettingsContextValue {
  return useContext(LiveSiteSettingsContext);
}
