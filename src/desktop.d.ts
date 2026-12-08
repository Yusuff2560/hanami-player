export {};

declare global {
  interface HanamiUpdateEvent {
    state: 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'error';
    version?: string;
    percent?: number;
  }

  interface Window {
    /** Yalnızca Electron kabuğunda bulunur (electron/preload.cjs) */
    hanamiDesktop?: {
      platform: string;
      onMenu: (handler: (action: string) => void) => () => void;
      checkForUpdates: () => Promise<{ mode: 'auto' | 'manual'; error?: boolean }>;
      downloadUpdate: () => Promise<void>;
      installUpdate: () => void;
      onUpdateEvent: (handler: (event: HanamiUpdateEvent) => void) => () => void;
    };
  }
}
