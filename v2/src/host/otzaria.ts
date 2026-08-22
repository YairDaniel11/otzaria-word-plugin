/**
 * עטיפה טיפוסית סביב window.Otzaria — האובייקט שאוצריא מזריקה ל-WebView.
 * כל הקוד בתוסף עובר דרך כאן ולא נוגע ב-window ישירות, כדי שיהיה מקום אחד
 * לטיפול בשגיאות, ל-stub של פיתוח בדפדפן, ולהמתנה ל-plugin.boot.
 *
 * הטיפוסים מגיעים מ-src/types/otzaria_plugin.d.ts — העתק של ה-d.ts הרשמי
 * מ-docs/plugin-sdk של אוצריא. לעדכן משם, לא לערוך ידנית.
 */
import type { BootPayload, OtzariaGlobal, ThemePayload } from '../types/otzaria_plugin';

/** ב-WebView של אוצריא ה-SDK תמיד קיים; בדפדפן רגיל הוא עשוי לא להיות. */
function bridge(): OtzariaGlobal {
  const sdk = (window as Partial<Window>).Otzaria;
  if (!sdk) throw new Error('ה-SDK של אוצריא אינו זמין — התוסף נטען מחוץ לאוצריא?');
  return sdk;
}

/** קריאה ל-Host API. זורקת שגיאה עם ההודעה שהגיעה מאוצריא. */
export async function call<T>(method: string, payload?: Record<string, unknown>): Promise<T> {
  const res = await bridge().call<T>(method, payload);
  if (!res.success) {
    throw new Error(res.error?.message ?? `הקריאה ל-${method} נכשלה`);
  }
  return res.data as T;
}

/** כמו call, אבל מחזירה null במקום לזרוק — לשימושים לא-קריטיים. */
export async function tryCall<T>(method: string, payload?: Record<string, unknown>): Promise<T | null> {
  try {
    return await call<T>(method, payload);
  } catch {
    return null;
  }
}

export function on<T>(event: string, cb: (payload: T) => void): () => void {
  const handler = cb as (detail: unknown) => void;
  bridge().on(event, handler);
  // off דורש בדיוק את אותה הפניה לפונקציה.
  return () => bridge().off(event, handler);
}

/**
 * ממתינה ל-plugin.boot. כל הלוגיקה הראשונית חייבת לרוץ אחריה —
 * קריאה ל-Otzaria.call לפני ה-boot אינה מובטחת.
 */
export function waitForBoot(): Promise<BootPayload> {
  return new Promise((resolve) => {
    on<BootPayload>('plugin.boot', resolve);
  });
}

export function onThemeChanged(cb: (theme: ThemePayload) => void): () => void {
  return on<ThemePayload>('theme.changed', cb);
}

/** הודעות למשתמש. נכשלות בשקט — הודעה שלא נראתה אינה סיבה להפיל פעולה. */
export function notify(message: string): void {
  void tryCall('ui.showMessage', { message });
}

export function notifyError(message: string): void {
  void tryCall('ui.showError', { message });
}
