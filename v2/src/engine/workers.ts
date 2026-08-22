/**
 * Workers של מנוע ה-DOCX, כ-blob: URLs.
 *
 * בתוסף ארוז הדף נטען מ-file:// , ושם worker מקובץ נפרד נחסם (המקור null).
 * ה-build מטמיע את קוד ה-worker כמחרוזת (ראו inlineEngineWorkers ב-vite.config.ts),
 * וכאן הוא הופך ל-blob: — פרוטוקול שה-SDK של אוצריא מתיר במפורש.
 *
 * בפיתוח מ-localhost אין את הבעיה הזאת: אם המחרוזות אינן קיימות מחזירים
 * undefined, ו-SuperDoc משתמש ב-URL המובנה שלו.
 */
declare global {
  interface Window {
    __SUPERDOC_WORKER_SOURCES__?: Record<string, string>;
  }
}

export interface EngineWorkerUrls {
  document?: string;
  reviewIndex?: string;
}

let cached: EngineWorkerUrls | undefined;

export function engineWorkerUrls(): EngineWorkerUrls | undefined {
  if (cached) return cached;

  const sources = window.__SUPERDOC_WORKER_SOURCES__;
  if (!sources) return undefined;

  const urls: EngineWorkerUrls = {};
  for (const [role, code] of Object.entries(sources)) {
    urls[role as keyof EngineWorkerUrls] = URL.createObjectURL(
      new Blob([code], { type: 'text/javascript' }),
    );
  }

  cached = urls;
  return urls;
}
