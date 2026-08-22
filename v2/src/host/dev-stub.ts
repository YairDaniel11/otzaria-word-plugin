/**
 * stub לפיתוח בדפדפן רגיל, כשאין window.Otzaria.
 * נטען רק ב-import.meta.env.DEV ולכן אינו נכנס ל-build.
 */
import type { BootPayload, OtzariaGlobal } from '../types/otzaria_plugin';

const BOOT: BootPayload = {
  plugin: { id: 'dev', version: '0.0.0' },
  app: {
    version: '0.9.97',
    platform: 'dev',
    locale: 'he-IL',
    textDirection: 'rtl',
  },
  theme: {
    mode: 'light',
    colorScheme: {
      primary: '#1565C0',
      onPrimary: '#ffffff',
      surface: '#f8f9fa',
      onSurface: '#1a1a2e',
      secondary: '#6750A4',
      onSecondary: '#ffffff',
      onError: '#ffffff',
      surfaceContainerHigh: '#ece6f0',
      surfaceContainerHighest: '#e0e0e0',
      outline: '#cbd5e1',
      error: '#b00020',
    },
    typography: {
      fontFamily: 'FrankRuhlCLM',
      fontSize: 18,
      lineHeight: 1.5,
      commentatorsFontFamily: 'Shofar',
      commentatorsFontSize: 14,
    },
  },
  connectivity: { isOfflineMode: false, hasNetwork: false, isOnline: false },
  permissions: ['app.info.read', 'reader.open', 'library.books.read', 'search.fulltext.read'],
};

export function installDevStub(): void {
  if (window.Otzaria) return;

  const listeners = new Map<string, Set<(payload: unknown) => void>>();

  const stub = {
    async call(method: string, payload?: unknown) {
      console.info('[stub] call', method, payload);
      return { success: true, data: null, error: null };
    },
    on(event: string, cb: (payload: unknown) => void) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(cb);
      if (event === 'plugin.boot') setTimeout(() => cb(BOOT), 0);
    },
    off(event: string, cb: (payload: unknown) => void) {
      listeners.get(event)?.delete(cb);
    },
  };

  // ה-stub מממש רק את מה שהתוסף באמת קורא לו, ולא את כל העומסים של
  // OtzariaGlobal — לכן ההמרה המפורשת.
  window.Otzaria = stub as unknown as OtzariaGlobal;
}
